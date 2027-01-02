/**
 * Kim Bu? Imposter - Zengin Kişi Kartı Havuzu (72 Kişi, 5 Kategori)
 * - Her kişi için: isim, kategori, meslek, yaş/dönem, köken, 4 hızlı özellik etiketi, kısa biyografi,
 *   Wikipedia REST API başlığı (gerçek fotoğraf için) ve anında çalışan yüksek kaliteli SVG portre yedeği.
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
    muzik: { id: "muzik", label: "Müzik & Sanatçılar", icon: "🎵", color: "#ec4899" },
    sinema: { id: "sinema", label: "Sinema & Sahne", icon: "🎬", color: "#f59e0b" },
    spor: { id: "spor", label: "Spor", icon: "⚽", color: "#10b981" },
    bilim: { id: "bilim", label: "Bilim & Tarih", icon: "🔬", color: "#3b82f6" },
    dunya: { id: "dunya", label: "Dünya Yıldızları", icon: "🌍", color: "#8b5cf6" },
  };

  const PEOPLE = [
    // ==================== MÜZİK & SANATÇILAR (16) ====================
    {
      id: "baris-manco",
      name: "Barış Manço",
      category: "muzik",
      profession: "Anadolu Rock Sanatçısı & TV Sunucusu",
      era: "1943–1999 (56 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Uzun saç & bıyık", "Gümüş yüzükler", "7'den 77'ye", "Dağlar Dağlar"],
      bio: "Anadolu rock müziğinin öncüsü, '7'den 77'ye' programıyla dünyayı gezen ve 'Adam Olacak Çocuk' ile kuşaklara dokunan unutulmaz Türk sanatçısı.",
      wiki: { lang: "tr", title: "Barış_Manço" },
    },
    {
      id: "tarkan",
      name: "Tarkan",
      category: "muzik",
      profession: "Pop Müzik Sanatçısı (Megastar)",
      era: "1972 doğumlu (54 yaş)",
      origin: "Türkiye / Almanya doğumlu",
      traits: ["Megastar", "Şımarık (Kiss Kiss)", "Sahne dansları", "Kuzu Kuzu"],
      bio: "Türk pop müziğini dünyaya tanıtan, 'Şımarık' ve 'Kuzu Kuzu' gibi hit şarkılarıyla Avrupa listelerine giren ünlü Türk pop yıldızı.",
      wiki: { lang: "tr", title: "Tarkan" },
    },
    {
      id: "sezen-aksu",
      name: "Sezen Aksu",
      category: "muzik",
      profession: "Şarkıcı, Söz Yazarı & Besteci",
      era: "1954 doğumlu (72 yaş)",
      origin: "Türkiye / Denizli-İzmir",
      traits: ["Minik Serçe", "Yüzlerce beste", "Firuze & Gülümse", "Türk popunun annesi"],
      bio: "'Minik Serçe' lakabıyla tanınan, hem kendi albümleri hem de onlarca sanatçıya verdiği ölümsüz besteleriyle Türk pop müziğine yön veren isim.",
      wiki: { lang: "tr", title: "Sezen_Aksu" },
    },
    {
      id: "muslum-gurses",
      name: "Müslüm Gürses",
      category: "muzik",
      profession: "Arabesk & Halk Müziği Sanatçısı",
      era: "1953–2013 (59 yaş)",
      origin: "Türkiye / Şanlıurfa",
      traits: ["Müslüm Baba", "Nilüfer & Hangimiz Sevmedik", "Duygusal yorum", "Arabesk efsanesi"],
      bio: "Hayranlarının 'Müslüm Baba' diye seslendiği, arabeskten rock cover'larına uzanan güçlü yorumuyla Türkiye'nin en sevilen seslerinden biri.",
      wiki: { lang: "tr", title: "Müslüm_Gürses" },
    },
    {
      id: "neset-ertas",
      name: "Neşet Ertaş",
      category: "muzik",
      profession: "Halk Ozanı & Bağlama Ustası",
      era: "1938–2012 (74 yaş)",
      origin: "Türkiye / Kırşehir",
      traits: ["Bozkırın Tezenesi", "Bağlama ustası", "Gönül Dağı", "UNESCO Yaşayan İnsan Hazinesi"],
      bio: "'Bozkırın Tezenesi' olarak anılan, Orta Anadolu abdallık geleneğinin ve Türk halk müziğinin en büyük bağlama ustası ve ozanı.",
      wiki: { lang: "tr", title: "Neşet_Ertaş" },
    },
    {
      id: "zeki-muren",
      name: "Zeki Müren",
      category: "muzik",
      profession: "Türk Sanat Müziği Sanatçısı",
      era: "1931–1996 (64 yaş)",
      origin: "Türkiye / Bursa",
      traits: ["Sanat Güneşi", "Gösterişli sahne kostümleri", "Kusursuz Türkçe", "Elbet Bir Gün Buluşacağız"],
      bio: "'Sanat Güneşi' unvanıyla bilinen, eşsiz diksiyonu, özgün sahne kostümleri ve klasikleşen eserleriyle Türk sanat müziğinin efsanesi.",
      wiki: { lang: "tr", title: "Zeki_Müren" },
    },
    {
      id: "ajda-pekkan",
      name: "Ajda Pekkan",
      category: "muzik",
      profession: "Pop Müzik Sanatçısı",
      era: "1946 doğumlu (80 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Süperstar", "Bitmeyen sahne enerjisi", "Eurovision 1980", "Yakar Geçerim"],
      bio: "1970'lerden bugüne 'Süperstar' lakabıyla sahnelerde fırtına estiren, zamansız tarzı ve hit şarkılarıyla Türk popunun ikonu.",
      wiki: { lang: "tr", title: "Ajda_Pekkan" },
    },
    {
      id: "cem-karaca",
      name: "Cem Karaca",
      category: "muzik",
      profession: "Anadolu Rock Sanatçısı",
      era: "1945–2004 (58 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Güçlü bariton ses", "Tamirci Çırağı", "Resimdeki Gözyaşları", "Kasket & gözlük"],
      bio: "Anadolu rock'ın kurucularından, güçlü sesi ve toplumsal temalı şarkılarıyla Türk müzik tarihine damga vuran efsanevi sanatçı.",
      wiki: { lang: "tr", title: "Cem_Karaca" },
    },
    {
      id: "fazil-say",
      name: "Fazıl Say",
      category: "muzik",
      profession: "Piyanist & Klasik Müzik Bestecisi",
      era: "1970 doğumlu (56 yaş)",
      origin: "Türkiye / Ankara",
      traits: ["Dünyaca ünlü piyanist", "Kara Toprak eseri", "Mozart & Nazım Oratoryosu", "Uluslararası ödüller"],
      bio: "Dünyanın en prestijli konser salonlarında sahne alan, Türk ezgilerini klasik müzikle buluşturan uluslararası ödüllü piyanist ve besteci.",
      wiki: { lang: "tr", title: "Fazıl_Say" },
    },
    {
      id: "hadise",
      name: "Hadise",
      category: "muzik",
      profession: "Pop Şarkıcısı & TV Jürisi",
      era: "1985 doğumlu (41 yaş)",
      origin: "Belçika doğumlu / Türk",
      traits: ["Düm Tek Tek", "Eurovision 2009", "O Ses Türkiye jürisi", "Dans şovları"],
      bio: "2009 Eurovision'da 'Düm Tek Tek' ile dördüncü olan, enerjik sahne performansları ve televizyon jüri üyelikleriyle tanınan pop yıldızı.",
      wiki: { lang: "tr", title: "Hadise" },
    },
    {
      id: "asik-veysel",
      name: "Âşık Veysel",
      category: "muzik",
      profession: "Halk Ozanı & Şair",
      era: "1894–1973 (78 yaş)",
      origin: "Türkiye / Sivas (Şarkışla)",
      traits: ["Uzun İnce Bir Yoldayım", "Kara Toprak", "Görme engelli ozan", "Saz & sevgi teması"],
      bio: "Çocuk yaşta gözlerini kaybetmesine rağmen sazıyla ve 'Uzun İnce Bir Yoldayım' gibi dizeleriyle insanlık sevgisini anlatan büyük halk ozanı.",
      wiki: { lang: "tr", title: "Âşık_Veysel" },
    },
    {
      id: "ibrahim-tatlises",
      name: "İbrahim Tatlıses",
      category: "muzik",
      profession: "Türkücü, Besteci & Sunucu",
      era: "1952 doğumlu (74 yaş)",
      origin: "Türkiye / Şanlıurfa",
      traits: ["İmparator", "İbo Show", "Ayağında Kundura", "Güçlü tiz ses"],
      bio: "İnşaat işçiliğinden 'İmparator' lakabına uzanan hikâyesi, güçlü sesi ve yıllarca süren İbo Show programıyla tanınan ünlü sanatçı.",
      wiki: { lang: "tr", title: "İbrahim_Tatlıses" },
    },
    {
      id: "sertab-erener",
      name: "Sertab Erener",
      category: "muzik",
      profession: "Pop Şarkıcısı",
      era: "1964 doğumlu (62 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Eurovision 2003 Şampiyonu", "Everyway That I Can", "Opera eğitimi", "Güçlü vokal"],
      bio: "2003 yılında 'Everyway That I Can' ile Türkiye'ye tarihindeki ilk ve tek Eurovision birinciliğini getiren güçlü sesli pop sanatçısı.",
      wiki: { lang: "tr", title: "Sertab_Erener" },
    },
    {
      id: "teoman",
      name: "Teoman",
      category: "muzik",
      profession: "Rock Müzik Sanatçısı",
      era: "1967 doğumlu (59 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Türk rock yıldızı", "Papatya & Paramparça", "Sakin konuşma tarzı", "İstanbul şarkıları"],
      bio: "'Papatya', 'İstanbul'da Sonbahar' ve 'Paramparça' gibi şarkılarıyla 90'lar ve 2000'ler Türk rock müziğinin en karakteristik isimlerinden biri.",
      wiki: { lang: "tr", title: "Teoman_(şarkıcı)" },
    },
    {
      id: "ceza",
      name: "Ceza",
      category: "muzik",
      profession: "Rap Sanatçısı (MC)",
      era: "1976 doğumlu (50 yaş)",
      origin: "Türkiye / İstanbul (Üsküdar)",
      traits: ["Türkçe rap öncüsü", "Çok hızlı akış (flow)", "Holocaust & Yerli Plaka", "MTV Avrupa ödülü"],
      bio: "Gerçek adı Bilgin Özçalkan olan, nefes kesen hızı ve 'Yerli Plaka' albümüyle Türkçe rap müziğini ana akıma taşıyan efsanevi MC.",
      wiki: { lang: "tr", title: "Ceza_(müzisyen)" },
    },
    {
      id: "mabel-matiz",
      name: "Mabel Matiz",
      category: "muzik",
      profession: "Şarkıcı & Söz Yazarı",
      era: "1985 doğumlu (41 yaş)",
      origin: "Türkiye / Mersin",
      traits: ["Özgün giyim tarzı", "Öyle Kolaysa & Antidepresan", "Diş hekimliği mezunu", "Anadolu-pop sentezi"],
      bio: "Diş hekimliği eğitiminden müziğe yönelen, geleneksel tınıları modern pop ile harmanlayan kendine has üslubuyla sevilen sanatçı.",
      wiki: { lang: "tr", title: "Mabel_Matiz" },
    },

    // ==================== SİNEMA & SAHNE (15) ====================
    {
      id: "kemal-sunal",
      name: "Kemal Sunal",
      category: "sinema",
      profession: "Sinema & Tiyatro Oyuncusu",
      era: "1944–2000 (55 yaş)",
      origin: "Türkiye / İstanbul (Malatya kökenli)",
      traits: ["İnek Şaban", "Hababam Sınıfı", "Efsane gülüş", "82 film"],
      bio: "Hababam Sınıfı'nın İnek Şaban'ı, Tosun Paşa ve Kibar Feyzo gibi onlarca Yeşilçam klasiğiyle milyonları güldüren büyük komedi ustası.",
      wiki: { lang: "tr", title: "Kemal_Sunal" },
    },
    {
      id: "sener-sen",
      name: "Şener Şen",
      category: "sinema",
      profession: "Sinema & Tiyatro Oyuncusu",
      era: "1941 doğumlu (85 yaş)",
      origin: "Türkiye / Adana",
      traits: ["Badi Ekrem", "Eşkıya & Züğürt Ağa", "Muhsin Bey", "Usta karakter oyuncusu"],
      bio: "Komedi rollerinden 'Eşkıya' ve 'Muhsin Bey' gibi başyapıt dramalara uzanan kariyeriyle Türk sinemasının yaşayan en büyük ustalarından.",
      wiki: { lang: "tr", title: "Şener_Şen" },
    },
    {
      id: "haluk-bilginer",
      name: "Haluk Bilginer",
      category: "sinema",
      profession: "Tiyatro & Sinema Oyuncusu",
      era: "1954 doğumlu (72 yaş)",
      origin: "Türkiye / İzmir",
      traits: ["Uluslararası Emmy Ödülü", "Şahsiyet (Agâh Beyoğlu)", "Kış Uykusu", "Tok ses tonu"],
      bio: "'Şahsiyet' dizisindeki Agâh Beyoğlu rolüyle Uluslararası Emmy Ödülü kazanan, hem Türkiye'de hem yurt dışında büyük saygı gören usta aktör.",
      wiki: { lang: "tr", title: "Haluk_Bilginer" },
    },
    {
      id: "cem-yilmaz",
      name: "Cem Yılmaz",
      category: "sinema",
      profession: "Komedyen, Senarist & Yönetmen",
      era: "1973 doğumlu (53 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Stand-up efsanesi", "G.O.R.A. & A.R.O.G.", "Karikatürist kökenli", "CMYLMZ"],
      bio: "Leman dergisinde karikatürist olarak başlayıp kapalı gişe stand-up gösterileri ve 'G.O.R.A.' gibi gişe rekortmeni filmlerle tanınan komedyen.",
      wiki: { lang: "tr", title: "Cem_Yılmaz" },
    },
    {
      id: "turkan-soray",
      name: "Türkan Şoray",
      category: "sinema",
      profession: "Sinema Oyuncusu & Yönetmen",
      era: "1945 doğumlu (81 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Yeşilçam'ın Sultanı", "Selvi Boylum Al Yazmalım", "200'den fazla film", "İri gözler"],
      bio: "'Sultan' lakabıyla anılan, 200'ü aşkın filmiyle dünyanın en çok filmde başrol oynayan kadın oyuncularından biri ve Yeşilçam ikonu.",
      wiki: { lang: "tr", title: "Türkan_Şoray" },
    },
    {
      id: "adile-nasit",
      name: "Adile Naşit",
      category: "sinema",
      profession: "Sinema & Tiyatro Oyuncusu",
      era: "1930–1987 (57 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Hafize Ana", "Uykudan Önce (Masalcı Teyze)", "Sıcak kahkaha", "Kuzucuklarım"],
      bio: "Hababam Sınıfı'nın Hafize Ana'sı ve televizyonda 'Kuzucuklarım' diyerek masallar anlatan, Türkiye'nin en sevilen anne figürü.",
      wiki: { lang: "tr", title: "Adile_Naşit" },
    },
    {
      id: "munir-ozkul",
      name: "Münir Özkul",
      category: "sinema",
      profession: "Tiyatro & Sinema Oyuncusu",
      era: "1925–2018 (92 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Mahmut Hoca", "Yaşar Usta", "Bizim Aile", "Geleneksel kavuk sahibi"],
      bio: "Hababam Sınıfı'nın babacan müdür yardımcısı Mahmut Hoca'sı ve 'Bak beyim!' tiradıyla hafızalara kazınan Yaşar Usta'nın unutulmaz oyuncusu.",
      wiki: { lang: "tr", title: "Münir_Özkul" },
    },
    {
      id: "kivanc-tatlitug",
      name: "Kıvanç Tatlıtuğ",
      category: "sinema",
      profession: "Oyuncu & Eski Model",
      era: "1983 doğumlu (43 yaş)",
      origin: "Türkiye / Adana",
      traits: ["Best Model of the World", "Aşk-ı Memnu (Behlül)", "Kuzey Güney", "Sarışın jön"],
      bio: "2002 Best Model of the World birinciliğinin ardından 'Aşk-ı Memnu' ve 'Kuzey Güney' gibi dizilerle yurt dışında da ün kazanan aktör.",
      wiki: { lang: "tr", title: "Kıvanç_Tatlıtuğ" },
    },
    {
      id: "nuri-bilge-ceylan",
      name: "Nuri Bilge Ceylan",
      category: "sinema",
      profession: "Yönetmen, Senarist & Fotoğrafçı",
      era: "1959 doğumlu (67 yaş)",
      origin: "Türkiye / İstanbul-Çanakkale",
      traits: ["Altın Palmiye (Cannes)", "Kış Uykusu & Ahlat Ağacı", "Uzun planlar", "Sanat sineması"],
      bio: "'Kış Uykusu' filmiyle Cannes Film Festivali'nde Altın Palmiye kazanan, dünya sinemasının en prestijli Türk yönetmeni.",
      wiki: { lang: "tr", title: "Nuri_Bilge_Ceylan" },
    },
    {
      id: "cuneyt-arkin",
      name: "Cüneyt Arkın",
      category: "sinema",
      profession: "Sinema Oyuncusu & Doktor",
      era: "1937–2022 (84 yaş)",
      origin: "Türkiye / Eskişehir",
      traits: ["Malkoçoğlu & Battal Gazi", "Aksiyon kahramanı", "Tıp fakültesi mezunu", "Dünyayı Kurtaran Adam"],
      bio: "Asıl adı Fahrettin Cüreklibatır olan, tıp doktorluğundan Yeşilçam'ın en büyük aksiyon ve tarihi kahraman filmleri yıldızlığına uzanan efsane.",
      wiki: { lang: "tr", title: "Cüneyt_Arkın" },
    },
    {
      id: "acun-ilicali",
      name: "Acun Ilıcalı",
      category: "sinema",
      profession: "Televizyoncu, Yapımcı & İş İnsanı",
      era: "1969 doğumlu (57 yaş)",
      origin: "Türkiye / Edirne-Erzurum",
      traits: ["Survivor & MasterChef", "TV8 & Exxen", "Hull City sahibi", "Siyah tişört"],
      bio: "Spor muhabirliğinden medya patronluğuna yükselen; Survivor, O Ses Türkiye ve MasterChef gibi yarışmalarla ekranlara damga vuran yapımcı.",
      wiki: { lang: "tr", title: "Acun_Ilıcalı" },
    },
    {
      id: "ata-demirer",
      name: "Ata Demirer",
      category: "sinema",
      profession: "Komedyen, Oyuncu & Müzisyen",
      era: "1972 doğumlu (54 yaş)",
      origin: "Türkiye / Bursa",
      traits: ["Eyvah Eyvah", "Tek Kişilik Dev Kadro", "Bozcaada & Ege şivesi", "Taklit yeteneği"],
      bio: "'Eyvah Eyvah' serisi ve müzikli tek kişilik sahne gösterileriyle tanınan, taklit ve doğaçlama ustası komedyen.",
      wiki: { lang: "tr", title: "Ata_Demirer" },
    },
    {
      id: "demet-evgar",
      name: "Demet Evgar",
      category: "sinema",
      profession: "Tiyatro, Dizi & Sinema Oyuncusu",
      era: "1980 doğumlu (46 yaş)",
      origin: "Türkiye / Manisa",
      traits: ["1 Erkek 1 Kadın", "Bahar dizisi", "Güçlü komedi & dram", "Tiyatro kökenli"],
      bio: "'1 Erkek 1 Kadın' ile hafızalara kazınan, 'Alev Alev' ve 'Bahar' gibi yapımlarla hem komedide hem dramda parlayan başarılı oyuncu.",
      wiki: { lang: "tr", title: "Demet_Evgar" },
    },
    {
      id: "tarik-akan",
      name: "Tarık Akan",
      category: "sinema",
      profession: "Sinema Oyuncusu",
      era: "1949–2016 (66 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Damat Ferit", "Hababam Sınıfı & Yol", "Uzun boylu jön", "Altın Portakal rekortmeni"],
      bio: "Romantik Yeşilçam filmlerinin yakışıklı jönü olarak başlayıp 'Yol' ve 'Sürü' gibi toplumsal filmlerle ödüller toplayan büyük aktör.",
      wiki: { lang: "tr", title: "Tarık_Akan" },
    },
    {
      id: "sahan-gokbakar",
      name: "Şahan Gökbakar",
      category: "sinema",
      profession: "Komedyen & Senarist",
      era: "1980 doğumlu (46 yaş)",
      origin: "Türkiye / İzmir",
      traits: ["Recep İvedik serisi", "Gişe rekorları", "Dikkat Şahan Çıkabilir", "Böhöhöyt"],
      bio: "Televizyon skeçleriyle tanınıp 'Recep İvedik' film serisiyle Türk sinemasının en yüksek gişe rekorlarını kıran komedyen.",
      wiki: { lang: "tr", title: "Şahan_Gökbakar" },
    },

    // ==================== SPOR (14) ====================
    {
      id: "lionel-messi",
      name: "Lionel Messi",
      category: "spor",
      profession: "Futbolcu",
      era: "1987 doğumlu (39 yaş)",
      origin: "Arjantin / Rosario",
      traits: ["8 Ballon d'Or", "2022 Dünya Kupası", "Sol ayak & 10 numara", "Barcelona efsanesi"],
      bio: "Tarihin en çok Ballon d'Or kazanan futbolcusu, Arjantin ile 2022 Dünya Kupası şampiyonu ve olağanüstü top sürme yeteneğiyle bilinen 10 numara.",
      wiki: { lang: "tr", title: "Lionel_Messi" },
    },
    {
      id: "cristiano-ronaldo",
      name: "Cristiano Ronaldo",
      category: "spor",
      profession: "Futbolcu",
      era: "1985 doğumlu (41 yaş)",
      origin: "Portekiz / Madeira",
      traits: ["CR7 & Siuuu!", "5 Ballon d'Or", "900+ gol", "İnanılmaz fizik & sıçrama"],
      bio: "Futbol tarihinin en golcü oyuncularından, Real Madrid ile Şampiyonlar Ligi rekorları kıran ve 'Siuuu!' sevinciyle dünyaca tanınan Portekizli yıldız.",
      wiki: { lang: "tr", title: "Cristiano_Ronaldo" },
    },
    {
      id: "naim-suleymanoglu",
      name: "Naim Süleymanoğlu",
      category: "spor",
      profession: "Halterci",
      era: "1967–2017 (50 yaş)",
      origin: "Türkiye / Bulgaristan doğumlu",
      traits: ["Cep Herkülü", "3 Olimpiyat Altını", "46 Dünya Rekoru", "Kendi ağırlığının 3 katı"],
      bio: "1.47 m boyuyla kendi ağırlığının üç katından fazlasını kaldırarak 3 Olimpiyat altını ve 46 dünya rekoru kıran efsane 'Cep Herkülü'.",
      wiki: { lang: "tr", title: "Naim_Süleymanoğlu" },
    },
    {
      id: "arda-guler",
      name: "Arda Güler",
      category: "spor",
      profession: "Futbolcu",
      era: "2005 doğumlu (21 yaş)",
      origin: "Türkiye / Ankara",
      traits: ["Real Madrid & Milli Takım", "Sol ayak şutları", "Fenerbahçe çıkışlı", "EURO 2024 golü"],
      bio: "Fenerbahçe'den Real Madrid'e transfer olan, EURO 2024'te Gürcistan'a attığı muhteşem golle dünyayı kendine hayran bırakan genç Türk yıldız.",
      wiki: { lang: "tr", title: "Arda_Güler" },
    },
    {
      id: "fatih-terim",
      name: "Fatih Terim",
      category: "spor",
      profession: "Teknik Direktör & Eski Futbolcu",
      era: "1953 doğumlu (73 yaş)",
      origin: "Türkiye / Adana",
      traits: ["İmparator", "2000 UEFA Kupası", "Galatasaray & Milli Takım", "EURO 2008 yarı finali"],
      bio: "Galatasaray'a 2000 UEFA Kupası'nı kazandıran ve A Milli Takım'ı EURO 2008 yarı finaline taşıyan, Türk futbolunun en ikonik teknik direktörü.",
      wiki: { lang: "tr", title: "Fatih_Terim" },
    },
    {
      id: "michael-jordan",
      name: "Michael Jordan",
      category: "spor",
      profession: "Eski Basketbolcu (NBA)",
      era: "1963 doğumlu (63 yaş)",
      origin: "ABD / New York",
      traits: ["23 Numara", "Chicago Bulls & 6 Yüzük", "Air Jordan", "Basketbolun GOAT'u"],
      bio: "Chicago Bulls ile 6 NBA şampiyonluğu ve 6 Final MVP'si kazanan, Air Jordan markasıyla spor kültürünü değiştiren tüm zamanların en büyük basketbolcusu.",
      wiki: { lang: "tr", title: "Michael_Jordan" },
    },
    {
      id: "mete-gazoz",
      name: "Mete Gazoz",
      category: "spor",
      profession: "Okçu",
      era: "1999 doğumlu (27 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Tokyo 2020 Olimpiyat Altını", "Dünya & Avrupa Şampiyonu", "Gözlüklü sporcu", "Türk okçuluğunun gururu"],
      bio: "Tokyo 2020'de Türkiye'ye okçuluk tarihindeki ilk Olimpiyat altın madalyasını kazandıran ve ardından Dünya Şampiyonu olan milli sporcu.",
      wiki: { lang: "tr", title: "Mete_Gazoz" },
    },
    {
      id: "eda-erdem",
      name: "Eda Erdem",
      category: "spor",
      profession: "Voleybolcu (Orta Oyuncu)",
      era: "1987 doğumlu (39 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Filenin Sultanları Kaptanı", "14 Numara", "Fenerbahçe efsanesi", "Heykeli dikilen sporcu"],
      bio: "A Milli Kadın Voleybol Takımı'nın ve Fenerbahçe'nin efsane kaptanı; Avrupa Şampiyonluğu kazanmış ve stadın önüne heykeli dikilmiş lider sporcu.",
      wiki: { lang: "tr", title: "Eda_Erdem_Dündar" },
    },
    {
      id: "usain-bolt",
      name: "Usain Bolt",
      category: "spor",
      profession: "Eski Kısa Mesafe Koşucusu",
      era: "1986 doğumlu (40 yaş)",
      origin: "Jamaika",
      traits: ["Dünyanın en hızlı insanı", "9.58 saniye (100m)", "8 Olimpiyat Altını", "Şimşek pozu"],
      bio: "100 metreyi 9.58 saniyede koşarak kırılamayan dünya rekorunun sahibi olan, şimşek sevinciyle tanınan Jamaikalı atletizm efsanesi.",
      wiki: { lang: "tr", title: "Usain_Bolt" },
    },
    {
      id: "kobe-bryant",
      name: "Kobe Bryant",
      category: "spor",
      profession: "Basketbolcu (NBA)",
      era: "1978–2020 (41 yaş)",
      origin: "ABD / Philadelphia",
      traits: ["Black Mamba", "LA Lakers (8 & 24)", "5 NBA Şampiyonluğu", "Bir maçta 81 sayı"],
      bio: "20 yıllık kariyerinin tamamını Los Angeles Lakers'ta geçiren, 'Mamba Mentalitesi' ve çalışma disipliniyle efsaneleşen basketbol ikonu.",
      wiki: { lang: "tr", title: "Kobe_Bryant" },
    },
    {
      id: "yusuf-dikec",
      name: "Yusuf Dikeç",
      category: "spor",
      profession: "Atıcılık Sporcusu",
      era: "1973 doğumlu (53 yaş)",
      origin: "Türkiye / Kahramanmaraş",
      traits: ["Paris 2024 Gümüş Madalya", "Eli cebinde atış", "Ekipmansız cool duruş", "Dünya çapında viral"],
      bio: "Paris 2024 Olimpiyatları'nda özel lens ve kulaklık takmadan, tek eli cebinde yaptığı sakin atışla gümüş madalya kazanıp tüm dünyada fenomen olan milli atıcı.",
      wiki: { lang: "tr", title: "Yusuf_Dikeç" },
    },
    {
      id: "alex-de-souza",
      name: "Alex de Souza",
      category: "spor",
      profession: "Eski Futbolcu & Teknik Direktör",
      era: "1977 doğumlu (49 yaş)",
      origin: "Brezilya / Curitiba",
      traits: ["Fenerbahçe 10 numarası", "Kadıköy'de heykeli var", "Gol & asist kralı", "Sol ayak frikik"],
      bio: "Fenerbahçe'de 8 sezon forma giyip 170'ten fazla gol atan, oyun zekâsı ve centilmenliğiyle taraftarların heykelini diktiği Brezilyalı efsane.",
      wiki: { lang: "tr", title: "Alex_de_Souza" },
    },
    {
      id: "lebron-james",
      name: "LeBron James",
      category: "spor",
      profession: "Basketbolcu (NBA)",
      era: "1984 doğumlu (42 yaş)",
      origin: "ABD / Ohio",
      traits: ["King James", "NBA Tüm Zamanlar Sayı Kralı", "4 NBA Şampiyonluğu", "23 Numara"],
      bio: "'Kral' lakaplı, NBA tarihinde 40.000 sayıyı aşan ilk oyuncu olan ve 20 yılı aşkın süredir zirvede kalan efsanevi basketbolcu.",
      wiki: { lang: "tr", title: "LeBron_James" },
    },
    {
      id: "alperen-sengun",
      name: "Alperen Şengün",
      category: "spor",
      profession: "Basketbolcu (NBA)",
      era: "2002 doğumlu (24 yaş)",
      origin: "Türkiye / Giresun",
      traits: ["Houston Rockets", "NBA All-Star", "Pota altı pas zekâsı", "Genç Türk pivot"],
      bio: "Türkiye liginde MVP olduktan sonra NBA'de Houston Rockets'ın lider pivotu hâline gelen ve All-Star seçilen genç Türk basketbol yıldızı.",
      wiki: { lang: "tr", title: "Alperen_Şengün" },
    },

    // ==================== BİLİM & TARİH (15) ====================
    {
      id: "mustafa-kemal-ataturk",
      name: "Mustafa Kemal Atatürk",
      category: "bilim",
      profession: "Devlet Adamı, Mareşal & Cumhuriyetin Kurucusu",
      era: "1881–1938 (57 yaş)",
      origin: "Selanik / Türkiye",
      traits: ["Türkiye Cumhuriyeti'nin kurucusu", "Çanakkale & Kurtuluş Savaşı", "Nutuk", "19 Mayıs & 29 Ekim"],
      bio: "Kurtuluş Savaşı'nın Başkomutanı, Türkiye Cumhuriyeti'nin kurucusu ve ilk Cumhurbaşkanı; modernleşme devrimlerinin ve 'Nutuk' eserinin mimarı.",
      wiki: { lang: "tr", title: "Mustafa_Kemal_Atatürk" },
    },
    {
      id: "albert-einstein",
      name: "Albert Einstein",
      category: "bilim",
      profession: "Teorik Fizikçi",
      era: "1879–1955 (76 yaş)",
      origin: "Almanya / ABD",
      traits: ["E = mc²", "Görelilik Teorisi", "Dağınık beyaz saç", "Nobel Fizik Ödülü"],
      bio: "Görelilik kuramı ve E=mc² denklemiyle modern fiziği temelden değiştiren, dağınık saçları ve dil çıkaran fotoğrafıyla da tanınan dahi bilim insanı.",
      wiki: { lang: "tr", title: "Albert_Einstein" },
    },
    {
      id: "nikola-tesla",
      name: "Nikola Tesla",
      category: "bilim",
      profession: "Mucit & Elektrik Mühendisi",
      era: "1856–1943 (86 yaş)",
      origin: "Sırp kökenli / ABD",
      traits: ["Alternatif Akım (AC)", "Tesla Bobini", "Edison ile rekabet", "Kablosuz enerji hayali"],
      bio: "Bugün evlerimize ulaşan alternatif akım (AC) elektrik sistemini geliştiren, yüzlerce patenti bulunan vizyoner elektrik mühendisi ve mucit.",
      wiki: { lang: "tr", title: "Nikola_Tesla" },
    },
    {
      id: "aziz-sancar",
      name: "Aziz Sancar",
      category: "bilim",
      profession: "Biyokimyager & Moleküler Biyolog",
      era: "1946 doğumlu (80 yaş)",
      origin: "Türkiye / Mardin (Savur)",
      traits: ["2015 Nobel Kimya Ödülü", "DNA onarımı keşfi", "Mardin doğumlu", "Ödülünü Anıtkabir'e bağışladı"],
      bio: "Hücrelerin hasarlı DNA'yı nasıl onardığını haritalandırarak 2015 Nobel Kimya Ödülü'nü kazanan ve madalyasını Anıtkabir'e armağan eden Türk bilim insanı.",
      wiki: { lang: "tr", title: "Aziz_Sancar" },
    },
    {
      id: "leonardo-da-vinci",
      name: "Leonardo da Vinci",
      category: "bilim",
      profession: "Ressam, Mucit & Rönesans Dahisi",
      era: "1452–1519 (67 yaş)",
      origin: "İtalya / Floransa",
      traits: ["Mona Lisa", "Son Akşam Yemeği", "Uçan makine çizimleri", "Ters el yazısı"],
      bio: "Mona Lisa'yı çizen, aynı zamanda helikopterden insan anatomisine kadar yüzyıllar ötesini tasarlayan Rönesans döneminin çok yönlü dehası.",
      wiki: { lang: "tr", title: "Leonardo_da_Vinci" },
    },
    {
      id: "marie-curie",
      name: "Marie Curie",
      category: "bilim",
      profession: "Fizikçi & Kimyager",
      era: "1867–1934 (66 yaş)",
      origin: "Polonya / Fransa",
      traits: ["2 Farklı Alanda Nobel", "Radyoaktivite öncüsü", "Polonyum & Radyum", "İlk kadın Nobel sahibi"],
      bio: "Hem Fizik hem Kimya alanında Nobel Ödülü kazanan tarihteki tek kişi; radyoaktivite çalışmalarıyla tıp ve bilimde çığır açan bilim kadını.",
      wiki: { lang: "tr", title: "Marie_Curie" },
    },
    {
      id: "mimar-sinan",
      name: "Mimar Sinan",
      category: "bilim",
      profession: "Osmanlı Başmimarı & Mühendis",
      era: "1489–1588 (98 yaş)",
      origin: "Kayseri (Ağırnas) / Osmanlı",
      traits: ["Selimiye & Süleymaniye", "350+ eser", "Akustik & deprem mühendisliği", "Ustalık eserim"],
      bio: "Kanuni döneminin başmimarı; Süleymaniye'yi kalfalık, Edirne Selimiye Camii'ni ise ustalık eseri olarak tanımlayan dünya mimarlık dehası.",
      wiki: { lang: "tr", title: "Mimar_Sinan" },
    },
    {
      id: "fatih-sultan-mehmed",
      name: "Fatih Sultan Mehmed",
      category: "bilim",
      profession: "Osmanlı Padişahı (II. Mehmed)",
      era: "1432–1481 (49 yaş)",
      origin: "Edirne / Osmanlı",
      traits: ["1453 İstanbul'un Fethi", "21 yaşında fatih", "Gemileri karadan yürüttü", "Çok dilli bilgin"],
      bio: "Henüz 21 yaşındayken 1453'te İstanbul'u fethederek Orta Çağ'ı kapatıp Yeni Çağ'ı açan, bilim ve sanata büyük önem veren Osmanlı padişahı.",
      wiki: { lang: "tr", title: "II._Mehmed" },
    },
    {
      id: "sabiha-gokcen",
      name: "Sabiha Gökçen",
      category: "bilim",
      profession: "Pilot",
      era: "1913–2001 (88 yaş)",
      origin: "Türkiye / Bursa",
      traits: ["Dünyanın ilk kadın savaş pilotu", "Atatürk'ün manevi kızı", "İstanbul havalimanı adı", "8000+ saat uçuş"],
      bio: "Atatürk'ün manevi kızı, dünyanın ilk kadın savaş pilotu ve İstanbul'un ikinci büyük havalimanına adı verilen Türk havacılık öncüsü.",
      wiki: { lang: "tr", title: "Sabiha_Gökçen" },
    },
    {
      id: "isaac-newton",
      name: "Isaac Newton",
      category: "bilim",
      profession: "Fizikçi & Matematikçi",
      era: "1643–1727 (84 yaş)",
      origin: "İngiltere",
      traits: ["Yerçekimi & Elma hikâyesi", "Hareket Yasaları", "Işık prizması", "Kalkülüs"],
      bio: "Düşen elma hikâyesiyle hafızalara kazınan, evrensel kütleçekim ve üç hareket yasasıyla klasik fiziğin temellerini atan İngiliz bilim insanı.",
      wiki: { lang: "tr", title: "Isaac_Newton" },
    },
    {
      id: "ilber-ortayli",
      name: "İlber Ortaylı",
      category: "bilim",
      profession: "Tarihçi, Akademisyen & Yazar",
      era: "1947 doğumlu (79 yaş)",
      origin: "Avusturya doğumlu / Türk",
      traits: ["Cahil! repliği", "Topkapı Sarayı eski müdürü", "Birçok dil bilir", "Osmanlı tarihçisi"],
      bio: "Engin tarih bilgisi, çok dilliliği, esprili sert çıkışları ve 'Bir Ömür Nasıl Yaşanır?' gibi çok satan kitaplarıyla sevilen Türk tarih profesörü.",
      wiki: { lang: "tr", title: "İlber_Ortaylı" },
    },
    {
      id: "celal-sengor",
      name: "Celâl Şengör",
      category: "bilim",
      profession: "Jeolog & Akademisyen",
      era: "1955 doğumlu (71 yaş)",
      origin: "Türkiye / İstanbul",
      traits: ["Deprem & yerbilim uzmanı", "Devasa kütüphane", "İTÜ profesörü", "Teke Tek programları"],
      bio: "Uluslararası akademilere seçilmiş Türk jeoloji profesörü; İstanbul depremi uyarıları, dev özel kütüphanesi ve canlı anlatımıyla tanınır.",
      wiki: { lang: "tr", title: "Celâl_Şengör" },
    },
    {
      id: "mevlana",
      name: "Mevlânâ Celâleddîn-i Rûmî",
      category: "bilim",
      profession: "Mutasavvıf, Şair & Düşünür",
      era: "1207–1273 (66 yaş)",
      origin: "Belh / Konya",
      traits: ["Mesnevi", "Konya & Semazenler", "Ne olursan ol yine gel", "Hoşgörü felsefesi"],
      bio: "'Mesnevi' eseri ve sevgi-hoşgörü felsefesiyle tüm dünyada tanınan, türbesi Konya'da bulunan büyük mutasavvıf ve şair.",
      wiki: { lang: "tr", title: "Mevlânâ_Celâleddîn-i_Rûmî" },
    },
    {
      id: "stephen-hawking",
      name: "Stephen Hawking",
      category: "bilim",
      profession: "Kozmolog & Teorik Fizikçi",
      era: "1942–2018 (76 yaş)",
      origin: "İngiltere",
      traits: ["Kara delikler (Hawking ışıması)", "Zamanın Kısa Tarihi", "Tekerlekli sandalye & ses sentezleyici", "ALS hastalığı"],
      bio: "ALS hastalığına rağmen bilgisayar destekli sesiyle kara delikler ve evrenin kökeni üzerine çığır açan teoriler üreten ünlü kozmolog.",
      wiki: { lang: "tr", title: "Stephen_Hawking" },
    },
    {
      id: "ibn-i-sina",
      name: "İbn-i Sina",
      category: "bilim",
      profession: "Hekim, Filozof & Bilgin",
      era: "980–1037 (57 yaş)",
      origin: "Buhara / Orta Asya",
      traits: ["Avicenna", "El-Kanun fi't-Tıb", "Tıbbın Hükümdarı", "Avrupa'da 600 yıl okutuldu"],
      bio: "Batı'da 'Avicenna' adıyla bilinen, yazdığı tıp ansiklopedisi Avrupa üniversitelerinde yüzyıllarca temel ders kitabı olarak okutulan büyük bilgin.",
      wiki: { lang: "tr", title: "İbn-i_Sina" },
    },

    // ==================== DÜNYA YILDIZLARI (12) ====================
    {
      id: "elon-musk",
      name: "Elon Musk",
      category: "dunya",
      profession: "Teknoloji Girişimcisi",
      era: "1971 doğumlu (55 yaş)",
      origin: "Güney Afrika / ABD",
      traits: ["Tesla & SpaceX", "X (Twitter) sahibi", "Mars kolonisi hedefi", "Dünyanın en zenginlerinden"],
      bio: "Elektrikli otomobil üreticisi Tesla, uzay şirketi SpaceX ve X platformunun arkasındaki tartışmalı ve vizyoner teknoloji girişimcisi.",
      wiki: { lang: "tr", title: "Elon_Musk" },
    },
    {
      id: "michael-jackson",
      name: "Michael Jackson",
      category: "dunya",
      profession: "Pop Müzik Sanatçısı & Dansçı",
      era: "1958–2009 (50 yaş)",
      origin: "ABD / Indiana",
      traits: ["Popun Kralı", "Moonwalk dansı", "Thriller & Billie Jean", "Tek beyaz eldiven"],
      bio: "'Popun Kralı' unvanıyla müzik tarihinin en çok satan albümü 'Thriller'a imza atan ve Moonwalk dansıyla dünyayı büyüleyen efsane sanatçı.",
      wiki: { lang: "tr", title: "Michael_Jackson" },
    },
    {
      id: "taylor-swift",
      name: "Taylor Swift",
      category: "dunya",
      profession: "Şarkıcı & Söz Yazarı",
      era: "1989 doğumlu (37 yaş)",
      origin: "ABD / Pennsylvania",
      traits: ["The Eras Tour", "Swifties hayran kitlesi", "14 Grammy Ödülü", "Country'den popa"],
      bio: "Kendi hayatını anlattığı şarkı sözleri, rekor kıran The Eras Tour konserleri ve 14 Grammy ödülüyle çağımızın en büyük pop yıldızlarından.",
      wiki: { lang: "tr", title: "Taylor_Swift" },
    },
    {
      id: "leonardo-dicaprio",
      name: "Leonardo DiCaprio",
      category: "dunya",
      profession: "Hollywood Oyuncusu",
      era: "1974 doğumlu (52 yaş)",
      origin: "ABD / Los Angeles",
      traits: ["Titanic & Inception", "The Revenant (Oscar)", "Para Avcısı", "Çevre aktivisti"],
      bio: "'Titanic', 'Inception' ve 'The Wolf of Wall Street' gibi başyapıtlarda oynayan ve 'Diriliş' filmiyle Oscar kazanan ünlü Hollywood yıldızı.",
      wiki: { lang: "tr", title: "Leonardo_DiCaprio" },
    },
    {
      id: "frida-kahlo",
      name: "Frida Kahlo",
      category: "dunya",
      profession: "Ressam",
      era: "1907–1954 (47 yaş)",
      origin: "Meksika",
      traits: ["Bitişik kaşlar & çiçekli taç", "Otoportreler", "Renkli Meksika kültürü", "Zorlu yaşam hikâyesi"],
      bio: "Genç yaşta geçirdiği ağır kazanın ardından yatakta resim yapmaya başlayan, otoportreleri ve ikonik tarzıyla 20. yüzyılın en ünlü kadın ressamı.",
      wiki: { lang: "tr", title: "Frida_Kahlo" },
    },
    {
      id: "wolfgang-amadeus-mozart",
      name: "Wolfgang Amadeus Mozart",
      category: "dunya",
      profession: "Klasik Müzik Bestecisi",
      era: "1756–1791 (35 yaş)",
      origin: "Avusturya / Salzburg",
      traits: ["Harika çocuk (5 yaşında beste)", "Türk Marşı", "600+ klasik eser", "Genç yaşta vefat"],
      bio: "Henüz 5 yaşındayken beste yapmaya başlayan, 'Türk Marşı' ve 'Sihirli Flüt' dâhil 600'den fazla ölümsüz eser bırakan klasik müzik dehası.",
      wiki: { lang: "tr", title: "Wolfgang_Amadeus_Mozart" },
    },
    {
      id: "johnny-depp",
      name: "Johnny Depp",
      category: "dunya",
      profession: "Sinema Oyuncusu",
      era: "1963 doğumlu (63 yaş)",
      origin: "ABD / Kentucky",
      traits: ["Kaptan Jack Sparrow", "Karayip Korsanları", "Makas Eller", "Eksantrik karakterler"],
      bio: "'Karayip Korsanları'ndaki Kaptan Jack Sparrow ve Tim Burton filmlerindeki sıra dışı karakterleriyle dünya çapında tanınan aktör.",
      wiki: { lang: "tr", title: "Johnny_Depp" },
    },
    {
      id: "rihanna",
      name: "Rihanna",
      category: "dunya",
      profession: "Şarkıcı & İş Kadını",
      era: "1988 doğumlu (38 yaş)",
      origin: "Barbados",
      traits: ["Umbrella & Diamonds", "Fenty Beauty kurucusu", "Super Bowl şovu", "9 Grammy"],
      bio: "'Umbrella' ve 'Diamonds' hitleriyle müzik listelerini fetheden, Fenty Beauty kozmetik markasıyla iş dünyasında da zirveye çıkan Barbadoslu yıldız.",
      wiki: { lang: "tr", title: "Rihanna" },
    },
    {
      id: "steve-jobs",
      name: "Steve Jobs",
      category: "dunya",
      profession: "Teknoloji Vizyoneri (Apple Kurucusu)",
      era: "1955–2011 (56 yaş)",
      origin: "ABD / Kaliforniya",
      traits: ["Apple & iPhone", "Siyah boğazlı kazak", "Pixar & Mac", "Minimalist tasarım"],
      bio: "Bir garajda kurduğu Apple ile Mac, iPod ve iPhone'u dünyaya sunarak kişisel teknoloji ve akıllı telefon çağını başlatan efsanevi kurucu.",
      wiki: { lang: "tr", title: "Steve_Jobs" },
    },
    {
      id: "vincent-van-gogh",
      name: "Vincent van Gogh",
      category: "dunya",
      profession: "Ressam",
      era: "1853–1890 (37 yaş)",
      origin: "Hollanda",
      traits: ["Yıldızlı Gece", "Ayçiçekleri", "Kulağını kesmesi", "Kızıl sakal"],
      bio: "Yaşarken neredeyse hiç tablo satamamış olmasına rağmen 'Yıldızlı Gece' ve 'Ayçiçekleri' ile bugün dünyanın en değerli ressamlarından biri.",
      wiki: { lang: "tr", title: "Vincent_van_Gogh" },
    },
    {
      id: "mrbeast",
      name: "MrBeast",
      category: "dunya",
      profession: "YouTuber & İçerik Üreticisi",
      era: "1998 doğumlu (28 yaş)",
      origin: "ABD / Kansas",
      traits: ["En çok aboneli YouTuber", "Dev para ödüllü yarışmalar", "Feastables çikolata", "Hayır işleri"],
      bio: "Gerçek adı Jimmy Donaldson olan, devasa bütçeli yarışma videoları ve yardım projeleriyle YouTube'un en çok aboneye sahip içerik üreticisi.",
      wiki: { lang: "tr", title: "MrBeast" },
    },
    {
      id: "charlie-chaplin",
      name: "Charlie Chaplin",
      category: "dunya",
      profession: "Sessiz Sinema Oyuncusu & Yönetmen",
      era: "1889–1977 (88 yaş)",
      origin: "İngiltere",
      traits: ["Şarlo (The Tramp)", "Baston & melon şapka", "Küçük bıyık", "Sessiz sinema ustası"],
      bio: "Melon şapkası, bastonu, komik yürüyüşü ve küçük bıyığıyla 'Şarlo' karakterini yaratan, sessiz sinemanın tüm zamanlardaki en büyük ikonu.",
      wiki: { lang: "tr", title: "Charlie_Chaplin" },
    },
  ];

  // Bellek içi Wikipedia görsel önbelleği
  const imageCache = new Map();

  function getCategoryInfo(categoryId) {
    return CATEGORIES[categoryId] || CATEGORIES.all;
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

  /**
   * Kırılma veya çevrimdışı durumda anında görünen yüksek kaliteli SVG portre kartı üretir.
   */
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

  /**
   * Wikipedia REST Summary API üzerinden ücretsiz, gerçek portre fotoğrafı getirir;
   * erişilemezse anında estetik SVG portreye döner.
   */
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
    } catch (_) {
      // Ağ kapalıysa veya Wikipedia yanıt vermezse sessizce SVG yedeğine düşer
    }

    imageCache.set(person.id, fallback);
    return fallback;
  }

  return {
    CATEGORIES,
    PEOPLE,
    getCategoryInfo,
    getAllPeople,
    getPeopleByCategory,
    getPersonById,
    pickRandomPerson,
    buildFallbackSvgDataUrl,
    resolvePersonImage,
  };
});
