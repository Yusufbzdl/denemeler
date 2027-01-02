# Denemeler — Proje Kalıpları ve Standartları

Bu belgedeki kurallar `c:\denemeler` altındaki mevcut ve gelecekte geliştirilecek **tüm web uygulamaları ve oyunlar** için standart kalıplardır.

## 1. İsim Argo ve Küfür Koruması
- Tüm oyuncu, kullanıcı ve oda isimleri Türkçe/İngilizce argo, küfür, leetspeak (`s1k`, `4mk`, `o.c.`), noktalama ve harf tekrarı kaçışlarına karşı doğrulanır.
- Uygunsuz isimler kayıt, oda kurma, odaya katılma ve profil güncelleme aşamalarında reddedilir.

## 2. Sohbet Argo ve Küfür Koruması
- Genel lobi sohbeti, oda içi sohbet ve takım içi sohbetlerin tamamında aynı argo/küfür filtresi çalışır.
- Uygunsuz içerikli mesajlar gönderilmeden önce engellenir ve kullanıcı bilgilendirilir.

## 3. Sohbetin Her 1 Saatte 1 Otomatik Silinmesi ve Yenilenmesi
- Sohbet mesajları en fazla **1 saat** saklanır.
- Veritabanı seviyesinde `created_at < now() - interval '1 hour'` olan mesajlar otomatik temizlenir (trigger + RPC) ve istemci her zaman yalnızca son 1 saatin mesajlarını gösterir.
- Kullanıcıya arayüzde sohbetin her 1 saatte otomatik yenilendiği açıkça bildirilir.

## 4. Mantıklı ve Araştırmaya Dayalı Tasarım
- Oyun kuralları, mekanikler ve kullanıcı akışları varsayımla değil, gerçek oyun kuralları ve kullanıcı deneyimi araştırmasına göre tasarlanır.
- Kurallar arayüzde anlaşılır bir **Nasıl Oynanır / Kurallar** penceresiyle özetlenir.

## 5. Oyuncu Profili ve İstatistik Sistemi (Oyunlar İçin Zorunlu)
- Her oyunda erişilebilir bir **Profil** alanı bulunur:
  - Avatar seçimi ve argo filtreli oyuncu adı yönetimi.
  - Toplam oynanan oyun, galibiyet, mağlubiyet, beraberlik, kazanma oranı (`%`), galibiyet serisi (mevcut & en iyi) ve oyuna özgü skor istatistikleri.
  - Son maç geçmişi ve başarımlar / rozetler.

## 6. Görsel Kalite, Akıcılık ve Sürekli İyileştirme
- Her HTML oyunu mobil ve masaüstünde kusursuz çalışır, açık/koyu tema, ses efektleri, son hamle/aksiyon geri bildirimleri ve temiz modern arayüz standartlarını taşır.
