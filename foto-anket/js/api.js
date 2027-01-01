/**
 * FotoAnket (OCR) — Supabase Veritabanı ve Realtime Katmanı
 */

import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";
import { normalizeShortCode } from "./state.js";

let client = null;
let activeChannel = null;
let fallbackTimer = null;

function getClient() {
  if (client) return client;
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    throw new Error("Supabase istemcisi yüklenemedi. İnternet bağlantınızı kontrol edin.");
  }
  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    realtime: { params: { eventsPerSecond: 10 } },
  });
  return client;
}

function formatError(err, fallback = "İşlem sırasında bir hata oluştu.") {
  if (!err) return fallback;
  const msg = typeof err === "string" ? err : err.message || fallback;
  if (/failed to fetch|networkerror/i.test(msg)) {
    return "Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin.";
  }
  return msg;
}

export async function createOcrSurvey({
  title,
  description,
  showResultsAfterSubmit,
  allowResponseEdit,
  isPublic,
  expiresInHours,
  creatorToken,
  questions,
}) {
  const sb = getClient();
  const cleanQuestions = questions.map((q) => ({
    question_text: String(q.question_text || "").trim(),
    question_type: q.question_type || "single",
    options:
      q.question_type === "single" || q.question_type === "multiple"
        ? (q.options || []).map((o) => String(o || "").trim()).filter(Boolean)
        : [],
    is_required: Boolean(q.is_required),
  }));

  const { data, error } = await sb.rpc("create_ocr_survey", {
    p_title: title,
    p_description: description || "",
    p_show_results_after_submit: Boolean(showResultsAfterSubmit),
    p_allow_response_edit: Boolean(allowResponseEdit),
    p_is_public: Boolean(isPublic),
    p_expires_in_hours: Number(expiresInHours) > 0 ? Number(expiresInHours) : null,
    p_creator_token: creatorToken,
    p_questions: cleanQuestions,
  });

  if (error) throw new Error(formatError(error, "Anket yayınlanamadı."));
  return data; // { id, short_code }
}

export async function fetchSurveyByCode(rawCode, respondentToken) {
  const sb = getClient();
  const code = normalizeShortCode(rawCode);
  if (!code) throw new Error("Geçersiz anket kodu.");

  const { data: survey, error: sErr } = await sb
    .from("ocr_surveys")
    .select("*")
    .eq("short_code", code)
    .maybeSingle();

  if (sErr) throw new Error(formatError(sErr, "Anket yüklenemedi."));
  if (!survey) return null;

  const [qRes, rRes, myRes] = await Promise.all([
    sb
      .from("ocr_survey_questions")
      .select("id, survey_id, position, question_text, question_type, options, is_required")
      .eq("survey_id", survey.id)
      .order("position", { ascending: true }),
    sb
      .from("ocr_survey_responses")
      .select("id, answers, created_at")
      .eq("survey_id", survey.id)
      .order("created_at", { ascending: false }),
    respondentToken
      ? sb.rpc("get_my_ocr_response", { p_survey_id: survey.id, p_respondent_token: respondentToken })
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (qRes.error) throw new Error(formatError(qRes.error, "Sorular yüklenemedi."));
  if (rRes.error) throw new Error(formatError(rRes.error, "Yanıtlar yüklenemedi."));

  return {
    survey,
    questions: qRes.data || [],
    responses: rRes.data || [],
    myResponse: myRes.data || null,
  };
}

export async function submitOcrResponse(surveyId, respondentToken, answers) {
  const sb = getClient();
  const { data, error } = await sb.rpc("submit_ocr_response", {
    p_survey_id: surveyId,
    p_respondent_token: respondentToken,
    p_answers: answers,
  });
  if (error) throw new Error(formatError(error, "Yanıtınız kaydedilemedi."));
  return data;
}

export async function manageOcrSurvey(surveyId, creatorToken, action) {
  const sb = getClient();
  const { data, error } = await sb.rpc("manage_ocr_survey", {
    p_survey_id: surveyId,
    p_creator_token: creatorToken,
    p_action: action,
  });
  if (error) throw new Error(formatError(error, "Yönetim işlemi başarısız."));
  return data;
}

export async function fetchPublicSurveys(limit = 24) {
  const sb = getClient();
  const { data: surveys, error } = await sb
    .from("ocr_surveys")
    .select("id, short_code, title, description, is_closed, expires_at, created_at")
    .eq("is_public", true)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(formatError(error, "Keşfet akışı yüklenemedi."));
  if (!surveys || surveys.length === 0) return [];

  const ids = surveys.map((s) => s.id);
  const [qRes, rRes] = await Promise.all([
    sb.from("ocr_survey_questions").select("survey_id").in("survey_id", ids),
    sb.from("ocr_survey_responses").select("survey_id").in("survey_id", ids),
  ]);

  const qCounts = new Map();
  for (const row of qRes.data || []) {
    qCounts.set(row.survey_id, (qCounts.get(row.survey_id) || 0) + 1);
  }
  const rCounts = new Map();
  for (const row of rRes.data || []) {
    rCounts.set(row.survey_id, (rCounts.get(row.survey_id) || 0) + 1);
  }

  return surveys.map((s) => ({
    ...s,
    questionCount: qCounts.get(s.id) || 0,
    responseCount: rCounts.get(s.id) || 0,
  }));
}

export function subscribeToSurvey(surveyId, onUpdate) {
  unsubscribeFromSurvey();
  const sb = getClient();

  let timer = null;
  const trigger = () => {
    clearTimeout(timer);
    timer = setTimeout(onUpdate, 250);
  };

  activeChannel = sb
    .channel(`ocr_survey_${surveyId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "ocr_survey_responses", filter: `survey_id=eq.${surveyId}` },
      trigger
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "ocr_surveys", filter: `id=eq.${surveyId}` },
      trigger
    )
    .subscribe();

  fallbackTimer = setInterval(() => {
    if (!document.hidden) onUpdate();
  }, 12000);
}

export function unsubscribeFromSurvey() {
  if (fallbackTimer) {
    clearInterval(fallbackTimer);
    fallbackTimer = null;
  }
  if (activeChannel && client) {
    try {
      client.removeChannel(activeChannel);
    } catch {
      // ignore
    }
    activeChannel = null;
  }
}
