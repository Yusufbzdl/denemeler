/**
 * Kim Bu? Imposter - Zengin Kişi Kartı Havuzu (130+ Kişi, 10 Kategori)
 * - Her kişi: isim, kategori, meslek, yaş/dönem, köken, 4 hızlı özellik etiketi, kısa biyografi,
 *   Wikipedia REST API başlığı (gerçek portre) ve anında çalışan yüksek kaliteli SVG portre yedeği.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ImposterPeople = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CATEGORIES = {
    all: { id: "all", label: "Karışık (Tümü)", icon: "🎲", color: "#6366f1" },
    muzik: { id: "muzik", label: "Türk Müziği & Sanatçılar", icon: "🎵", color: "#ec4899" },
    sinema: { id: "sinema", label: "Türk Sineması & Sahne", icon: "🎬", color: "#f59e0b" },
    spor: { id: "spor", label: "Futbol & Spor", icon: "⚽", color: "#10b981" },
    bilim: { id: "bilim", label: "Bilim & Mucitler", icon: "🔬", color: "#3b82f6" },
    tarih: { id: "tarih", label: "Tarih & Liderler", icon: "🏛️", color: "#b45309" },
    dunya: { id: "dunya", label: "Dünya Yıldızları", icon: "🌍", color: "#8b5cf6" },
    edebiyat: { id: "edebiyat", label: "Edebiyat & Sanat", icon: "📚", color: "#14b8a6" },
    internet: { id: "internet", label: "İnternet & Popüler Kültür", icon: "📱", color: "#f43f5e" },
    kurgu: { id: "kurgu", label: "Efsane Kurgu Karakterleri", icon: "🦸", color: "#06b6d4" },
  };

  function makePerson(id, name, category, profession, era, origin, traits, bio, wikiTitle, lang) {
    return {
      id, name, category, profession, era, origin, traits, bio,
      wiki: wikiTitle ? { lang: lang || "tr", title: wikiTitle } : null,
    };
  }

  const PEOPLE = [
    // ==================== 1. TÜRK MÜZİĞİ & SANATÇILAR (20) ====================
    makePerson("baris-manco", "Barış Manço", "muzik", "Anadolu Rock Sanatçısı & Sunucu", "1943–1999 (56 yaş)", "Türkiye / İstanbul",
      ["Uzun saç & bıyık", "Gümüş yüzükler", "7'den 77'ye", "Dağlar Dağlar"],
      "Anadolu rock müziğinin öncüsü, '7'den 77'ye' programıyla dünyayı gezen ve 'Adam Olacak Çocuk' ile kuşaklara dokunan unutulmaz sanatçı.", "Barış_Manço"),
    makePerson("tarkan", "Tarkan", "muzik", "Pop Sanatçısı (Megastar)", "1972 doğumlu (54 yaş)", "Türkiye / Almanya doğumlu",
      ["Megastar", "Şımarık & Kuzu Kuzu", "Sahne dansları", "Avrupa listeleri"],
      "Türk pop müziğini dünyaya tanıtan, 'Şımarık' ve 'Kuzu Kuzu' gibi hit şarkılarıyla rekorlar kıran ünlü pop yıldızı.", "Tarkan"),
    makePerson("sezen-aksu", "Sezen Aksu", "muzik", "Şarkıcı, Söz Yazarı & Besteci", "1954 doğumlu (72 yaş)", "Türkiye / İzmir",
      ["Minik Serçe", "Yüzlerce beste", "Firuze & Gülümse", "Popun kraliçesi"],
      "'Minik Serçe' lakabıyla tanınan, hem kendi albümleri hem onlarca sanatçıya verdiği ölümsüz besteleriyle Türk popuna yön veren isim.", "Sezen_Aksu"),
    makePerson("muslum-gurses", "Müslüm Gürses", "muzik", "Arabesk & Halk Müziği Sanatçısı", "1953–2013 (59 yaş)", "Türkiye / Şanlıurfa",
      ["Müslüm Baba", "Nilüfer & Affet", "Duygusal yorum", "Arabesk efsanesi"],
      "Hayranlarının 'Müslüm Baba' diye seslendiği, arabeskten rock cover'larına uzanan derin yorumuyla Türkiye'nin en sevilen seslerinden.", "Müslüm_Gürses"),
    makePerson("neset-ertas", "Neşet Ertaş", "muzik", "Halk Ozanı & Bağlama Ustası", "1938–2012 (74 yaş)", "Türkiye / Kırşehir",
      ["Bozkırın Tezenesi", "Bağlama ustası", "Gönül Dağı", "UNESCO Hazinesi"],
      "'Bozkırın Tezenesi' olarak anılan, Orta Anadolu abdallık geleneğinin ve Türk halk müziğinin en büyük bağlama ustası.", "Neşet_Ertaş"),
    makePerson("zeki-muren", "Zeki Müren", "muzik", "Türk Sanat Müziği Sanatçısı", "1931–1996 (64 yaş)", "Türkiye / Bursa",
      ["Sanat Güneşi", "Gösterişli kostümler", "Kusursuz Türkçe", "Elbet Bir Gün"],
      "'Sanat Güneşi' unvanıyla bilinen, eşsiz diksiyonu, özgün sahne kostümleri ve klasikleşen eserleriyle Türk sanat müziği efsanesi.", "Zeki_Müren"),
    makePerson("ajda-pekkan", "Ajda Pekkan", "muzik", "Pop Müzik Sanatçısı", "1946 doğumlu (80 yaş)", "Türkiye / İstanbul",
      ["Süperstar", "Bitmeyen enerji", "Eurovision 1980", "Yakar Geçerim"],
      "1970'lerden bugüne 'Süperstar' lakabıyla sahnelerde fırtına estiren, zamansız tarzıyla Türk popunun ikonu.", "Ajda_Pekkan"),
    makePerson("cem-karaca", "Cem Karaca", "muzik", "Anadolu Rock Sanatçısı", "1945–2004 (58 yaş)", "Türkiye / İstanbul",
      ["Güçlü bariton ses", "Tamirci Çırağı", "Resimdeki Gözyaşları", "Kasket & gözlük"],
      "Anadolu rock'ın kurucularından, gür sesi ve toplumsal temalı şarkılarıyla müzik tarihine damga vuran efsanevi sanatçı.", "Cem_Karaca"),
    makePerson("fazil-say", "Fazıl Say", "muzik", "Piyanist & Besteci", "1970 doğumlu (56 yaş)", "Türkiye / Ankara",
      ["Dünyaca ünlü piyanist", "Kara Toprak", "Nazım Oratoryosu", "Klasik müzik"],
      "Dünyanın en prestijli konser salonlarında sahne alan, Türk ezgilerini klasik müzikle buluşturan uluslararası ödüllü piyanist.", "Fazıl_Say"),
    makePerson("hadise", "Hadise", "muzik", "Pop Şarkıcısı & TV Jürisi", "1985 doğumlu (41 yaş)", "Belçika / Türk",
      ["Düm Tek Tek", "Eurovision 2009", "O Ses Türkiye jürisi", "Dans şovları"],
      "2009 Eurovision'da 'Düm Tek Tek' ile dördüncü olan, enerjik sahne performanslarıyla tanınan pop yıldızı.", "Hadise"),
    makePerson("asik-veysel", "Âşık Veysel", "muzik", "Halk Ozanı & Şair", "1894–1973 (78 yaş)", "Türkiye / Sivas",
      ["Uzun İnce Bir Yoldayım", "Kara Toprak", "Görme engelli ozan", "Saz & hoşgörü"],
      "Çocuk yaşta gözlerini kaybetmesine rağmen sazıyla ve dizeleriyle insanlık sevgisini anlatan büyük halk ozanı.", "Âşık_Veysel"),
    makePerson("ibrahim-tatlises", "İbrahim Tatlıses", "muzik", "Türkücü & Sunucu", "1952 doğumlu (74 yaş)", "Türkiye / Şanlıurfa",
      ["İmparator", "İbo Show", "Ayağında Kundura", "Güçlü tiz ses"],
      "İnşaat işçiliğinden 'İmparator' lakabına uzanan hikâyesi ve yıllarca süren İbo Show programıyla tanınan ünlü sanatçı.", "İbrahim_Tatlıses"),
    makePerson("sertab-erener", "Sertab Erener", "muzik", "Pop Şarkıcısı", "1964 doğumlu (62 yaş)", "Türkiye / İstanbul",
      ["Eurovision 2003 Şampiyonu", "Everyway That I Can", "Opera eğitimi", "Güçlü vokal"],
      "2003 yılında Türkiye'ye tarihindeki ilk ve tek Eurovision birinciliğini getiren güçlü sesli pop sanatçısı.", "Sertab_Erener"),
    makePerson("teoman", "Teoman", "muzik", "Rock Müzik Sanatçısı", "1967 doğumlu (59 yaş)", "Türkiye / İstanbul",
      ["Türk rock yıldızı", "Papatya & Paramparça", "Sakin konuşma", "İstanbul şarkıları"],
      "'Papatya' ve 'İstanbul'da Sonbahar' gibi şarkılarıyla Türk rock müziğinin en karakteristik isimlerinden biri.", "Teoman_(şarkıcı)"),
    makePerson("ceza", "Ceza", "muzik", "Rap Sanatçısı (MC)", "1976 doğumlu (50 yaş)", "Türkiye / Üsküdar",
      ["Türkçe rap öncüsü", "Çok hızlı flow", "Holocaust & Yerli Plaka", "MTV Avrupa ödülü"],
      "Nefes kesen hızı ve 'Yerli Plaka' albümüyle Türkçe rap müziğini ana akıma taşıyan efsanevi MC.", "Ceza_(müzisyen)"),
    makePerson("mabel-matiz", "Mabel Matiz", "muzik", "Şarkıcı & Söz Yazarı", "1985 doğumlu (41 yaş)", "Türkiye / Mersin",
      ["Özgün giyim tarzı", "Antidepresan & Öyle Kolaysa", "Diş hekimliği mezunu", "Anadolu-pop"],
      "Diş hekimliği eğitiminden müziğe yönelen, geleneksel tınıları modern pop ile harmanlayan sevilen sanatçı.", "Mabel_Matiz"),
    makePerson("sagopa-kajmer", "Sagopa Kajmer", "muzik", "Rap Sanatçısı & Prodüktör", "1978 doğumlu (48 yaş)", "Türkiye / Samsun",
      ["Bir Pesimistin Gözyaşları", "Melankolik rap", "Kuvvetmira", "DJ Mic Check"],
      "Derin sözleri, kendine has sample'ları ve 'Bir Pesimistin Gözyaşları' albümüyle Türkçe rapin en kült isimlerinden.", "Sagopa_Kajmer"),
    makePerson("baris-akarsu", "Barış Akarsu", "muzik", "Rock Sanatçısı & Oyuncu", "1979–2007 (28 yaş)", "Türkiye / Amasra",
      ["Akademi Türkiye birincisi", "Yalancı Yarim", "Islak Islak", "Genç yaşta vefat"],
      "Akademi Türkiye yarışmasıyla tanınan, sıcak kişiliği ve rock şarkılarıyla gönüllerde taht kuran genç yaşta kaybettiğimiz sanatçı.", "Barış_Akarsu"),
    makePerson("yildiz-tilbe", "Yıldız Tilbe", "muzik", "Şarkıcı & Söz Yazarı", "1966 doğumlu (60 yaş)", "Türkiye / İzmir",
      ["Delikanlım", "Özgün dansları", "Yüzlerce hit söz", "Samimi & doğaçlama"],
      "'Delikanlım' ile çıkış yapan, duygusal besteleri ve sahnedeki kendine özgü enerjik danslarıyla sevilen sanatçı.", "Yıldız_Tilbe"),
    makePerson("ferdi-tayfur", "Ferdi Tayfur", "muzik", "Arabesk Sanatçısı & Oyuncu", "1945–2025 (79 yaş)", "Türkiye / Adana",
      ["Çeşme & Emmioğlu", "Gülhane konser rekoru", "Bıyıklı arabesk ikonu", "30'dan fazla film"],
      "Gülhane Parkı'nda yüz binleri toplayan, 'Çeşme' ve 'Huzurum Kalmadı' gibi eserleriyle arabesk müziğin dev isimlerinden.", "Ferdi_Tayfur"),

    // ==================== 2. TÜRK SİNEMASI & SAHNE (18) ====================
    makePerson("kemal-sunal", "Kemal Sunal", "sinema", "Sinema & Tiyatro Oyuncusu", "1944–2000 (55 yaş)", "Türkiye / İstanbul",
      ["İnek Şaban", "Hababam Sınıfı", "Efsane gülüş", "82 film"],
      "Hababam Sınıfı'nın İnek Şaban'ı, Tosun Paşa ve Kibar Feyzo gibi onlarca Yeşilçam klasiğiyle milyonları güldüren komedi ustası.", "Kemal_Sunal"),
    makePerson("sener-sen", "Şener Şen", "sinema", "Sinema & Tiyatro Oyuncusu", "1941 doğumlu (85 yaş)", "Türkiye / Adana",
      ["Badi Ekrem", "Eşkıya & Züğürt Ağa", "Muhsin Bey", "Usta karakter oyuncusu"],
      "Komediden 'Eşkıya' ve 'Muhsin Bey' gibi başyapıt dramalara uzanan kariyeriyle Türk sinemasının en büyük ustalarından.", "Şener_Şen"),
    makePerson("haluk-bilginer", "Haluk Bilginer", "sinema", "Tiyatro & Sinema Oyuncusu", "1954 doğumlu (72 yaş)", "Türkiye / İzmir",
      ["Uluslararası Emmy Ödülü", "Şahsiyet (Agâh)", "Kış Uykusu", "Tok ses tonu"],
      "'Şahsiyet' dizisindeki Agâh Beyoğlu rolüyle Uluslararası Emmy Ödülü kazanan, dünyaca saygı gören usta aktör.", "Haluk_Bilginer"),
    makePerson("cem-yilmaz", "Cem Yılmaz", "sinema", "Komedyen, Senarist & Yönetmen", "1973 doğumlu (53 yaş)", "Türkiye / İstanbul",
      ["Stand-up efsanesi", "G.O.R.A. & A.R.O.G.", "Karikatürist kökenli", "CMYLMZ"],
      "Kapalı gişe stand-up gösterileri ve 'G.O.R.A.' gibi gişe rekortmeni bilimkurgu-komedi filmleriyle tanınan komedyen.", "Cem_Yılmaz"),
    makePerson("turkan-soray", "Türkan Şoray", "sinema", "Sinema Oyuncusu & Yönetmen", "1945 doğumlu (81 yaş)", "Türkiye / İstanbul",
      ["Yeşilçam'ın Sultanı", "Selvi Boylum Al Yazmalım", "200+ film", "İri gözler"],
      "'Sultan' lakabıyla anılan, 200'ü aşkın filmiyle dünyanın en çok başrol oynayan kadın oyuncularından biri.", "Türkan_Şoray"),
    makePerson("adile-nasit", "Adile Naşit", "sinema", "Sinema & Tiyatro Oyuncusu", "1930–1987 (57 yaş)", "Türkiye / İstanbul",
      ["Hafize Ana", "Uykudan Önce", "Sıcak kahkaha", "Kuzucuklarım"],
      "Hababam Sınıfı'nın Hafize Ana'sı ve televizyonda 'Kuzucuklarım' diyerek masallar anlatan unutulmaz sanatçı.", "Adile_Naşit"),
    makePerson("munir-ozkul", "Münir Özkul", "sinema", "Tiyatro & Sinema Oyuncusu", "1925–2018 (92 yaş)", "Türkiye / İstanbul",
      ["Mahmut Hoca", "Yaşar Usta", "Bizim Aile", "Geleneksel kavuk"],
      "Hababam Sınıfı'nın babacan Mahmut Hoca'sı ve 'Bak beyim!' tiradıyla hafızalara kazınan Yaşar Usta'nın oyuncusu.", "Münir_Özkul"),
    makePerson("kivanc-tatlitug", "Kıvanç Tatlıtuğ", "sinema", "Oyuncu & Eski Model", "1983 doğumlu (43 yaş)", "Türkiye / Adana",
      ["Best Model of the World", "Aşk-ı Memnu (Behlül)", "Kuzey Güney", "Sarışın jön"],
      "'Aşk-ı Memnu' ve 'Kuzey Güney' gibi dizilerle yurt dışında da büyük ün kazanan ödüllü Türk aktör.", "Kıvanç_Tatlıtuğ"),
    makePerson("nuri-bilge-ceylan", "Nuri Bilge Ceylan", "sinema", "Yönetmen & Fotoğrafçı", "1959 doğumlu (67 yaş)", "Türkiye / Çanakkale",
      ["Altın Palmiye (Cannes)", "Kış Uykusu & Ahlat Ağacı", "Uzun planlar", "Sanat sineması"],
      "'Kış Uykusu' filmiyle Cannes Film Festivali'nde Altın Palmiye kazanan dünyaca ünlü Türk yönetmen.", "Nuri_Bilge_Ceylan"),
    makePerson("cuneyt-arkin", "Cüneyt Arkın", "sinema", "Sinema Oyuncusu & Doktor", "1937–2022 (84 yaş)", "Türkiye / Eskişehir",
      ["Malkoçoğlu & Battal Gazi", "Aksiyon kahramanı", "Tıp doktoru", "Dünyayı Kurtaran Adam"],
      "Tıp doktorluğundan Yeşilçam'ın en büyük aksiyon ve tarihi kahraman filmleri yıldızlığına uzanan efsane.", "Cüneyt_Arkın"),
    makePerson("acun-ilicali", "Acun Ilıcalı", "sinema", "Televizyoncu & Yapımcı", "1969 doğumlu (57 yaş)", "Türkiye / Edirne",
      ["Survivor & MasterChef", "TV8 & Exxen", "Hull City sahibi", "Siyah tişört"],
      "Spor muhabirliğinden medya patronluğuna yükselen; Survivor ve MasterChef gibi yarışmalarla tanınan yapımcı.", "Acun_Ilıcalı"),
    makePerson("ata-demirer", "Ata Demirer", "sinema", "Komedyen & Oyuncu", "1972 doğumlu (54 yaş)", "Türkiye / Bursa",
      ["Eyvah Eyvah", "Tek Kişilik Dev Kadro", "Bozcaada & Ege şivesi", "Taklit ustası"],
      "'Eyvah Eyvah' serisi ve müzikli tek kişilik sahne gösterileriyle tanınan taklit ve doğaçlama ustası komedyen.", "Ata_Demirer"),
    makePerson("demet-evgar", "Demet Evgar", "sinema", "Tiyatro & Dizi Oyuncusu", "1980 doğumlu (46 yaş)", "Türkiye / Manisa",
      ["1 Erkek 1 Kadın", "Bahar dizisi", "Komedi & dram", "Tiyatro kökenli"],
      "'1 Erkek 1 Kadın' ile hafızalara kazınan, 'Bahar' gibi yapımlarla hem komedide hem dramda parlayan oyuncu.", "Demet_Evgar"),
    makePerson("tarik-akan", "Tarık Akan", "sinema", "Sinema Oyuncusu", "1949–2016 (66 yaş)", "Türkiye / İstanbul",
      ["Damat Ferit", "Hababam Sınıfı & Yol", "Uzun boylu jön", "Altın Portakal rekortmeni"],
      "Romantik filmlerin yakışıklı jönü olarak başlayıp 'Yol' gibi toplumsal filmlerle ödüller toplayan büyük aktör.", "Tarık_Akan"),
    makePerson("sahan-gokbakar", "Şahan Gökbakar", "sinema", "Komedyen & Senarist", "1980 doğumlu (46 yaş)", "Türkiye / İzmir",
      ["Recep İvedik serisi", "Gişe rekorları", "Dikkat Şahan Çıkabilir", "Böhöhöyt"],
      "Televizyon skeçleriyle tanınıp 'Recep İvedik' film serisiyle Türk sinemasının gişe rekorlarını kıran komedyen.", "Şahan_Gökbakar"),
    makePerson("tolga-cevik", "Tolga Çevik", "sinema", "Komedyen & Oyuncu", "1974 doğumlu (52 yaş)", "Türkiye / İstanbul",
      ["Komedi Dükkanı / Tolgshow", "Arkadaşım karakteri", "Yönetmenle doğaçlama", "Organize İşler"],
      "Sahnede görünmeyen yönetmenin komutlarıyla doğaçlama komedi yaptığı 'Komedi Dükkanı' ve 'Tolgshow' ile sevilen sanatçı.", "Tolga_Çevik"),
    makePerson("kenan-imirzalioglu", "Kenan İmirzalıoğlu", "sinema", "Oyuncu & Sunucu", "1974 doğumlu (52 yaş)", "Türkiye / Ankara",
      ["Ezel & Deli Yürek", "Kim Milyoner Olmak İster", "Best Model", "Karadayı"],
      "'Deli Yürek', 'Ezel' ve 'Karadayı' dizilerinin başrolü; uzun boyu ve karizmatik duruşuyla tanınan aktör ve sunucu.", "Kenan_İmirzalıoğlu"),
    makePerson("serenay-sarikaya", "Serenay Sarıkaya", "sinema", "Oyuncu & Model", "1992 doğumlu (34 yaş)", "Türkiye / Ankara",
      ["Medcezir (Mira)", "Alice Müzikali", "Fi & Aile", "Miss Turkey derecesi"],
      "'Medcezir' dizisi ve 'Alice Müzikali' ile büyük çıkış yapan, genç kuşağın en popüler Türk oyuncularından biri.", "Serenay_Sarıkaya"),

    // ==================== 3. FUTBOL & SPOR (18) ====================
    makePerson("lionel-messi", "Lionel Messi", "spor", "Futbolcu", "1987 doğumlu (39 yaş)", "Arjantin / Rosario",
      ["8 Ballon d'Or", "2022 Dünya Kupası", "Sol ayak & 10 numara", "Barcelona efsanesi"],
      "Tarihin en çok Ballon d'Or kazanan futbolcusu, Arjantin ile 2022 Dünya Kupası şampiyonu 10 numara.", "Lionel_Messi"),
    makePerson("cristiano-ronaldo", "Cristiano Ronaldo", "spor", "Futbolcu", "1985 doğumlu (41 yaş)", "Portekiz / Madeira",
      ["CR7 & Siuuu!", "5 Ballon d'Or", "900+ gol", "İnanılmaz sıçrama"],
      "Futbol tarihinin en golcü oyuncularından, Real Madrid ile Şampiyonlar Ligi rekorları kıran Portekizli yıldız.", "Cristiano_Ronaldo"),
    makePerson("naim-suleymanoglu", "Naim Süleymanoğlu", "spor", "Halterci", "1967–2017 (50 yaş)", "Türkiye",
      ["Cep Herkülü", "3 Olimpiyat Altını", "46 Dünya Rekoru", "Ağırlığının 3 katı"],
      "1.47 m boyuyla kendi ağırlığının üç katından fazlasını kaldırarak 3 Olimpiyat altını kazanan 'Cep Herkülü'.", "Naim_Süleymanoğlu"),
    makePerson("arda-guler", "Arda Güler", "spor", "Futbolcu", "2005 doğumlu (21 yaş)", "Türkiye / Ankara",
      ["Real Madrid & Milli Takım", "Sol ayak şutları", "Fenerbahçe çıkışlı", "EURO 2024 golü"],
      "Fenerbahçe'den Real Madrid'e transfer olan ve EURO 2024'teki muhteşem golüyle dünyayı büyüleyen genç Türk yıldız.", "Arda_Güler"),
    makePerson("fatih-terim", "Fatih Terim", "spor", "Teknik Direktör", "1953 doğumlu (73 yaş)", "Türkiye / Adana",
      ["İmparator", "2000 UEFA Kupası", "Galatasaray & Milli Takım", "EURO 2008 yarı finali"],
      "Galatasaray'a 2000 UEFA Kupası'nı kazandıran ve A Milli Takım'ı EURO 2008 yarı finaline taşıyan teknik direktör.", "Fatih_Terim"),
    makePerson("michael-jordan", "Michael Jordan", "spor", "Eski Basketbolcu (NBA)", "1963 doğumlu (63 yaş)", "ABD / New York",
      ["23 Numara", "Chicago Bulls & 6 Yüzük", "Air Jordan", "Basketbolun GOAT'u"],
      "Chicago Bulls ile 6 NBA şampiyonluğu kazanan, Air Jordan markasıyla spor kültürünü değiştiren efsane.", "Michael_Jordan"),
    makePerson("mete-gazoz", "Mete Gazoz", "spor", "Okçu", "1999 doğumlu (27 yaş)", "Türkiye / İstanbul",
      ["Tokyo 2020 Olimpiyat Altını", "Dünya Şampiyonu", "Gözlüklü sporcu", "Türk okçuluğu"],
      "Tokyo 2020'de Türkiye'ye okçuluk tarihindeki ilk Olimpiyat altın madalyasını kazandıran milli sporcu.", "Mete_Gazoz"),
    makePerson("eda-erdem", "Eda Erdem", "spor", "Voleybolcu", "1987 doğumlu (39 yaş)", "Türkiye / İstanbul",
      ["Filenin Sultanları Kaptanı", "14 Numara", "Fenerbahçe efsanesi", "Heykeli dikildi"],
      "A Milli Kadın Voleybol Takımı'nın kaptanı, Avrupa Şampiyonu ve stadın önüne heykeli dikilmiş lider sporcu.", "Eda_Erdem_Dündar"),
    makePerson("usain-bolt", "Usain Bolt", "spor", "Kısa Mesafe Koşucusu", "1986 doğumlu (40 yaş)", "Jamaika",
      ["Dünyanın en hızlısı", "9.58 saniye (100m)", "8 Olimpiyat Altını", "Şimşek pozu"],
      "100 metreyi 9.58 saniyede koşarak kırılamayan dünya rekorunun sahibi Jamaikalı atletizm efsanesi.", "Usain_Bolt"),
    makePerson("kobe-bryant", "Kobe Bryant", "spor", "Basketbolcu (NBA)", "1978–2020 (41 yaş)", "ABD / Philadelphia",
      ["Black Mamba", "LA Lakers (8 & 24)", "5 NBA Şampiyonluğu", "Bir maçta 81 sayı"],
      "20 yıllık kariyerinin tamamını LA Lakers'ta geçiren, 'Mamba Mentalitesi' ile efsaneleşen basketbol ikonu.", "Kobe_Bryant"),
    makePerson("yusuf-dikec", "Yusuf Dikeç", "spor", "Atıcılık Sporcusu", "1973 doğumlu (53 yaş)", "Türkiye / Kahramanmaraş",
      ["Paris 2024 Gümüş", "Eli cebinde atış", "Ekipmansız cool duruş", "Dünya çapında viral"],
      "Paris 2024 Olimpiyatları'nda özel ekipman olmadan tek eli cebinde yaptığı atışla gümüş madalya kazanıp fenomen olan atıcı.", "Yusuf_Dikeç"),
    makePerson("alex-de-souza", "Alex de Souza", "spor", "Eski Futbolcu & Teknik Direktör", "1977 doğumlu (49 yaş)", "Brezilya",
      ["Fenerbahçe 10 numarası", "Kadıköy'de heykeli var", "Gol & asist kralı", "Sol ayak frikik"],
      "Fenerbahçe'de 8 sezon oynayıp 170'ten fazla gol atan, taraftarların heykelini diktiği Brezilyalı efsane.", "Alex_de_Souza"),
    makePerson("lebron-james", "LeBron James", "spor", "Basketbolcu (NBA)", "1984 doğumlu (42 yaş)", "ABD / Ohio",
      ["King James", "NBA Sayı Kralı", "4 NBA Şampiyonluğu", "23 Numara"],
      "NBA tarihinde 40.000 sayıyı aşan ilk oyuncu olan ve 20 yılı aşkın süredir zirvede kalan basketbolcu.", "LeBron_James"),
    makePerson("alperen-sengun", "Alperen Şengün", "spor", "Basketbolcu (NBA)", "2002 doğumlu (24 yaş)", "Türkiye / Giresun",
      ["Houston Rockets", "NBA All-Star", "Pota altı pas zekâsı", "Genç Türk pivot"],
      "NBA'de Houston Rockets'ın lider pivotu hâline gelen ve All-Star seçilen genç Türk basketbol yıldızı.", "Alperen_Şengün"),
    makePerson("diego-maradona", "Diego Maradona", "spor", "Futbolcu", "1960–2020 (60 yaş)", "Arjantin",
      ["Tanrı'nın Eli", "1986 Dünya Kupası", "Napoli efsanesi", "10 Numara"],
      "1986 Dünya Kupası'nda İngiltere'ye attığı 'Yüzyılın Golü' ve Napoli zaferleriyle futbol tarihinin en büyük efsanelerinden.", "Diego_Maradona"),
    makePerson("muhammad-ali", "Muhammed Ali", "spor", "Boksör", "1942–2016 (74 yaş)", "ABD / Kentucky",
      ["Kelebek gibi uçar arı gibi sokarım", "Ağır sıklet şampiyonu", "Olimpiyat altını", "Efsane boksör"],
      "Tarihin en büyük ağır sıklet boksörü kabul edilen, hızı, zekâsı ve insan hakları duruşuyla simgeleşen sporcu.", "Muhammed_Ali"),
    makePerson("kylian-mbappe", "Kylian Mbappé", "spor", "Futbolcu", "1998 doğumlu (28 yaş)", "Fransa / Paris",
      ["İnanılmaz hız", "2018 Dünya Kupası", "Real Madrid & PSG", "2022 final hat-trick"],
      "19 yaşında Dünya Kupası kazanan, 2022 finalinde hat-trick yapan ve Real Madrid forması giyen Fransız süperstar.", "Kylian_Mbappé"),
    makePerson("kenan-yildiz", "Kenan Yıldız", "spor", "Futbolcu", "2005 doğumlu (21 yaş)", "Almanya doğumlu / Türk",
      ["Juventus 10 numarası", "A Milli Takım", "Dil çıkarma sevinci", "Del Piero varisi"],
      "Juventus'un efsane 10 numaralı formasını giyen ve A Milli Takım'ın hücum yıldızı olan genç Türk futbolcu.", "Kenan_Yıldız"),

    // ==================== 4. BİLİM & MUCİTLER (14) ====================
    makePerson("albert-einstein", "Albert Einstein", "bilim", "Teorik Fizikçi", "1879–1955 (76 yaş)", "Almanya / ABD",
      ["E = mc²", "Görelilik Teorisi", "Dağınık beyaz saç", "Nobel Fizik Ödülü"],
      "Görelilik kuramı ve E=mc² denklemiyle modern fiziği temelden değiştiren dahi bilim insanı.", "Albert_Einstein"),
    makePerson("nikola-tesla", "Nikola Tesla", "bilim", "Mucit & Elektrik Mühendisi", "1856–1943 (86 yaş)", "Sırp kökenli / ABD",
      ["Alternatif Akım (AC)", "Tesla Bobini", "Edison ile rekabet", "Kablosuz enerji"],
      "Evlerimize ulaşan alternatif akım (AC) elektrik sistemini geliştiren vizyoner mühendis ve mucit.", "Nikola_Tesla"),
    makePerson("aziz-sancar", "Aziz Sancar", "bilim", "Biyokimyager", "1946 doğumlu (80 yaş)", "Türkiye / Mardin",
      ["2015 Nobel Kimya", "DNA onarımı keşfi", "Mardin Savur doğumlu", "Madalyayı Anıtkabir'e bağışladı"],
      "Hücrelerin hasarlı DNA'yı nasıl onardığını keşfederek 2015 Nobel Kimya Ödülü'nü kazanan Türk bilim insanı.", "Aziz_Sancar"),
    makePerson("marie-curie", "Marie Curie", "bilim", "Fizikçi & Kimyager", "1867–1934 (66 yaş)", "Polonya / Fransa",
      ["2 Farklı Alanda Nobel", "Radyoaktivite öncüsü", "Polonyum & Radyum", "İlk kadın Nobel"],
      "Hem Fizik hem Kimya alanında Nobel Ödülü kazanan tarihteki tek kişi; radyoaktivite öncüsü.", "Marie_Curie"),
    makePerson("isaac-newton", "Isaac Newton", "bilim", "Fizikçi & Matematikçi", "1643–1727 (84 yaş)", "İngiltere",
      ["Yerçekimi & Elma", "Hareket Yasaları", "Işık prizması", "Kalkülüs"],
      "Düşen elma hikâyesiyle tanınan, evrensel kütleçekim ve üç hareket yasasıyla klasik fiziği kuran bilim insanı.", "Isaac_Newton"),
    makePerson("stephen-hawking", "Stephen Hawking", "bilim", "Kozmolog & Fizikçi", "1942–2018 (76 yaş)", "İngiltere",
      ["Kara delikler", "Zamanın Kısa Tarihi", "Tekerlekli sandalye & ses", "ALS hastalığı"],
      "ALS hastalığına rağmen bilgisayar destekli sesiyle kara delikler üzerine çığır açan teoriler üreten kozmolog.", "Stephen_Hawking"),
    makePerson("ibn-i-sina", "İbn-i Sina", "bilim", "Hekim, Filozof & Bilgin", "980–1037 (57 yaş)", "Buhara / Orta Asya",
      ["Avicenna", "El-Kanun fi't-Tıb", "Tıbbın Hükümdarı", "Avrupa'da 600 yıl okutuldu"],
      "Batı'da 'Avicenna' adıyla bilinen, tıp ansiklopedisi Avrupa üniversitelerinde yüzyıllarca okutulan büyük bilgin.", "İbn-i_Sina"),
    makePerson("celal-sengor", "Celâl Şengör", "bilim", "Jeolog & Akademisyen", "1955 doğumlu (71 yaş)", "Türkiye / İstanbul",
      ["Deprem & yerbilim", "Devasa kütüphane", "İTÜ profesörü", "Teke Tek programları"],
      "Uluslararası akademilere seçilmiş Türk jeoloji profesörü; deprem uyarıları ve dev kütüphanesiyle tanınır.", "Celâl_Şengör"),
    makePerson("thomas-edison", "Thomas Edison", "bilim", "Mucit & İş İnsanı", "1847–1931 (84 yaş)", "ABD",
      ["Ampul", "1000+ patent", "Fonograf & sinema kamerası", "Doğru akım (DC)"],
      "Pratik elektrik ampulünü ve ses kayıt cihazını geliştiren, 1000'den fazla patente sahip Amerikalı mucit.", "Thomas_Edison"),
    makePerson("alan-turing", "Alan Turing", "bilim", "Matematikçi & Bilgisayar Bilimcisi", "1912–1954 (41 yaş)", "İngiltere",
      ["Enigma şifresini kırdı", "Turing Testi", "Yapay zekânın babası", "Modern bilgisayar kuramı"],
      "II. Dünya Savaşı'nda Enigma şifresini kıran ve modern bilgisayar bilimi ile yapay zekânın temellerini atan dahi.", "Alan_Turing"),
    makePerson("galileo-galilei", "Galileo Galilei", "bilim", "Astronom & Fizikçi", "1564–1642 (77 yaş)", "İtalya",
      ["Teleskop öncüsü", "Yine de dönüyor!", "Jüpiter'in uyduları", "Modern astronomi"],
      "Teleskopla gökyüzünü gözlemleyip Dünya'nın Güneş etrafında döndüğünü savunan modern bilimin babalarından.", "Galileo_Galilei"),
    makePerson("charles-darwin", "Charles Darwin", "bilim", "Doğa Bilimci", "1809–1882 (73 yaş)", "İngiltere",
      ["Evrim Teorisi", "Türlerin Kökeni", "Galapagos Adaları", "Doğal seçilim"],
      "Beagle yolculuğu ve Galapagos gözlemleriyle doğal seçilim yoluyla evrim kuramını ortaya koyan doğa bilimci.", "Charles_Darwin"),
    makePerson("cahit-arf", "Cahit Arf", "bilim", "Matematikçi", "1910–1997 (87 yaş)", "Selanik / Türkiye",
      ["10 TL banknotunda resmi var", "Arf Değişmezi", "TÜBİTAK kurucularından", "Ünlü Türk matematikçi"],
      "Arf Değişmezi ve Arf Halkaları ile dünya matematiğine adını yazdıran, 10 Türk Lirası üzerinde portresi bulunan bilim insanı.", "Cahit_Arf"),
    makePerson("steve-jobs", "Steve Jobs", "bilim", "Teknoloji Vizyoneri", "1955–2011 (56 yaş)", "ABD / Kaliforniya",
      ["Apple & iPhone", "Siyah boğazlı kazak", "Pixar & Mac", "Minimalist tasarım"],
      "Bir garajda kurduğu Apple ile Mac, iPod ve iPhone'u dünyaya sunarak akıllı telefon çağını başlatan kurucu.", "Steve_Jobs"),

    // ==================== 5. TARİH & LİDERLER (14) ====================
    makePerson("mustafa-kemal-ataturk", "Mustafa Kemal Atatürk", "tarih", "Devlet Adamı & Mareşal", "1881–1938 (57 yaş)", "Selanik / Türkiye",
      ["Cumhuriyetin kurucusu", "Çanakkale & Kurtuluş Savaşı", "Nutuk", "19 Mayıs & 29 Ekim"],
      "Kurtuluş Savaşı'nın Başkomutanı, Türkiye Cumhuriyeti'nin kurucusu ve ilk Cumhurbaşkanı.", "Mustafa_Kemal_Atatürk"),
    makePerson("fatih-sultan-mehmed", "Fatih Sultan Mehmed", "tarih", "Osmanlı Padişahı (II. Mehmed)", "1432–1481 (49 yaş)", "Edirne / Osmanlı",
      ["1453 İstanbul'un Fethi", "21 yaşında fatih", "Gemileri karadan yürüttü", "Çok dilli bilgin"],
      "21 yaşındayken İstanbul'u fethederek Orta Çağ'ı kapatıp Yeni Çağ'ı açan büyük Osmanlı padişahı.", "II._Mehmed"),
    makePerson("mimar-sinan", "Mimar Sinan", "tarih", "Osmanlı Başmimarı", "1489–1588 (98 yaş)", "Kayseri / Osmanlı",
      ["Selimiye & Süleymaniye", "350+ eser", "Deprem & akustik dehası", "Ustalık eserim"],
      "Süleymaniye'yi kalfalık, Edirne Selimiye Camii'ni ustalık eseri olarak tanımlayan dünya mimarlık dehası.", "Mimar_Sinan"),
    makePerson("sabiha-gokcen", "Sabiha Gökçen", "tarih", "Pilot", "1913–2001 (88 yaş)", "Türkiye / Bursa",
      ["İlk kadın savaş pilotu", "Atatürk'ün manevi kızı", "İstanbul havalimanı adı", "8000+ saat uçuş"],
      "Dünyanın ilk kadın savaş pilotu ve İstanbul'un ikinci büyük havalimanına adı verilen havacılık öncüsü.", "Sabiha_Gökçen"),
    makePerson("ilber-ortayli", "İlber Ortaylı", "tarih", "Tarihçi & Yazar", "1947 doğumlu (79 yaş)", "Avusturya doğumlu / Türk",
      ["Cahil! repliği", "Topkapı Sarayı eski müdürü", "Birçok dil bilir", "Osmanlı tarihçisi"],
      "Engin tarih bilgisi, çok dilliliği ve esprili çıkışlarıyla sevilen ünlü Türk tarih profesörü.", "İlber_Ortaylı"),
    makePerson("kanuni-sultan-suleyman", "Kanuni Sultan Süleyman", "tarih", "Osmanlı Padişahı", "1494–1566 (71 yaş)", "Trabzon / Osmanlı",
      ["Muhteşem Süleyman", "46 yıl tahtta kaldı", "Hürrem Sultan", "Muhibbi mahlaslı şair"],
      "Osmanlı'nın en uzun süre tahtta kalan, imparatorluğu zirveye taşıyan ve 'Muhibbi' mahlasıyla şiirler yazan padişahı.", "I._Süleyman"),
    makePerson("kleopatra", "Kleopatra", "tarih", "Antik Mısır Kraliçesi", "MÖ 69–MÖ 30 (39 yaş)", "Antik Mısır",
      ["Mısır'ın son firavunu", "Jül Sezar & Antonius", "Zekâsı ve dilleri", "Süt banyosu efsanesi"],
      "Antik Mısır'ın son Helenistik kraliçesi; diplomatik zekâsı, çok dilliliği ve Roma ile ilişkileriyle tarihe geçmiştir.", "VII._Kleopatra"),
    makePerson("napolyon-bonapart", "Napolyon Bonapart", "tarih", "Fransız İmparatoru & General", "1769–1821 (51 yaş)", "Korsika / Fransa",
      ["Kısa boy & elini ceketine sokması", "Waterloo Savaşı", "Avrupa fetihleri", "Sürgün adası"],
      "Fransız Devrimi sonrası Avrupa'nın büyük bölümünü fetheden ve Waterloo'da yenilerek sürgüne gönderilen komutan.", "Napolyon_Bonapart"),
    makePerson("jul-sezar", "Jül Sezar", "tarih", "Roma Generali & Devlet Adamı", "MÖ 100–MÖ 44 (55 yaş)", "Antik Roma",
      ["Sen de mi Brütüs?", "Geldim, gördüm, yendim", "Roma senatosunda suikast", "Defne tacı"],
      "Roma Cumhuriyeti'nin imparatorluğa dönüşümünde kilit rol oynayan, 'Veni, Vidi, Vici' sözüyle ünlü komutan.", "Jül_Sezar"),
    makePerson("piri-reis", "Piri Reis", "tarih", "Osmanlı Denizcisi & Haritacı", "1465–1553 (88 yaş)", "Gelibolu / Osmanlı",
      ["1513 Dünya Haritası", "Amerika kıtasını çizdi", "Kitab-ı Bahriye", "Ünlü amiral"],
      "1513 yılında çizdiği ve Amerika kıtasını şaşırtıcı doğrulukla gösteren dünya haritasıyla ünlü Osmanlı denizcisi.", "Pîrî_Reis"),
    makePerson("barbaros-hayreddin", "Barbaros Hayreddin Paşa", "tarih", "Osmanlı Kaptan-ı Deryası", "1478–1546 (68 yaş)", "Midilli / Osmanlı",
      ["Preveze Deniz Zaferi", "Akdeniz'i Türk gölü yaptı", "Kızıl sakal (Barbarossa)", "Beşiktaş'ta türbesi"],
      "Preveze Deniz Muharebesi'nde Haçlı donanmasını yenerek Akdeniz hakimiyetini sağlayan efsanevi Osmanlı amirali.", "Barbaros_Hayreddin_Paşa"),
    makePerson("neil-armstrong", "Neil Armstrong", "tarih", "Astronot", "1930–2012 (82 yaş)", "ABD / Ohio",
      ["Ay'a ilk ayak basan insan", "Apollo 11 (1969)", "İnsanlık için dev bir adım", "NASA astronotu"],
      "20 Temmuz 1969'da Apollo 11 göreviyle Ay yüzeyine ayak basan ilk insan olarak tarihe geçen astronot.", "Neil_Armstrong"),
    makePerson("buyuk-iskender", "Büyük İskender", "tarih", "Makedonya Kralı & Komutan", "MÖ 356–MÖ 323 (32 yaş)", "Makedonya",
      ["Hiç savaş kaybetmedi", "Hindistan'a kadar fetih", "Aristo'nun öğrencisi", "Gordion Düğümü"],
      "32 yıllık kısa ömründe Yunanistan'dan Hindistan'a kadar uzanan dev imparatorluk kuran yenilgisiz komutan.", "Büyük_İskender"),
    makePerson("nelson-mandela", "Nelson Mandela", "tarih", "Devlet Adamı & Aktivist", "1918–2013 (95 yaş)", "Güney Afrika",
      ["27 yıl hapis", "Nobel Barış Ödülü", "Irkçılık karşıtı lider", "İlk siyahi devlet başkanı"],
      "Güney Afrika'da ırk ayrımcılığına karşı verdiği mücadeleyle 27 yıl hapis yatıp ülkenin ilk siyahi başkanı olan barış simgesi.", "Nelson_Mandela"),

    // ==================== 6. DÜNYA YILDIZLARI (14) ====================
    makePerson("elon-musk", "Elon Musk", "dunya", "Teknoloji Girişimcisi", "1971 doğumlu (55 yaş)", "Güney Afrika / ABD",
      ["Tesla & SpaceX", "X (Twitter) sahibi", "Mars kolonisi", "Dünyanın en zenginlerinden"],
      "Tesla elektrikli araçları, SpaceX roketleri ve X platformunun arkasındaki vizyoner teknoloji girişimcisi.", "Elon_Musk"),
    makePerson("michael-jackson", "Michael Jackson", "dunya", "Pop Sanatçısı & Dansçı", "1958–2009 (50 yaş)", "ABD",
      ["Popun Kralı", "Moonwalk dansı", "Thriller & Billie Jean", "Tek beyaz eldiven"],
      "Müzik tarihinin en çok satan albümü 'Thriller'a imza atan ve Moonwalk dansıyla dünyayı büyüleyen efsane.", "Michael_Jackson"),
    makePerson("taylor-swift", "Taylor Swift", "dunya", "Şarkıcı & Söz Yazarı", "1989 doğumlu (37 yaş)", "ABD",
      ["The Eras Tour", "Swifties hayranları", "14 Grammy Ödülü", "Country'den popa"],
      "Rekor kıran The Eras Tour konserleri ve 14 Grammy ödülüyle çağımızın en büyük pop yıldızlarından.", "Taylor_Swift"),
    makePerson("leonardo-dicaprio", "Leonardo DiCaprio", "dunya", "Hollywood Oyuncusu", "1974 doğumlu (52 yaş)", "ABD / Los Angeles",
      ["Titanic & Inception", "The Revenant (Oscar)", "Para Avcısı", "Çevre aktivisti"],
      "'Titanic', 'Inception' ve 'Para Avcısı' başyapıtlarının yıldızı, Oscar ödüllü Hollywood aktörü.", "Leonardo_DiCaprio"),
    makePerson("johnny-depp", "Johnny Depp", "dunya", "Sinema Oyuncusu", "1963 doğumlu (63 yaş)", "ABD",
      ["Kaptan Jack Sparrow", "Karayip Korsanları", "Makas Eller", "Eksantrik roller"],
      "'Karayip Korsanları'ndaki Kaptan Jack Sparrow rolüyle dünya çapında tanınan karizmatik aktör.", "Johnny_Depp"),
    makePerson("rihanna", "Rihanna", "dunya", "Şarkıcı & İş Kadını", "1988 doğumlu (38 yaş)", "Barbados",
      ["Umbrella & Diamonds", "Fenty Beauty kurucusu", "Super Bowl şovu", "9 Grammy"],
      "Hit şarkıları ve Fenty Beauty kozmetik imparatorluğuyla hem müzikte hem iş dünyasında zirvede olan yıldız.", "Rihanna"),
    makePerson("charlie-chaplin", "Charlie Chaplin", "dunya", "Sessiz Sinema Yıldızı", "1889–1977 (88 yaş)", "İngiltere",
      ["Şarlo (The Tramp)", "Baston & melon şapka", "Küçük bıyık", "Sessiz sinema ustası"],
      "Melon şapkası, bastonu ve komik yürüyüşüyle 'Şarlo' karakterini yaratan sessiz sinema efsanesi.", "Charlie_Chaplin"),
    makePerson("brad-pitt", "Brad Pitt", "dunya", "Hollywood Oyuncusu", "1963 doğumlu (63 yaş)", "ABD",
      ["Fight Club (Tyler Durden)", "Truva & Yedi", "Oscar ödüllü", "Hollywood jönü"],
      "'Fight Club', 'Se7en' ve 'Truva' gibi kült filmlerle dünya sinemasının en tanınan yıldızlarından.", "Brad_Pitt"),
    makePerson("tom-cruise", "Tom Cruise", "dunya", "Aksiyon Filmi Yıldızı", "1962 doğumlu (64 yaş)", "ABD",
      ["Görevimiz Tehlike", "Top Gun (Maverick)", "Dublörsüz tehlikeli sahneler", "Koşma sahneleri"],
      "Uçağa tutunmaktan gökdelen tırmanmaya kadar tüm aksiyon sahnelerini dublörsüz çeken 'Top Gun' ve 'Mission: Impossible' yıldızı.", "Tom_Cruise"),
    makePerson("keanu-reeves", "Keanu Reeves", "dunya", "Sinema Oyuncusu", "1964 doğumlu (62 yaş)", "Kanada / Lübnan doğumlu",
      ["Matrix (Neo)", "John Wick", "Mütevazı kişilik", "Metroda seyahat eder"],
      "'The Matrix'teki Neo ve 'John Wick' rolleriyle aksiyon sinemasına damga vuran, mütevazılığıyla çok sevilen aktör.", "Keanu_Reeves"),
    makePerson("eminem", "Eminem", "dunya", "Rap Sanatçısı", "1972 doğumlu (54 yaş)", "ABD / Detroit",
      ["Slim Shady", "Lose Yourself (Oscar)", "Rap God hızı", "15 Grammy"],
      "Gerçek adı Marshall Mathers olan, 'Lose Yourself' ile Oscar kazanan ve tarihin en çok satan rap sanatçısı.", "Eminem"),
    makePerson("billie-eilish", "Billie Eilish", "dunya", "Pop Şarkıcısı", "2001 doğumlu (25 yaş)", "ABD / Los Angeles",
      ["Bad Guy", "Genç yaşta 2 Oscar", "Bol kıyafetler & renkli saç", "Kardeşi Finneas ile müzik"],
      "18 yaşında Grammy rekorları kıran, James Bond ve Barbie şarkılarıyla 2 Oscar kazanan Z kuşağı müzik ikonu.", "Billie_Eilish"),
    makePerson("adele", "Adele", "dunya", "Şarkıcı & Söz Yazarı", "1988 doğumlu (38 yaş)", "İngiltere / Londra",
      ["Hello & Someone Like You", "Skyfall (Oscar)", "16 Grammy Ödülü", "Duygusal güçlü ses"],
      "'Rolling in the Deep' ve 'Hello' gibi dünya çapında rekor kıran baladlarıyla tanınan güçlü sesli İngiliz şarkıcı.", "Adele"),
    makePerson("jackie-chan", "Jackie Chan", "dunya", "Aksiyon Oyuncusu & Dövüş Sanatçısı", "1954 doğumlu (72 yaş)", "Hong Kong",
      ["Kung fu + komedi", "Bitirim İkili", "Eşyaları silah gibi kullanır", "Tüm kemiklerini kırdı"],
      "Dövüş sanatlarını komediyle birleştiren, tüm tehlikeli akrobasi sahnelerini kendisi yapan Hong Konglu efsane.", "Jackie_Chan"),

    // ==================== 7. EDEBİYAT & SANAT (12) ====================
    makePerson("leonardo-da-vinci", "Leonardo da Vinci", "edebiyat", "Ressam & Rönesans Dahisi", "1452–1519 (67 yaş)", "İtalya / Floransa",
      ["Mona Lisa", "Son Akşam Yemeği", "Uçan makine çizimleri", "Ters el yazısı"],
      "Mona Lisa'yı çizen ve yüzyıllar ötesini tasarlayan Rönesans döneminin çok yönlü dehası.", "Leonardo_da_Vinci"),
    makePerson("frida-kahlo", "Frida Kahlo", "edebiyat", "Ressam", "1907–1954 (47 yaş)", "Meksika",
      ["Bitişik kaşlar & çiçekli taç", "Otoportreler", "Renkli Meksika kültürü", "Zorlu yaşam"],
      "Otoportreleri ve ikonik tarzıyla 20. yüzyılın en ünlü kadın ressamı.", "Frida_Kahlo"),
    makePerson("vincent-van-gogh", "Vincent van Gogh", "edebiyat", "Ressam", "1853–1890 (37 yaş)", "Hollanda",
      ["Yıldızlı Gece", "Ayçiçekleri", "Kulağını kesmesi", "Kızıl sakal"],
      "Yaşarken neredeyse hiç tablo satamayıp bugün 'Yıldızlı Gece' ile dünyanın en değerli ressamlarından biri.", "Vincent_van_Gogh"),
    makePerson("wolfgang-amadeus-mozart", "Wolfgang Amadeus Mozart", "edebiyat", "Klasik Müzik Bestecisi", "1756–1791 (35 yaş)", "Avusturya",
      ["5 yaşında beste yaptı", "Türk Marşı", "600+ klasik eser", "Genç yaşta vefat"],
      "Çocuk yaşta harikalar yaratan, 'Türk Marşı' dâhil 600'den fazla ölümsüz eser bırakan müzik dehası.", "Wolfgang_Amadeus_Mozart"),
    makePerson("mevlana", "Mevlânâ Celâleddîn-i Rûmî", "edebiyat", "Mutasavvıf & Şair", "1207–1273 (66 yaş)", "Belh / Konya",
      ["Mesnevi", "Konya & Semazenler", "Ne olursan ol yine gel", "Hoşgörü felsefesi"],
      "'Mesnevi' eseri ve sevgi-hoşgörü felsefesiyle tüm dünyada tanınan büyük mutasavvıf ve şair.", "Mevlânâ_Celâleddîn-i_Rûmî"),
    makePerson("nazim-hikmet", "Nâzım Hikmet", "edebiyat", "Şair & Oyun Yazarı", "1902–1963 (61 yaş)", "Selanik / Türkiye",
      ["Mavi Gözlü Dev", "Serbest nazım öncüsü", "Memleketimden İnsan Manzaraları", "Romantik devrimci"],
      "Türk şiirine serbest ölçüyü getiren, eserleri 50'den fazla dile çevrilen dünyaca ünlü Türk şairi.", "Nâzım_Hikmet"),
    makePerson("sabahattin-ali", "Sabahattin Ali", "edebiyat", "Yazar & Şair", "1907–1948 (41 yaş)", "Türkiye",
      ["Kürk Mantolu Madonna", "Kuyucaklı Yusuf", "Aldırma Gönül şiiri", "Gözlüklü yazar"],
      "'Kürk Mantolu Madonna' romanı ve bestelenen unutulmaz şiirleriyle Türk edebiyatının en çok okunan yazarlarından.", "Sabahattin_Ali"),
    makePerson("orhan-pamuk", "Orhan Pamuk", "edebiyat", "Romancı", "1952 doğumlu (74 yaş)", "Türkiye / İstanbul",
      ["2006 Nobel Edebiyat Ödülü", "Masumiyet Müzesi", "Benim Adım Kırmızı", "İstanbul romanları"],
      "2006 yılında Nobel Edebiyat Ödülü'nü kazanan ilk Türk yazar; İstanbul'da kendi romanının müzesini açmıştır.", "Orhan_Pamuk"),
    makePerson("william-shakespeare", "William Shakespeare", "edebiyat", "Oyun Yazarı & Şair", "1564–1616 (52 yaş)", "İngiltere",
      ["Romeo ve Juliet", "Hamlet (Olmak ya da olmamak)", "Macbeth & Othello", "Tiyatronun babası"],
      "'Romeo ve Juliet' ve 'Hamlet' gibi oyunlarıyla dünya tiyatro ve edebiyat tarihinin en büyük yazarı.", "William_Shakespeare"),
    makePerson("pablo-picasso", "Pablo Picasso", "edebiyat", "Ressam & Heykeltıraş", "1881–1973 (91 yaş)", "İspanya",
      ["Kübizm kurucusu", "Guernica tablosu", "Geometrik portreler", "20. yüzyıl sanatı"],
      "Kübizm akımının kurucusu, savaş karşıtı 'Guernica' tablosuyla modern sanata yön veren İspanyol ressam.", "Pablo_Picasso"),
    makePerson("beethoven", "Ludwig van Beethoven", "edebiyat", "Besteci & Piyanist", "1770–1827 (56 yaş)", "Almanya",
      ["9. Senfoni & Für Elise", "İşitme kaybına rağmen besteledi", "Dağınık saçlar", "Klasik müzik devi"],
      "İşitme yetisini tamamen kaybetmesine rağmen 9. Senfoni gibi başyapıtları besteleyen dahi Alman besteci.", "Ludwig_van_Beethoven"),
    makePerson("yunus-emre", "Yunus Emre", "edebiyat", "Halk Şairi & Mutasavvıf", "1240–1321 (81 yaş)", "Anadolu",
      ["Sevelim sevilelim", "Yalın Türkçe şiir", "Taptuk Emre dergâhı", "Anadolu tasavvufu"],
      "13. yüzyılda duru Türkçesi ve 'Yaratılanı severim Yaratandan ötürü' felsefesiyle Anadolu'yu aydınlatan ozan.", "Yunus_Emre"),

    // ==================== 8. İNTERNET & POPÜLER KÜLTÜR (12) ====================
    makePerson("mrbeast", "MrBeast", "internet", "YouTuber & İçerik Üreticisi", "1998 doğumlu (28 yaş)", "ABD",
      ["En çok aboneli YouTuber", "Dev para ödüllü yarışmalar", "Feastables çikolata", "Hayır projeleri"],
      "Devasa bütçeli yarışma videoları ve yardım projeleriyle YouTube'un en çok aboneye sahip içerik üreticisi.", "MrBeast"),
    makePerson("baris-ozcan", "Barış Özcan", "internet", "YouTuber & Hikâye Anlatıcısı", "1974 doğumlu (52 yaş)", "Türkiye / ABD",
      ["Sanat, Tasarım, Teknoloji", "Zinciri Kırma", "Sakin diksiyon", "Pazar sabahı videoları"],
      "Bilim, sanat ve teknolojiyi akıcı bir dille anlatan, 'Zinciri Kırma' akımıyla tanınan ünlü Türk YouTuber.", "Barış_Özcan"),
    makePerson("enes-batur", "Enes Batur", "internet", "YouTuber", "1998 doğumlu (28 yaş)", "Türkiye / Antalya",
      ["NDNG (NewDayNewGame)", "Türkiye'nin ilk 10M+ YouTuber'ı", "Hayal mi Gerçek mi filmi", "Oyun & eğlence"],
      "Oyun ve eğlence videolarıyla Türkiye'de YouTube kültürünü büyüten ve rekor aboneye ulaşan içerik üreticisi.", "Enes_Batur"),
    makePerson("orkun-isitmak", "Orkun Işıtmak", "internet", "YouTuber & Sunucu", "1996 doğumlu (30 yaş)", "Türkiye / İzmir",
      ["Deney & meydan okuma videoları", "Korku & seyahat", "İyi Oyun", "Altın Kelebek ödüllü"],
      "Yaratıcı meydan okuma, deney ve seyahat videolarıyla Türkiye'nin en çok izlenen içerik üreticilerinden.", "Orkun_Işıtmak"),
    makePerson("elraenn", "Elraenn (Tuğkan Gönültaş)", "internet", "Yayıncı (Twitch / Kick)", "1987 doğumlu (39 yaş)", "Türkiye / İstanbul",
      ["Limon Tayfa", "Karınca Çiftliğim", "Anı & sohbet yayınları", "Rekor canlı izleyici"],
      "Egzotik hayvan/karınca videolarından Türkiye'nin en çok izlenen canlı yayıncılığına uzanan, anı anlatımlarıyla sevilen isim.", "Tuğkan_Gönültaş"),
    makePerson("ruhi-cenet", "Ruhi Çenet", "internet", "Belgesel YouTuber", "1990 doğumlu (36 yaş)", "Türkiye / Aydın",
      ["Dünyanın en ekstrem yerleri", "Bilgi & belgesel videoları", "Çok dilli kanallar", "Kuzey Kutbu / çöl çekimleri"],
      "Dünyanın en soğuk, en sıcak ve en tehlikeli bölgelerine giderek belgesel videoları çeken araştırmacı YouTuber.", "Ruhi_Çenet"),
    makePerson("nusret", "Nusret Gökçe (Salt Bae)", "internet", "Şef & Restorancı", "1983 doğumlu (43 yaş)", "Türkiye / Erzurum",
      ["Tuz serpme hareketi (Salt Bae)", "Yuvarlak güneş gözlüğü", "Nusr-Et restoranları", "Altın kaplama biftek"],
      "İkonik tuz serpme hareketiyle tüm dünyada 'Salt Bae' olarak viral olan ve dünya başkentlerinde restoranlar açan şef.", "Nusret_Gökçe"),
    makePerson("czn-burak", "CZN Burak", "internet", "Şef & Sosyal Medya Fenomeni", "1994 doğumlu (32 yaş)", "Türkiye / Hatay",
      ["Kameraya bakarak gülümseme", "Dev porsiyon yemekler", "Hatay mutfağı", "On milyonlarca takipçi"],
      "Kameraya sürekli gülümseyerek dev kazanlarda yemek pişirdiği videolarıyla dünya çapında ünlenen Hataylı şef.", "Burak_Özdemir"),
    makePerson("mark-zuckerberg", "Mark Zuckerberg", "internet", "Yazılımcı & CEO (Meta)", "1984 doğumlu (42 yaş)", "ABD",
      ["Facebook kurucusu", "Instagram & WhatsApp (Meta)", "Harvard yurt odası", "Gri tişört"],
      "Harvard'daki yurt odasında Facebook'u kurarak sosyal medya çağını başlatan Meta şirketinin CEO'su.", "Mark_Zuckerberg"),
    makePerson("pewdiepie", "PewDiePie", "internet", "YouTuber", "1989 doğumlu (37 yaş)", "İsveç / Japonya",
      ["Brofist", "100 milyon abone öncüsü", "Oyun & meme incelemeleri", "İsveçli fenomen"],
      "Yıllarca YouTube'un en çok aboneli bireysel kanalı olan ve internet meme kültürünü şekillendiren İsveçli YouTuber.", "PewDiePie"),
    makePerson("ishowspeed", "IShowSpeed", "internet", "Yayıncı & YouTuber", "2005 doğumlu (21 yaş)", "ABD / Ohio",
      ["Aşırı yüksek enerji", "Cristiano Ronaldo hayranı", "Ters takla (backflip)", "Dünya turu yayınları"],
      "Cristiano Ronaldo tutkusu, çılgın tepkileri ve sokak canlı yayınlarıyla Z kuşağının en popüler yayıncılarından.", "IShowSpeed"),
    makePerson("danla-bilic", "Danla Bilic", "internet", "YouTuber & İnfluencer", "1994 doğumlu (32 yaş)", "Türkiye / Kütahya",
      ["Makyaj & sohbet videoları", "Esprili başlıklar", "DanlaCast", "Sosyal medya fenomeni"],
      "Makyaj yaparken yaptığı esprili sohbet videolarıyla YouTube'da milyonlara ulaşan popüler Türk influencer.", "Danla_Bilic"),

    // ==================== 9. EFSANE KURGU KARAKTERLERİ (12) ====================
    makePerson("harry-potter", "Harry Potter", "kurgu", "Büyücü (Kurgu Karakter)", "1980 kurgu doğumlu", "İngiltere / Hogwarts",
      ["Alnında şimşek yara izi", "Yuvarlak gözlük", "Hogwarts & Gryffindor", "Voldemort'un rakibi"],
      "J.K. Rowling'in yarattığı, alnındaki şimşek izi ve yuvarlak gözlüğüyle tanınan Hogwarts'ın ünlü genç büyücüsü.", "Harry_Potter_(karakter)"),
    makePerson("batman", "Batman (Bruce Wayne)", "kurgu", "Süper Kahraman (DC)", "1939'dan beri", "Gotham Şehri (Kurgu)",
      ["Yarasa kostümü", "Süper gücü yok, zengin & dahi", "Batmobile", "Joker'in baş düşmanı"],
      "Süper güçleri olmadan zekâsı, dövüş sanatları ve yüksek teknolojisiyle Gotham şehrini koruyan Kara Şövalye.", "Batman"),
    makePerson("spider-man", "Örümcek Adam (Spider-Man)", "kurgu", "Süper Kahraman (Marvel)", "1962'den beri", "New York (Kurgu)",
      ["Radyoaktif örümcek ısırığı", "Ağ fırlatma & duvar tırmanma", "Büyük güç büyük sorumluluk", "Peter Parker"],
      "Radyoaktif örümcek ısırığıyla süper güçler kazanan, kırmızı-mavi kostümlü New Yorklu kahraman Peter Parker.", "Örümcek_Adam"),
    makePerson("polat-alemdar", "Polat Alemdar", "kurgu", "Dizi Karakteri (Kurtlar Vadisi)", "2003–2016", "Türkiye (Kurgu)",
      ["Kurtlar Vadisi", "Yüz nakli (Ali Candan)", "Siyah takım elbise", "Memati & Abdülhey"],
      "Ali Candan kimliğinden yüz nakliyle Polat Alemdar'a dönüşen, Türk televizyon tarihinin en ikonik aksiyon karakteri.", "Polat_Alemdar"),
    makePerson("sherlock-holmes", "Sherlock Holmes", "kurgu", "Kurgu Dedektif", "1887'den beri", "Londra / 221B Baker St.",
      ["Büyüteç & pipo", "Olağanüstü gözlem zekâsı", "Dr. Watson", "Arthur Conan Doyle"],
      "Küçücük ipuçlarından imkânsız gizemleri çözen, 221B Baker Sokağı'nda yaşayan dünyanın en ünlü kurgu dedektifi.", "Sherlock_Holmes"),
    makePerson("darth-vader", "Darth Vader", "kurgu", "Sinema Karakteri (Star Wars)", "1977'den beri", "Uzak Galaksi (Kurgu)",
      ["Siyah maske & ağır nefes", "Kırmızı ışın kılıcı", "Ben senin babanım", "Karanlık Taraf"],
      "Siyah zırhı, ikonik nefes sesi ve kırmızı ışın kılıcıyla sinema tarihinin en unutulmaz kötü/trajik karakteri.", "Darth_Vader"),
    makePerson("nasreddin-hoca", "Nasreddin Hoca", "kurgu", "Mizah Bilgesi & Halk Kahramanı", "13. yüzyıl", "Akşehir / Anadolu",
      ["Eşeğe ters binmesi", "Göle maya çalması", "Ya tutarsa!", "Kavuk & beyaz sakal"],
      "Eşeğe ters binmesi ve 'Ya tutarsa!' diyerek göle yoğurt mayalamasıyla tanınan Anadolu'nun hazırcevap mizah bilgesi.", "Nasreddin_Hoca"),
    makePerson("super-mario", "Super Mario", "kurgu", "Video Oyunu Karakteri (Nintendo)", "1981'den beri", "Mantar Krallığı (Kurgu)",
      ["Kırmızı şapka & tulum", "İtalyan tesisatçı & bıyık", "Prenses Peach'i kurtarır", "Mantar yiyince büyür"],
      "Kırmızı şapkası, bıyığı ve zıplayarak kırdığı tuğlalarla video oyun tarihinin en tanınan maskotu.", "Mario_(karakter)"),
    makePerson("behzat-c", "Behzat Ç.", "kurgu", "Dizi Karakteri (Cinayet Büro)", "2010'dan beri", "Türkiye / Ankara",
      ["Ankara Cinayet Büro amiri", "Saçma sapan konuşma la!", "Tespih & siyah mont", "Erdal Beşikçioğlu"],
      "Ankara sokaklarında kendi kurallarıyla adalet arayan, asi ve duygusal Cinayet Büro başkomiseri.", "Behzat_Ç."),
    makePerson("joker", "Joker", "kurgu", "Süper Kötü (DC)", "1940'tan beri", "Gotham Şehri (Kurgu)",
      ["Yeşil saç & palyaço makyajı", "Mor takım elbise", "Korkutucu kahkaha", "Batman'in baş düşmanı"],
      "Palyaço makyajı, kaos tutkusu ve unutulmaz kahkahasıyla çizgi roman ve sinema tarihinin en ünlü kötü karakteri.", "Joker_(karakter)"),
    makePerson("keloglan", "Keloğlan", "kurgu", "Türk Masal Kahramanı", "Geleneksel Anadolu Masalı", "Anadolu",
      ["Saçsız baş", "Kurnaz & iyi kalpli", "Annesi & eşeği", "Devleri zekâsıyla yener"],
      "Türk halk masallarının şanslı, hazırcevap, dürüst ve devleri bile zekâsıyla alt eden sevilen kahramanı.", "Keloğlan"),
    makePerson("iron-man", "Iron Man (Tony Stark)", "kurgu", "Süper Kahraman (Marvel)", "1963'ten beri", "ABD (Kurgu)",
      ["Kırmızı-altın uçan zırh", "Dahi milyarder mucit", "Göğsünde Ark Reaktörü", "Avengers lideri"],
      "Kendi tasarladığı yüksek teknolojili demir zırhla dünyayı kurtaran dahi ve esprili milyarder Tony Stark.", "Iron_Man"),
  ];

  // Botlar için kategori bazlı gerçekçi blöf ipuçları
  const BOT_IMPOSTER_CLUES = {
    all: ["Türkiye'de ve dünyada çok tanınıyor", "Kendine özgü çok belirgin bir tarzı var", "İsmi geçince hemen herkes tanır", "Kendi alanında efsane sayılıyor"],
    muzik: ["Şarkıları hâlâ çok dinleniyor", "Sesi ve sahne duruşu çok karakteristik", "Müzik dünyasında büyük iz bıraktı", "Birçok unutulmaz eseri var"],
    sinema: ["Ekranlarda herkesin bildiği yüzlerden", "Unutulmaz replikleri ve rolleri var", "Kamera önünde çok başarılı bir isim", "İzleyicilerin çok sevdiği bir karakter"],
    spor: ["Sahada çok büyük başarılara imza attı", "Spor tarihinde adı sıkça anılır", "Taraftarların hayran olduğu bir sporcu", "Disiplini ve yeteneğiyle öne çıkıyor"],
    bilim: ["İnsanlığa büyük katkılar sağlamış bir isim", "Zekâsı ve çalışmalarıyla ders kitaplarında", "Kendi alanında çığır açan işler yaptı", "Bilim dünyasında çok saygı görür"],
    tarih: ["Tarih kitaplarında önemli bir yeri var", "Dönemine damga vurmuş büyük bir figür", "Adı bugün hâlâ saygıyla anılıyor", "Çok güçlü bir liderlik hikâyesi var"],
    dunya: ["Tüm dünyada milyonlarca hayranı var", "Uluslararası çapta çok popüler", "Medyada sık sık gündeme geliyor", "Küresel bir ikon hâline geldi"],
    edebiyat: ["Eserleri yıllar geçse de değerini koruyor", "Sanat ve kültür dünyasının dev isimlerinden", "Kendine has derin bir anlatımı var", "Klasikleşmiş çalışmalarıyla tanınır"],
    internet: ["Sosyal medyada milyonlarca takipçisi var", "Videoları kısa sürede viral oluyor", "Gençler arasında çok popüler bir isim", "İnternet kültürünün en bilinen yüzlerinden"],
    kurgu: ["Filmleri veya hikâyeleriyle herkes tanır", "Çok ikonik bir görünümü ve tarzı var", "Popüler kültürün unutulmaz karakteri", "Yıllardır nesilden nesile seviliyor"],
  };

  const imageCache = new Map();

  function getCategoryInfo(categoryId) {
    return CATEGORIES[categoryId] || CATEGORIES.all;
  }

  function getAllCategories() {
    return Object.values(CATEGORIES);
  }

  function getAllPeople() {
    return PEOPLE.slice();
  }

  function getPeopleByCategory(categoryId) {
    if (!categoryId || categoryId === "all") return PEOPLE.slice();
    return PEOPLE.filter((p) => p.category === categoryId);
  }

  function getPersonById(id) {
    return PEOPLE.find((p) => p.id === id) || null;
  }

  function pickRandomPerson(categoryId, excludeIds) {
    const pool = getPeopleByCategory(categoryId);
    const excludeSet = new Set(excludeIds || []);
    const filtered = pool.filter((p) => !excludeSet.has(p.id));
    const list = filtered.length > 0 ? filtered : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  function getBotCluesForPerson(person) {
    if (!person) return { villager: BOT_IMPOSTER_CLUES.all, imposter: BOT_IMPOSTER_CLUES.all };
    const villager = [
      ...person.traits,
      person.profession,
      person.origin + " kökenli/bağlantılı",
    ].filter(Boolean);
    const imposter = BOT_IMPOSTER_CLUES[person.category] || BOT_IMPOSTER_CLUES.all;
    return { villager, imposter };
  }

  function buildFallbackSvgDataUrl(person) {
    const cat = getCategoryInfo(person && person.category);
    const name = (person && person.name) || "Gizli Kişi";
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toLocaleUpperCase("tr-TR"))
      .join("");

    const c1 = cat.color || "#6366f1";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" viewBox="0 0 320 320">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${c1}" />
          <stop offset="100%" stop-color="#0f172a" />
        </linearGradient>
      </defs>
      <rect width="320" height="320" rx="28" fill="url(#g)" />
      <circle cx="160" cy="126" r="56" fill="rgba(255,255,255,0.16)" />
      <path d="M72 288 C78 224, 114 196, 160 196 C206 196, 242 224, 248 288 Z" fill="rgba(255,255,255,0.14)" />
      <text x="160" y="144" text-anchor="middle" fill="#ffffff" font-family="system-ui,Segoe UI,sans-serif" font-size="48" font-weight="800">${initials}</text>
      <text x="160" y="256" text-anchor="middle" fill="rgba(255,255,255,0.92)" font-family="system-ui,Segoe UI,sans-serif" font-size="20" font-weight="700">${cat.icon}</text>
    </svg>`;
    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  async function resolvePersonImage(person) {
    if (!person) return "";
    if (imageCache.has(person.id)) return imageCache.get(person.id);
    const fallback = buildFallbackSvgDataUrl(person);

    if (!person.wiki || !person.wiki.title || typeof fetch !== "function") {
      imageCache.set(person.id, fallback);
      return fallback;
    }

    try {
      const lang = person.wiki.lang || "tr";
      const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(person.wiki.title)}`;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (res.ok) {
        const data = await res.json();
        const thumb = (data && data.thumbnail && data.thumbnail.source) || (data && data.originalimage && data.originalimage.source);
        if (thumb) {
          imageCache.set(person.id, thumb);
          return thumb;
        }
      }
    } catch (_) {}

    imageCache.set(person.id, fallback);
    return fallback;
  }

  return {
    CATEGORIES,
    PEOPLE,
    getCategoryInfo,
    getAllCategories,
    getAllPeople,
    getPeopleByCategory,
    getPersonById,
    pickRandomPerson,
    getBotCluesForPerson,
    buildFallbackSvgDataUrl,
    resolvePersonImage,
  };
});
