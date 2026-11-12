// =====================================================================================
//  Demo SAP B1 raporu (PBIP) ureticisi: model (TMDL) + rapor (PBIR)
//
//  Calistir (depo kokunden, Power BI Desktop KAPALIYKEN):
//    node Demo/tools/uret-rapor.js
//  Cikti: Demo/SAPB1Demo.pbip, Demo/SAPB1Demo.SemanticModel, Demo/SAPB1Demo.Report
//
//  Ilk iskelet icindir: Desktop'ta acilip kaydedildikten sonra yeniden calistirmak Desktop'ta
//  yapilan degisiklikleri ezer (lineageTag/logicalId addan turetilir, her calistirmada aynidir). Sonraki degisiklikler
//  ya bu betikte yapilip yeniden uretilir (henuz Desktop'ta ozellestirme yoksa) ya da yama ile.
//
//  Veri kaynagi: SAP B1 tablolari (OACT, OJDT, JDT1, OCRD, OADM). Ayni SQL iki platformda calisir:
//    Platform = "MSSQL" -> Sql.Database(Sunucu, <firma veritabani>)   (demo: LocalDB DEMO_FIRMA1)
//    Platform = "HANA"  -> Odbc.Query(HanaBaglanti), tablo adlarinin onune "SEMA". eklenir
//  SQL'de {S} yer tutucusu sema onekidir; tanimlayicilar cift tirnakli ("AcctCode").
// =====================================================================================

const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');

const demo = path.resolve(__dirname, '..');
const depo = path.resolve(demo, '..');
const AD = 'SAPB1Demo';
const sm = path.join(demo, `${AD}.SemanticModel`);
const rp = path.join(demo, `${AD}.Report`);
// lineageTag / logicalId: nesnenin adindan turetilen SABIT UUID (sha1). Rastgele uretilseydi her calistirmada
// tum TMDL dosyalari degisir, git farkinda gercek degisiklik gurultude kaybolurdu.
const G = anahtar => {
  const h = createHash('sha1').update(`${AD}|${anahtar}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const temaKaynak = path.join(depo, 'Aydinli/DinamikFinans.Report/StaticResources/SharedResources/BaseThemes/CY26SU02.json');

const yaz = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t.replace(/\r\n/g, '\n'), 'utf8'); };
// Desktop JSON dosyalarini sonda yeni satir OLMADAN kaydeder; ayni bicimde yazinca Desktop kaydettiginde git farki cikmaz.
const yazJson = (p, o) => yaz(p, JSON.stringify(o, null, 2));
const nl = '\n';
// TMDL'de cok satirli ifade: her satir 4 sekme girintili
const govde = metin => metin.trim().split('\n').map(s => '\t\t\t\t' + s).join(nl);

// Onceki ciktiyi temizle: yalniz uretilen tanim klasorleri. .pbi (cache.abf = yenilenmis veri, yerel ayarlar)
// ve diagramLayout.json korunur; boylece yeniden uretimden sonra veri icin tekrar yenileme gerekmez.
for (const k of [path.join(sm, 'definition'), path.join(rp, 'definition'), path.join(rp, 'StaticResources')]) fs.rmSync(k, { recursive: true, force: true });

// ============================================================ MODEL
const d = path.join(sm, 'definition');

// ---------------------------------------------------------------- parametreler ve SapSorgu
yaz(path.join(d, 'expressions.tmdl'), `/// Kaynak platform: "MSSQL" (SQL Server; demo LocalDB) ya da "HANA".
expression Platform = "MSSQL" meta [IsParameterQuery=true, List={"MSSQL", "HANA"}, DefaultValue="MSSQL", Type="Text", IsParameterQueryRequired=true]
	lineageTag: ${G('ifade:Platform')}

	annotation PBI_ResultType = Text

/// SQL Server sunucusu (Platform = MSSQL). Demo: LocalDB.
expression Sunucu = "(localdb)\\MSSQLLocalDB" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]
	lineageTag: ${G('ifade:Sunucu')}

	annotation PBI_ResultType = Text

/// HANA ODBC baglanti metni (Platform = HANA). Kullanici/sifre Desktop'ta sorulur.
expression HanaBaglanti = "DRIVER={B1CRHPROXY};SERVERNODE=localhost:30015;" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]
	lineageTag: ${G('ifade:HanaBaglanti')}

	annotation PBI_ResultType = Text

/// Rapora giren sirketler: MSSQL'de veritabani adi, HANA'da sema adi. Yeni sirket = listeye bir satir.
expression FirmaListesi =
		let
		    Kaynak = {"DEMO_FIRMA1"}
		in
		    Kaynak
	lineageTag: ${G('ifade:FirmaListesi')}

	annotation PBI_ResultType = List

/// Ayni SQL'i secili platformda calistirir. {S}: tablo adinin onune gelen sema (HANA: "FIRMA". / MSSQL: bos).
expression SapSorgu =
		(firma as text, sql as text) as table =>
		let
		    Sema = if Platform = "HANA" then """" & firma & """." else "",
		    Metin = Text.Replace(sql, "{S}", Sema),
		    Sonuc =
		        if Platform = "HANA"
		        then Odbc.Query(HanaBaglanti, Metin)
		        else Sql.Database(Sunucu, firma, [Query = Metin, CreateNavigationProperties = false])
		in
		    Sonuc
	lineageTag: ${G('ifade:SapSorgu')}

	annotation PBI_ResultType = Function
`);

// Firma basina ayni sorgu, alt alta, Firma sutunuyla
const birlesik = sql => `Sql = "${sql.replace(/"/g, '""')}",
    Parcalar = List.Transform(FirmaListesi, (f) => Table.AddColumn(SapSorgu(f, Sql), "Firma", each f, type text)),
    Birlesik = Table.Combine(Parcalar)`;

// ---------------------------------------------------------------- tablo yazicilari
const kolonTmdl = (tablo, ad, tip, o = {}) => [
  !o.dax ? `\tcolumn ${ad}`
    : o.dax.includes('\n') ? `\tcolumn ${ad} =\n${o.dax.trim().split('\n').map(s => '\t\t\t' + s).join(nl)}`
    : `\tcolumn ${ad} = ${o.dax}`,
  `\t\tdataType: ${tip}`,
  ...(o.fmt ? [`\t\tformatString: ${o.fmt}`] : []),
  ...(o.gizli ? ['\t\tisHidden'] : []),
  ...(o.anahtar ? ['\t\tisKey'] : []),
  `\t\tlineageTag: ${G(`kolon:${tablo}.${ad}`)}`,
  `\t\tsummarizeBy: none`,
  ...(o.dax ? [] : [`\t\tsourceColumn: ${o.kaynak || ad.replace(/^'|'$/g, '')}`]),
  ...(o.sira ? [`\t\tsortByColumn: ${o.sira}`] : []),
  ...(o.tarih ? ['', '\t\tannotation UnderlyingDateTimeDataType = Date'] : []),
  '', '\t\tannotation SummarizationSetBy = User', ''].join(nl);

const olcuTmdl = (tablo, ad, ifade, fmt, aciklama) => [
  ...(aciklama ? aciklama.split('\n').map(s => `\t/// ${s}`) : []),
  ifade.includes('\n') ? `\tmeasure ${ad} =\n${ifade.trim().split('\n').map(s => '\t\t\t' + s).join(nl)}` : `\tmeasure ${ad} = ${ifade}`,
  ...(fmt ? [`\t\tformatString: ${fmt}`] : []),
  `\t\tlineageTag: ${G(`olcu:${tablo}.${ad}`)}`, ''].join(nl);

const tabloTmdl = ({ ad, aciklama, olculer = [], kolonlar = [], m, dax, ek = [] }) => [
  ...(aciklama ? aciklama.split('\n').map(s => `/// ${s}`) : []),
  `table ${ad}`, `\tlineageTag: ${G(`tablo:${ad}`)}`, ...ek, '',
  ...olculer.map(o => olcuTmdl(ad, ...o)),
  ...kolonlar.map(k => kolonTmdl(ad, ...k)),
  `\tpartition ${ad} = ${m ? 'm' : 'calculated'}`, '\t\tmode: import', '\t\tsource =', govde(m || dax), '',
  ...(m ? ['\tannotation PBI_ResultType = Table', ''] : []),
].join(nl);

const tablolar = [];

// ---------------------------------------------------------------- Firma
tablolar.push({
  ad: 'Firma',
  aciklama: 'Sirketler (OADM). Firma = veritabani/sema adi, FirmaAdi = sirket unvani.',
  kolonlar: [['Firma', 'string', { gizli: true }], ['FirmaAdi', 'string'], ['YerelPB', 'string'], ['SistemPB', 'string']],
  m: `let
    ${birlesik('SELECT "CompnyName", "MainCurncy", "SysCurrncy" FROM {S}"OADM"')},
    Adlar = Table.RenameColumns(Birlesik, {{"CompnyName", "FirmaAdi"}, {"MainCurncy", "YerelPB"}, {"SysCurrncy", "SistemPB"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {{"FirmaAdi", type text}, {"YerelPB", type text}, {"SistemPB", type text}})
in
    Tipler`,
});

// ---------------------------------------------------------------- Hesap (parent-child)
const LV = [1, 2, 3, 4, 5, 6, 7];
tablolar.push({
  ad: 'Hesap',
  aciklama: 'Hesap plani (OACT). Ust hesap FatherNum ile tutulur (father/child); PATH ile LV 1..LV 7 sutunlarina acilir.\nAnahtar firma + hesap kodu. Ayirac \':\' cunku PATH \'|\' kullanir.',
  kolonlar: [
    ['Firma', 'string', { gizli: true }], ['HesapKey', 'string', { gizli: true }], ['UstHesapKey', 'string', { gizli: true }],
    ['HesapKodu', 'string'], ['HesapAdi', 'string'], ['Seviye', 'int64', { fmt: '0' }], ['Kayit', 'string'],
    ['Yol', 'string', { gizli: true, dax: 'PATH(Hesap[HesapKey], Hesap[UstHesapKey])' }],
    ...LV.flatMap(n => [
      [`'LV ${n}'`, 'string', { dax: `VAR k = PATHITEM(Hesap[Yol], ${n}) RETURN IF(ISBLANK(k), BLANK(), LOOKUPVALUE(Hesap[HesapKodu], Hesap[HesapKey], k) & "  " & LOOKUPVALUE(Hesap[HesapAdi], Hesap[HesapKey], k))`, sira: `'LV ${n} Kod'` }],
      [`'LV ${n} Kod'`, 'string', { gizli: true, dax: `VAR k = PATHITEM(Hesap[Yol], ${n}) RETURN IF(ISBLANK(k), BLANK(), MID(k, SEARCH(":", k) + 1, 50))` }],
    ]),
  ],
  ek: [],
  m: `let
    ${birlesik('SELECT "AcctCode", "AcctName", "FatherNum", "Levels", "Postable" FROM {S}"OACT"')},
    Anahtar = Table.AddColumn(Birlesik, "HesapKey", each [Firma] & ":" & [AcctCode], type text),
    UstAnahtar = Table.AddColumn(Anahtar, "UstHesapKey", each if [FatherNum] = null then null else [Firma] & ":" & [FatherNum], type text),
    Secim = Table.SelectColumns(UstAnahtar, {"Firma", "HesapKey", "UstHesapKey", "AcctCode", "AcctName", "Levels", "Postable"}),
    Adlar = Table.RenameColumns(Secim, {{"AcctCode", "HesapKodu"}, {"AcctName", "HesapAdi"}, {"Levels", "Seviye"}, {"Postable", "Kayit"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {{"HesapKodu", type text}, {"HesapAdi", type text}, {"Seviye", Int64.Type}, {"Kayit", type text}})
in
    Tipler`,
});

// ---------------------------------------------------------------- Muhatap
// Ulke kodu (OCRD.Country) Turkce ada cevrilir; listede olmayan kod oldugu gibi kalir. (SAP'nin OCRY tablosu ulke
// adlarini tutar ama demo veritabaninda yok; canlida OCRY'ye baglanarak bu liste kaldirilabilir.)
const ULKELER = [['TR', 'Türkiye'], ['DE', 'Almanya'], ['GB', 'Birleşik Krallık'], ['IT', 'İtalya'], ['NL', 'Hollanda'], ['FR', 'Fransa'],
  ['ES', 'İspanya'], ['AT', 'Avusturya'], ['CZ', 'Çekya'], ['HU', 'Macaristan'], ['IE', 'İrlanda'], ['UA', 'Ukrayna'], ['US', 'ABD'],
  ['CN', 'Çin'], ['ZA', 'Güney Afrika'], ['EG', 'Mısır'], ['AE', 'Birleşik Arap Emirlikleri'], ['RU', 'Rusya'], ['IQ', 'Irak'], ['AZ', 'Azerbaycan']];
// Muhatap analizinde ortak "bugun": donem filtresinin son gunu, filtre yoksa son cari hareket gunu (yaslandirmayla ayni)
const KART_K = `VAR K = [Kart Muhatap]`;
// ABC (Pareto) siniflamasi: secimdeki musterilerin net satisi; @Onceki = kendisinden BUYUK musterilerin toplam payi.
// A: onceki pay < %80 (satisin ilk %80'ini olusturanlar), B: < %95, C: kalan. Musteri sayisi kucuk (yuzler): n^2 sorun degil.
const ABC_T = `VAR T = FILTER(ADDCOLUMNS(ALLSELECTED(Muhatap[Muhatap]), "@s", [Net Satış]), [@s] > 0)
VAR Toplam = SUMX(T, [@s])
VAR K = ADDCOLUMNS(T, "@Onceki", VAR s = [@s] RETURN DIVIDE(SUMX(FILTER(T, [@s] > s), [@s]), Toplam))
VAR Alt = MIN('ABC Sınıfı'[Min])
VAR Ust = MAX('ABC Sınıfı'[Max])
VAR Sinif = FILTER(K, [@Onceki] >= Alt && [@Onceki] < Ust)`;
// Musterinin analiz tarihine kadarki son satis faturasi (ADDCOLUMNS icinde her musteri icin)
const SON_SATIS = `CALCULATE(MAX('Satış Belge'[Tarih]), REMOVEFILTERS(Tarih), 'Satış Belge'[Tarih] <= Ref, 'Satış Belge'[BelgeTuru] = "Fatura")`;
tablolar.push({
  ad: 'Muhatap',
  aciklama: 'Muhataplar (OCRD). Firma ile iliskisi yok (Hareket uzerinden iki yol olusmasin diye); anahtar firma icerir.\nIlkSatisTarihi: ilk (iptal edilmemis) satis faturasi, SQL\'de hesaplanir (yeni musteri olcusu icin).',
  olculer: [
    // ---- Musteri analizi
    ["'Analiz Tarihi'", '[Yaşlandırma Tarihi]', 'dd.MM.yyyy',
      'Musteri analizinde "bugun": donem filtresinin son gunu, filtre yoksa son cari hareket gunu (yaslandirmayla ayni kural).'],
    ["'Yeni Müşteri'", `VAR Ilk = MIN(Tarih[Tarih])
VAR Son = MAX(Tarih[Tarih])
VAR Firmalar = VALUES(Firma[Firma])
RETURN
    COUNTROWS(FILTER(Muhatap, Muhatap[IlkSatisTarihi] >= Ilk && Muhatap[IlkSatisTarihi] <= Son && Muhatap[Firma] IN Firmalar))`, '#,0',
      'Ilk satis faturasi secili donemde kesilen musteri sayisi. Muhatap ile Firma arasinda iliski olmadigi icin\nfirma secimi Muhatap[Firma] uzerinden elle uygulanir.'],
    ["'Müşteri Başına Satış'", "DIVIDE([Net Satış], [Müşteri Sayısı])", '#,0.00'],
    ["'İlk 10 Müşteri Payı'", `VAR T = ADDCOLUMNS(VALUES(Muhatap[MuhatapKey]), "@s", [Net Satış])
RETURN
    DIVIDE(SUMX(TOPN(10, T, [@s], DESC), [@s]), [Net Satış])`, '0.0%', 'En cok satis yapilan 10 musterinin net satistaki payi (yogunlasma riski).'],
    ["'Son Satış Tarihi'", `VAR Ref = [Analiz Tarihi]
RETURN
    ${SON_SATIS}`, 'dd.MM.yyyy'],
    ["'Son Satıştan Gün'", `VAR Son = [Son Satış Tarihi]
RETURN
    IF(NOT ISBLANK(Son), INT([Analiz Tarihi] - Son))`, '#,0'],
    ["'Müşteri Segmenti'", `VAR G = [Son Satıştan Gün]
RETURN
    IF(NOT ISBLANK(G), MAXX(FILTER(ALL('Müşteri Segmenti'), 'Müşteri Segmenti'[Min] <= G && G <= 'Müşteri Segmenti'[Max]), 'Müşteri Segmenti'[Segment]))`, undefined,
      'Son satistan gecen gune gore segment; sinirlar Müşteri Segmenti tablosundan (tek kaynak).'],
    ["'Segment Müşteri Sayısı'", `VAR Ref = [Analiz Tarihi]
VAR Alt = MIN('Müşteri Segmenti'[Min])
VAR Ust = MAX('Müşteri Segmenti'[Max])
VAR Musteriler = ADDCOLUMNS(VALUES(Muhatap[MuhatapKey]), "@Son", ${SON_SATIS})
RETURN
    COUNTROWS(FILTER(Musteriler, NOT ISBLANK([@Son]) && INT(Ref - [@Son]) >= Alt && INT(Ref - [@Son]) <= Ust))`, '#,0',
      'Analiz tarihine kadar en az bir faturasi olan musteriler, son faturadan gecen gun secili segmentin araligindaysa.\nDonem filtresi yalniz analiz tarihini belirler: donemden once alim yapip donemde almayan musteri de sayilir (kayip analizi).'],
    ["'Risk Altındaki Müşteri'", "CALCULATE([Segment Müşteri Sayısı], 'Müşteri Segmenti'[Sıra] >= 3)", '#,0', '181 gundur ve daha uzun suredir satis yapilmayan musteriler.'],
    ["'Kümülatif Satış Payı'", `VAR Cur = [Net Satış]
VAR T = FILTER(ADDCOLUMNS(ALLSELECTED(Muhatap[Muhatap]), "@s", [Net Satış]), [@s] > 0)
RETURN
    IF(Cur > 0, DIVIDE(SUMX(FILTER(T, [@s] >= Cur), [@s]), SUMX(T, [@s])))`, '0.0%',
      'Pareto cizgisi: bu musteri ve kendisinden buyuk musterilerin net satistaki toplam payi.'],
    ["'ABC Müşteri Sayısı'", `${ABC_T}
RETURN
    COUNTROWS(Sinif)`, '#,0'],
    ["'ABC Net Satış'", `${ABC_T}
RETURN
    SUMX(Sinif, [@s])`, '#,0.00'],
    ["'Müşteri ABC Sınıfı'", `VAR Cur = [Net Satış]
VAR T = FILTER(ADDCOLUMNS(ALLSELECTED(Muhatap[Muhatap]), "@s", [Net Satış]), [@s] > 0)
VAR Onceki = DIVIDE(SUMX(FILTER(T, [@s] > Cur), [@s]), SUMX(T, [@s]))
RETURN
    IF(Cur > 0, MAXX(FILTER(ALL('ABC Sınıfı'), 'ABC Sınıfı'[Min] <= Onceki && Onceki < 'ABC Sınıfı'[Max]), 'ABC Sınıfı'[Kısa]))`],
    // ---- Muhatap karti: "gosterilen muhatap" = tek muhatap seciliyse o, degilse varsayilan (en yuksek satisli musteri).
    // Tum kart olculeri Muhatap filtresini kaldirip K'ye indirir: muhatap turu dilimleyicisi varsayilani gizlemesin.
    ["'Kart Muhatap'", `VAR Varsayilan = MAX('Kart Ayarı'[VarsayilanMuhatap])
VAR Secim = CALCULATETABLE(VALUES(Muhatap[MuhatapKey]), ALLSELECTED(Muhatap))
RETURN
    IF(HASONEVALUE(Muhatap[MuhatapKey]), VALUES(Muhatap[MuhatapKey]),
        IF(Varsayilan IN Secim, Varsayilan, CALCULATE(MIN(Muhatap[MuhatapKey]), ALLSELECTED(Muhatap))))`, undefined,
      'Muhatap kartinda gosterilen muhatap: tek secim (dilimleyici ya da detay sayfasi) varsa o; yoksa en yuksek satisli\nmusteri (Kart Ayarı), o da secime uymuyorsa secimdeki ilk muhatap.'],
    ["'Kart Başlık'", `${KART_K}
VAR Ad = LOOKUPVALUE(Muhatap[Muhatap], Muhatap[MuhatapKey], K)
VAR Tur = LOOKUPVALUE(Muhatap[MuhatapTuru], Muhatap[MuhatapKey], K)
VAR Ulke = LOOKUPVALUE(Muhatap[Ulke], Muhatap[MuhatapKey], K)
VAR Kayit = LOOKUPVALUE(Muhatap[KayitTarihi], Muhatap[MuhatapKey], K)
RETURN
    Ad & "   ·   " & Tur & IF(Ulke <> "", "   ·   " & Ulke) & IF(NOT ISBLANK(Kayit), "   ·   kayıt " & FORMAT(Kayit, "dd.MM.yyyy"))
        & IF(HASONEVALUE(Muhatap[MuhatapKey]), "", "      (otomatik: en yüksek satışlı müşteri; değiştirmek için Muhatap'tan seçin)")`],
    ["'Kart Bakiye'", `${KART_K}
VAR Ref = [Analiz Tarihi]
RETURN
    CALCULATE([Bakiye], REMOVEFILTERS(Muhatap), Hareket[MuhatapKey] = K, REMOVEFILTERS(Tarih), Tarih[Tarih] <= Ref)`, '#,0.00',
      'Analiz tarihindeki cari bakiye (tum hesaplar, borc +). Aylik grafikte her ayin son gunu.'],
    ["'Kart Net Satış'", `${KART_K}
RETURN
    CALCULATE([Net Satış], REMOVEFILTERS(Muhatap), 'Satış Belge'[MuhatapKey] = K)`, '#,0.00'],
    ["'Kart Alış'", `${KART_K}
RETURN
    CALCULATE([Alış Faturası Tutarı], REMOVEFILTERS(Muhatap), 'Satınalma Belge'[MuhatapKey] = K)`, '#,0.00'],
    ["'Kart Yaşlandırma'", `${KART_K}
RETURN
    CALCULATE([Yaşlandırma Tutarı], REMOVEFILTERS(Muhatap), Hareket[MuhatapKey] = K)`, '#,0.00'],
    ["'Kart Vadesi Geçmiş'", "CALCULATE([Kart Yaşlandırma], 'Vade Aralığı'[Sıra] >= 1)", '#,0.00', 'Vadesi gecmis bakiye (borc +, tedarikcide eksi).'],
    ["'Kart Açık Sipariş'", `${KART_K}
RETURN
    CALCULATE([Açık Satış Siparişi], REMOVEFILTERS(Muhatap), 'Satış Belge'[MuhatapKey] = K)
        + CALCULATE([Açık Satınalma Siparişi], REMOVEFILTERS(Muhatap), 'Satınalma Belge'[MuhatapKey] = K)`, '#,0.00'],
    ["'Kart Açık Fırsat'", `${KART_K}
RETURN
    CALCULATE([Açık Fırsat Tutarı], REMOVEFILTERS(Muhatap), 'Fırsat'[MuhatapKey] = K)`, '#,0.00'],
    ["'Kart Fatura Adedi'", `${KART_K}
RETURN
    CALCULATE([Satış Fatura Adedi], REMOVEFILTERS(Muhatap), 'Satış Belge'[MuhatapKey] = K)`, '#,0'],
    ["'Kart İlk İşlem'", `${KART_K}
RETURN
    CALCULATE(MIN(Hareket[FisTarihi]), REMOVEFILTERS(Muhatap), REMOVEFILTERS(Tarih), Hareket[MuhatapKey] = K)`, 'dd.MM.yyyy'],
    ["'Kart Son İşlem'", `${KART_K}
VAR Ref = [Analiz Tarihi]
RETURN
    CALCULATE(MAX(Hareket[FisTarihi]), REMOVEFILTERS(Muhatap), REMOVEFILTERS(Tarih), Hareket[MuhatapKey] = K, Hareket[FisTarihi] <= Ref)`, 'dd.MM.yyyy'],
    ["'Kart Son Aktivite'", `${KART_K}
RETURN
    CALCULATE(MAX(Aktivite[Tarih]), REMOVEFILTERS(Muhatap), REMOVEFILTERS(Tarih), Aktivite[MuhatapKey] = K, Aktivite[Durum] = "Tamamlandı")`, 'dd.MM.yyyy'],
    ["'Kart Bekleyen Aktivite'", `${KART_K}
RETURN
    CALCULATE(MIN(Aktivite[Tarih]), REMOVEFILTERS(Muhatap), REMOVEFILTERS(Tarih), Aktivite[MuhatapKey] = K, Aktivite[Durum] <> "Tamamlandı")`, 'dd.MM.yyyy',
      'Kapatilmamis aktivitelerin en erkeni (gecikmis olan varsa o gelir).'],
    // Tablo satirlari: baska muhataba ait satirda olcu bos doner, satir gorunmez (cari ekstredeki yontem)
    ["'Kart Satış Belgesi'", `${KART_K}
RETURN
    CALCULATE([Satış Belge Tutarı], REMOVEFILTERS(Muhatap), 'Satış Belge'[MuhatapKey] = K)`, '#,0.00'],
    ["'Kart Fırsat'", `${KART_K}
RETURN
    CALCULATE([Fırsat Tutarı], REMOVEFILTERS(Muhatap), 'Fırsat'[MuhatapKey] = K)`, '#,0.00'],
    ["'Kart Aktivite'", `${KART_K}
RETURN
    CALCULATE(COUNTROWS(Aktivite), REMOVEFILTERS(Muhatap), Aktivite[MuhatapKey] = K)`, '#,0'],
  ],
  kolonlar: [
    ['Firma', 'string', { gizli: true }], ['MuhatapKey', 'string', { gizli: true }], ['MuhatapKodu', 'string'], ['MuhatapAdi', 'string'],
    ['Muhatap', 'string'], ['MuhatapTuru', 'string'], ['GrupKodu', 'int64', { fmt: '0' }], ['ParaBirimi', 'string'],
    ['Ulke', 'string'], ['KayitTarihi', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }], ['IlkSatisTarihi', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }],
  ],
  m: `let
    ${birlesik('SELECT C."CardCode", C."CardName", C."CardType", C."GroupCode", C."Currency", C."Country", C."CreateDate", ' +
      '(SELECT MIN(I."DocDate") FROM {S}"OINV" I WHERE I."CardCode" = C."CardCode" AND I."CANCELED" = \'N\') AS "IlkSatis" FROM {S}"OCRD" C')},
    Ulkeler = [${ULKELER.map(([k, a]) => `${k} = "${a}"`).join(', ')}],
    Anahtar = Table.AddColumn(Birlesik, "MuhatapKey", each [Firma] & ":" & [CardCode], type text),
    Gorunen = Table.AddColumn(Anahtar, "Muhatap", each [CardCode] & "  " & (if [CardName] = null then "" else [CardName]), type text),
    Tur = Table.AddColumn(Gorunen, "MuhatapTuru", each if [CardType] = "C" then "Müşteri" else if [CardType] = "S" then "Tedarikçi" else "Aday", type text),
    Ulke = Table.AddColumn(Tur, "Ulke", each if [Country] = null or [Country] = "" then "(belirtilmemiş)" else Record.FieldOrDefault(Ulkeler, [Country], [Country]), type text),
    Secim = Table.SelectColumns(Ulke, {"Firma", "MuhatapKey", "CardCode", "CardName", "Muhatap", "MuhatapTuru", "GroupCode", "Currency", "Ulke", "CreateDate", "IlkSatis"}),
    Adlar = Table.RenameColumns(Secim, {{"CardCode", "MuhatapKodu"}, {"CardName", "MuhatapAdi"}, {"GroupCode", "GrupKodu"}, {"Currency", "ParaBirimi"},
        {"CreateDate", "KayitTarihi"}, {"IlkSatis", "IlkSatisTarihi"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {{"MuhatapKodu", type text}, {"MuhatapAdi", type text}, {"GrupKodu", Int64.Type}, {"ParaBirimi", type text},
        {"KayitTarihi", type date}, {"IlkSatisTarihi", type date}})
in
    Tipler`,
});

// ---------------------------------------------------------------- para birimi cevrimi (ortak DAX parcalari)
// Para Birimi secimi: Yerel -> SAP'nin yerel tutari, Sistem -> SAP'nin sistem tutari, Kur -> yerel tutar / islem
// gunundeki kur. Cevrim (firma, gun) basina yapilir: once o gunun yerel toplami, sonra o gunun kuruna bolunur.
// Satir satir degil gun gun calistigi icin 373 bin satirlik yevmiyede bile birkac yuz bolme yapar.
const PB_TUR = `SELECTEDVALUE('Para Birimi'[Tür], "Yerel")`;
const kurCevir = (T, tarih, ifade) => `SUMX(
        SUMMARIZE(${T}, ${T}[Firma], ${T}[${tarih}]),
        DIVIDE(
            CALCULATE(${ifade}),
            LOOKUPVALUE(Kur[YerelKarsilik], Kur[Firma], ${T}[Firma], Kur[PB], SELECTEDVALUE('Para Birimi'[Kod]), Kur[Tarih], ${T}[${tarih}])))`;
const pbTutar = (T, yerel, sistem, tarih) => `SWITCH(${PB_TUR},
    "Sistem", SUM(${T}[${sistem}]),
    "Kur", ${kurCevir(T, tarih, `SUM(${T}[${yerel}])`)},
    SUM(${T}[${yerel}]))`;

// ---------------------------------------------------------------- Hareket (yevmiye satirlari)
const ISLEM_TURU = [
  ['13', 'Satış Faturası'], ['14', 'Satış İade Faturası'], ['15', 'Teslimat'], ['16', 'Satış İadesi'], ['18', 'Satınalma Faturası'],
  ['19', 'Satınalma İade Faturası'], ['20', 'Mal Girişi (Satınalma)'], ['21', 'Mal İadesi'], ['24', 'Gelen Ödeme'], ['46', 'Giden Ödeme'],
  ['30', 'Yevmiye Kaydı'], ['59', 'Stok Girişi'], ['60', 'Stok Çıkışı'], ['67', 'Stok Nakli'], ['69', 'İthalat Masrafı'],
  ['162', 'Stok Yeniden Değerleme'], ['202', 'Üretim Emri'], ['203', 'Satış Peşinat Faturası'], ['204', 'Satınalma Peşinat Faturası'],
  ['321', 'Mutabakat'], ['-2', 'Açılış Bakiyesi'], ['-3', 'Kapanış Bakiyesi'],
];
const islemKayit = '[' + ISLEM_TURU.map(([k, v]) => `#"${k}" = "${v}"`).join(', ') + ']';

const HAREKET_SQL = 'SELECT T1."TransId", T1."Line_ID", T1."Account", T1."ShortName", T1."ContraAct", T0."RefDate", T0."TaxDate", T1."DueDate", ' +
  'T0."TransType", T0."BaseRef", T1."LineMemo", T1."Debit", T1."Credit", T1."SYSDeb", T1."SYSCred", T1."FCDebit", T1."FCCredit", T1."FCCurrency", ' +
  'T0."AdjTran", T0."StornoToTr", T1."BPLId", T1."Project", T1."BalDueDeb", T1."BalDueCred", T1."BalScDeb", T1."BalScCred" ' +
  'FROM {S}"JDT1" T1 INNER JOIN {S}"OJDT" T0 ON T0."TransId" = T1."TransId"';

tablolar.push({
  ad: 'Hareket',
  aciklama: 'Yevmiye satirlari (JDT1 + OJDT), tum firmalar. Tutarlar yerel para (Borc/Alacak), sistem para (SistemBorc/Alacak) ve doviz.\nMuhatap satiri: ShortName <> Account (ShortName muhatap kodudur).',
  olculer: [
    ['\'Yerel Borç\'', 'SUM(Hareket[BorcTutar])', '#,0.00'],
    ['\'Yerel Alacak\'', 'SUM(Hareket[AlacakTutar])', '#,0.00'],
    ['\'Sistem Borç\'', 'SUM(Hareket[SistemBorc])', '#,0.00'],
    ['\'Sistem Alacak\'', 'SUM(Hareket[SistemAlacak])', '#,0.00'],
    ['Borç', pbTutar('Hareket', 'BorcTutar', 'SistemBorc', 'FisTarihi'), '#,0.00',
      'Para Birimi secimine gore: yerel, sistem ya da yerel tutarin islem gunu kuruyla cevrilmisi. Secim yoksa yerel.\nRaporun neredeyse tum tutarlari (bakiye, devir, bilanco, gelir tablosu) bu olcuden turetilir.'],
    ['Alacak', pbTutar('Hareket', 'AlacakTutar', 'SistemAlacak', 'FisTarihi'), '#,0.00'],
    ['Bakiye', '[Borç] - [Alacak]', '#,0.00'],
    ['\'Devir Bakiye\'', `VAR IlkGun = MIN(Tarih[Tarih])
RETURN
    CALCULATE([Bakiye], REMOVEFILTERS(Tarih), Tarih[Tarih] < IlkGun)`, '#,0.00',
      'Secili donemin ilk gununden onceki tum hareketlerin bakiyesi (tarih filtresi kaldirilip "ilk gunden once" konur).'],
    ['\'Kapanış Bakiye\'', '[Devir Bakiye] + [Bakiye]', '#,0.00'],
    ['\'Döviz Bakiye\'', 'SUM(Hareket[DovizBorc]) - SUM(Hareket[DovizAlacak])', '#,0.00'],
    ['\'Fiş Sayısı\'', 'COUNTROWS(SUMMARIZE(Hareket, Hareket[Firma], Hareket[FisNo]))', '#,0',
      'Firma + fis no: fis numaralari her sirkette 1\'den basladigi icin tek basina tekil degil.'],
    ['\'Finans Bakiye\'', `VAR Kapanis = SELECTEDVALUE('Kapanış Fişleri'[Seçim], "Hariç")
VAR Son = MAX(Tarih[Tarih])
RETURN
    IF(Kapanis = "Dahil", [Bakiye],
        CALCULATE([Bakiye],
            KEEPFILTERS(FILTER(ALL(Hareket[KapanisFisi], Hareket[FisTarihi]),
                Hareket[KapanisFisi] = "Hayır" || Hareket[FisTarihi] < Son))))`, '#,0.00',
      'Bilanco / gelir tablosu tabani. "Hariç" (varsayilan): yalniz RAPOR BITIS TARIHINDEKI (ve sonrasindaki)\nkapanis fisleri (islem turu -3) haric; onceki yillarin kapanislari DAHIL.\nNeden: SAP B1 yil devrinde 31.12 kapanis (-3) + 01.01 acilis (-2) fisi uretir. Tum kapanislar haric tutulursa\nonceki yilin bakiyeleri kapanmamis gorunur, ustune yeni yil acilisi eklenir: acilis bakiyeleri IKI KEZ sayilir.\nRapor sonundaki kapanis ise haric kalmali: dahil edilirse yil sonu bilancosu / gelir tablosu sifir gorunur.\nSon = MAX(Tarih): bilancoda (Tarih <= Son) rapor bitisi, gelir tablosunda donem sonu.'],
    // ---- Cari ekstre: "etkin cari" = secimdeki (donemde hareketi olan) ilk muhatap. Tek cari seciliyse o,
    // secim yoksa listedeki ilk cari. Sayfa ilk acildiginda bos kalmaz; tum ekstre olculeri yalniz bu cariyi gosterir.
    ['\'Ekstre Muhatap\'', `VAR Varsayilan = MAX('Ekstre Ayarı'[VarsayilanMuhatap])
VAR VarsayilanVar = CALCULATE(COUNTROWS(Hareket), ALLSELECTED(Hareket), Hareket[MuhatapKey] = Varsayilan) > 0
VAR Ilk = CALCULATE(MIN(Hareket[MuhatapKey]), ALLSELECTED(Hareket))
RETURN
    IF(NOT HASONEVALUE(Muhatap[MuhatapKey]) && VarsayilanVar, Varsayilan, Ilk)`, undefined,
      'Etkin cari: dilimleyiciden tek cari secildiyse o. Secim yoksa en cok hareketi olan cari (Ekstre Ayarı, yenilemede\nbir kez hesaplanir); filtreler onu disarida birakirsa secimdeki ilk cari.\nALLSELECTED(Hareket): tablo satirinin filtresini yok sayar; her satirda ayni cari.'],
    ['\'Ekstre Satır\'', `VAR K = [Ekstre Muhatap]
RETURN
    CALCULATE(COUNTROWS(Hareket), KEEPFILTERS(Hareket[MuhatapKey] = K))`, '0',
      'Baglamda etkin cariye ait hareket satiri sayisi. Tablo satiri baska cariye aitse bos: o satir tabloya gelmez.'],
    ['\'Ekstre Borç\'', `VAR K = [Ekstre Muhatap]
RETURN
    CALCULATE([Borç], KEEPFILTERS(Hareket[MuhatapKey] = K))`, '#,0.00',
      'Etkin carinin borcu. KEEPFILTERS: tablo satirindaki filtreyle KESISIR (degistirmez); satir baska cariye\naitse kesisim bostur, olcu bos doner ve satir tabloda gorunmez.'],
    ['\'Ekstre Alacak\'', `VAR K = [Ekstre Muhatap]
RETURN
    CALCULATE([Alacak], KEEPFILTERS(Hareket[MuhatapKey] = K))`, '#,0.00'],
    ['\'Ekstre PB\'', `VAR Firmalar = VALUES(Hareket[Firma])
VAR PB =
    SWITCH(${PB_TUR},
        "Sistem", CALCULATE(MAX(Firma[SistemPB]), TREATAS(Firmalar, Firma[Firma])),
        "Kur", SELECTEDVALUE('Para Birimi'[Kod]),
        CALCULATE(MAX(Firma[YerelPB]), TREATAS(Firmalar, Firma[Firma])))
RETURN
    IF([Ekstre Satır] > 0, PB)`, undefined,
      'Ekstre tutarlarinin para birimi: Yerel -> firmanin yerel, Sistem -> sistem para birimi (OADM), Kur -> secilen kod.\nFirma, Hareket\'e Hesap uzerinden bagli; satirin firmasi TREATAS ile Firma tablosuna tasinir.'],
    ['\'İşlem PB\'', `VAR Doviz = MAX(Hareket[ParaBirimi])
VAR Yerel = CALCULATE(MAX(Firma[YerelPB]), TREATAS(VALUES(Hareket[Firma]), Firma[Firma]))
RETURN
    IF([Ekstre Satır] > 0, IF(Doviz = "", Yerel, Doviz))`, undefined,
      'Satirin islem para birimi: JDT1.FCCurrency; bossa satir yalniz yerel parayla islenmistir, yerel PB yazilir.\nDAX\'ta BLANK() = "" dogrudur; bos ve null ayni dala duser.'],
    ['\'Ekstre Döviz Tutar\'', `VAR K = [Ekstre Muhatap]
VAR Tutar = CALCULATE(SUM(Hareket[DovizBorc]) - SUM(Hareket[DovizAlacak]), KEEPFILTERS(Hareket[MuhatapKey] = K))
RETURN
    IF(Tutar <> 0, Tutar)`, '#,0.00',
      'Dovizli satirin doviz tutari (borc +, alacak -). Yerel parali satirda bos.'],
    ['\'Ekstre Bakiye\'', `VAR K = [Ekstre Muhatap]
VAR Sira = CALCULATE(MAX(Hareket[EkstreSira]), KEEPFILTERS(Hareket[MuhatapKey] = K))
VAR Tur = ${PB_TUR}
VAR PB = SELECTEDVALUE('Para Birimi'[Kod])
VAR Satirlar =
    CALCULATETABLE(
        SELECTCOLUMNS(Hareket,
            "@Sira", Hareket[EkstreSira],
            "@Yerel", Hareket[BorcTutar] - Hareket[AlacakTutar],
            "@Sistem", Hareket[SistemBorc] - Hareket[SistemAlacak],
            "@Firma", Hareket[Firma],
            "@Tarih", Hareket[FisTarihi]),
        ALLSELECTED(Hareket),
        REMOVEFILTERS(Tarih),
        Hareket[MuhatapKey] = K
    )
RETURN
    IF(ISBLANK(Sira), BLANK(),
        SUMX(FILTER(Satirlar, [@Sira] <= Sira),
            SWITCH(Tur,
                "Sistem", [@Sistem],
                "Kur", DIVIDE([@Yerel], LOOKUPVALUE(Kur[YerelKarsilik], Kur[Firma], [@Firma], Kur[PB], PB, Kur[Tarih], [@Tarih])),
                [@Yerel])))`, '#,0.00',
      'Cari ekstrede yuruyen bakiye = etkin carinin bu satira kadar (tarih, fis, satir sirasiyla) TUM hareketleri;\ndonem oncesi satirlar da dahil oldugu icin devir kendiliginden icindedir.\nSatirlar: ALLSELECTED(Hareket) tablodaki satir filtresini kaldirir, dilimleyicileri korur; REMOVEFILTERS(Tarih)\ndonem oncesini (devri) ekler; MuhatapKey = K tek cariye indirir. Sonuc birkac yuz satirlik kucuk tablodur.\nNeden CALCULATE([Bakiye], Hareket[EkstreSira] <= Sira) degil: her satirda 373 bin farkli degerli sutuna\naralik filtresi kurar; 184 satirlik ekstre 58 sn surdu, bu yontemle 74 ms.\nSatir baska cariye aitse Sira bostur, Satirlar hic hesaplanmaz (degisken tembel degerlendirilir).\nYerel/Sistem secimi [Borç]/[Alacak] olculeriyle ayni kural: secim yoksa yerel.'],
    ['\'Ekstre Devir\'', `VAR K = [Ekstre Muhatap]
VAR IlkGun = MIN(Tarih[Tarih])
RETURN
    CALCULATE([Bakiye], REMOVEFILTERS(Tarih), Tarih[Tarih] < IlkGun, KEEPFILTERS(Hareket[MuhatapKey] = K))`, '#,0.00',
      'Etkin carinin donem oncesi bakiyesi.'],
    ['\'Ekstre Kapanış\'', `VAR K = [Ekstre Muhatap]
RETURN
    [Ekstre Devir] + CALCULATE([Bakiye], KEEPFILTERS(Hareket[MuhatapKey] = K))`, '#,0.00',
      'Etkin carinin donem sonu bakiyesi = devir + donem hareketi.'],
    ['\'Ekstre Başlık\'', `VAR K = [Ekstre Muhatap]
VAR Ad = LOOKUPVALUE(Muhatap[Muhatap], Muhatap[MuhatapKey], K)
VAR Neden = IF(K = MAX('Ekstre Ayarı'[VarsayilanMuhatap]), "en çok hareketi olan cari", "seçimdeki ilk cari")
RETURN
    IF(ISBLANK(K), "Seçili dönemde hareketi olan cari yok",
        "Gösterilen cari: " & Ad & IF(HASONEVALUE(Muhatap[MuhatapKey]), "", "   (otomatik: " & Neden & ", değiştirmek için Muhatap'tan seçin)"))`, undefined,
      'Cari ekstre sayfasindaki bilgi satiri: hangi carinin gosterildigini ve otomatik secim olup olmadigini yazar.'],
    // ---- Mizan PB: Para Birimi secimine gore satirdaki tutarlarin para birimi
    ['\'Mizan PB\'', `VAR Firmalar = VALUES(Hesap[Firma])
VAR PB =
    SWITCH(${PB_TUR},
        "Sistem", CALCULATE(CONCATENATEX(VALUES(Firma[SistemPB]), Firma[SistemPB], ", "), TREATAS(Firmalar, Firma[Firma])),
        "Kur", SELECTEDVALUE('Para Birimi'[Kod]),
        CALCULATE(CONCATENATEX(VALUES(Firma[YerelPB]), Firma[YerelPB], ", "), TREATAS(Firmalar, Firma[Firma])))
RETURN
    IF(ISBLANK([Borç]) && ISBLANK([Alacak]) && ISBLANK([Devir Bakiye]), BLANK(), PB)`, undefined,
      'Mizan satirinin para birimi (Yerel -> firmanin yerel, Sistem -> sistem PB, Kur -> secilen kod).\nSatirin firmasi Hesap[Firma]dan alinir; birden fazla firma farkli PB ile birlikteyse virgulle listelenir.\nHareketi olmayan hesapta bos: matriste yeni satir olusturmaz.'],
    // ---- Yaslandirma (eklentideki yaslandirma raporunun mantigi):
    //  - Yaslandirma tarihi: donem filtresinin son gunu; filtre yoksa 'Yaşlandırma Ayarı' tablosundaki varsayilan.
    //  - Tutar: varsayilan "Hareket bakiyesi" = yaslandirma tarihine kadarki tum cari satirlarinin Borc - Alacak'i,
    //    her satir KENDI vade tarihinin gecikmesine gore kovaya girer (eklentide Konsolide = N).
    //    "Açık kalem" = yalniz kapanmamis tutarlar (JDT1.BalDue*, eklentide Konsolide = Y).
    //  - Kovalar: 'Vade Aralığı' tablosu (eklentiyle ayni 30/60/90/120/150 gun). Gecikme = tarih - vade.
    ['\'Yaşlandırma Tarihi\'', `IF(ISFILTERED(Tarih), MAX(Tarih[Tarih]), MAX('Yaşlandırma Ayarı'[VarsayilanTarih]))`, 'dd.MM.yyyy',
      'Kovalara ayirmada "bugun" kabul edilen tarih. Donem dilimleyicisinin bitis gunu; secim yoksa varsayilan.'],
    ['\'Yaşlandırma Bakiyesi\'', `VAR AcikKalem = SELECTEDVALUE('Yaşlandırma Yöntemi'[Yöntem], "Hareket bakiyesi") = "Açık kalem"
RETURN
    IF(AcikKalem,
        ${pbTutar('Hareket', 'AcikBorc', 'AcikSistemBorc', 'FisTarihi')}
        - ${pbTutar('Hareket', 'AcikAlacak', 'AcikSistemAlacak', 'FisTarihi')},
        [Borç] - [Alacak])`, '#,0.00',
      'Yonteme ve para birimine gore satir tutari (borc +). Kovaya ayirma yapmaz; [Yaşlandırma Tutarı] kullanir.'],
    ['\'Yaşlandırma Tutarı\'', `VAR Referans = [Yaşlandırma Tarihi]
VAR Alt = MIN('Vade Aralığı'[Min])
VAR Ust = MAX('Vade Aralığı'[Max])
RETURN
    IF(ISBLANK(Alt), BLANK(),
        CALCULATE(
            [Yaşlandırma Bakiyesi],
            REMOVEFILTERS(Tarih),
            Hareket[FisTarihi] <= Referans,
            KEEPFILTERS(FILTER(ALL(Hareket[VadeTarihi]),
                VAR Gecikme = INT(Referans - Hareket[VadeTarihi])
                RETURN Gecikme >= Alt && Gecikme <= Ust))))`, '#,0.00',
      'Yaslandirma tarihine kadar kesilmis cari satirlari, vade gecikmesi kovanin [Min, Max] araliginda olanlar.\nKova secili degilse Min/Max tum araligi kapsar: toplam cari bakiye. Kesisim bossa (ornek: vadesi gelmemis\nkovasinda "vadesi gecmis" olcusu) Alt bostur ve olcu bos doner.\nFiltre vade tarihinin farkli degerleri uzerinde (birkac yuz deger), satirlar uzerinde degil: hizli.'],
    ['\'Açık Alacak\'', 'CALCULATE([Yaşlandırma Tutarı], KEEPFILTERS(Muhatap[MuhatapTuru] = "Müşteri"))', '#,0.00', 'Musteri bakiyesi (bizim alacagimiz).'],
    ['\'Açık Borç\'', '-CALCULATE([Yaşlandırma Tutarı], KEEPFILTERS(Muhatap[MuhatapTuru] = "Tedarikçi"))', '#,0.00', 'Tedarikci bakiyesi (bizim borcumuz), pozitif gosterilir.'],
    ['\'Ticari Alacak\'', 'CALCULATE([Açık Alacak], KEEPFILTERS(Hareket[AnaHesapKodu] = "120"))', '#,0.00',
      'Yalniz 120 Alicilar hesabindaki musteri bakiyesi (avanslar haric). Ana menu ozetinde kullanilir.'],
    ['\'Vadesi Geçmiş Alacak\'', `CALCULATE([Açık Alacak], KEEPFILTERS('Vade Aralığı'[Sıra] >= 1))`, '#,0.00', 'Gecikmesi 0 gun ve uzeri (vadesi bugun dolan dahil, eklentideki A1..A6).'],
    ['\'Vadesi Geçmiş Borç\'', `CALCULATE([Açık Borç], KEEPFILTERS('Vade Aralığı'[Sıra] >= 1))`, '#,0.00'],
    ['\'Vadesi Geçmiş Oranı\'', 'DIVIDE([Vadesi Geçmiş Alacak], [Açık Alacak])', '0.0%'],
    ['\'Ortalama Gecikme Gün\'', `VAR Referans = [Yaşlandırma Tarihi]
VAR Vadeler = FILTER(ADDCOLUMNS(ALL(Hareket[VadeTarihi]), "@Gun", INT(Referans - Hareket[VadeTarihi])), [@Gun] > 0)
VAR Tutarli = FILTER(ADDCOLUMNS(Vadeler, "@Tutar", CALCULATE([Açık Alacak])), [@Tutar] > 0)
RETURN
    DIVIDE(SUMX(Tutarli, [@Tutar] * [@Gun]), SUMX(Tutarli, [@Tutar]))`, '#,0',
      'Vadesi gecmis musteri alacaginin tutar agirlikli ortalama gecikmesi (gun): her vade tarihi icin tutar x gun.'],
    ['\'Vadesi Geçmiş Alacak İlk 10\'', `VAR Sira = RANKX(ALLSELECTED(Muhatap[Muhatap]), [Vadesi Geçmiş Alacak], , DESC)
RETURN
    IF(Sira <= 10 && [Vadesi Geçmiş Alacak] > 0, [Vadesi Geçmiş Alacak])`, '#,0.00',
      'Grafikte yalniz ilk 10 muhatap: digerleri bos doner, bos degerli cubuk cizilmez (gorsel TopN filtresine gerek kalmaz).'],
    ['\'Yaşlandırma Bilgisi\'', `VAR Referans = [Yaşlandırma Tarihi]
VAR Kaynak = IF(ISFILTERED(Tarih), "dönem filtresinin son günü", "son cari hareket tarihi, otomatik")
VAR Yontem = SELECTEDVALUE('Yaşlandırma Yöntemi'[Yöntem], "Hareket bakiyesi")
RETURN
    "Yaşlandırma tarihi: " & FORMAT(Referans, "dd.MM.yyyy") & " (" & Kaynak & ")   ·   Yöntem: " & Yontem
        & "   ·   Aralıklar: 0-30 / 31-60 / 61-90 / 91-120 / 121-150 / 150+ gün"`, undefined,
      'Sayfadaki bilgi satiri: hangi tarihe ve yonteme gore yaslandirildigi.'],
    ['\'Seçim Özeti\'', `VAR SeciliFirma = COUNTROWS(VALUES(Firma[FirmaAdi]))
VAR FirmaMetni = IF(SeciliFirma = 1, SELECTEDVALUE(Firma[FirmaAdi]), SeciliFirma & " firma")
VAR Ilk = IF(ISFILTERED(Tarih), MIN(Tarih[Tarih]), CALCULATE(MIN(Hareket[FisTarihi]), REMOVEFILTERS(Tarih)))
VAR Son = IF(ISFILTERED(Tarih), MAX(Tarih[Tarih]), CALCULATE(MAX(Hareket[FisTarihi]), REMOVEFILTERS(Tarih)))
RETURN
    FirmaMetni & "   |   " & FORMAT(Ilk, "dd.MM.yyyy") & " – " & FORMAT(Son, "dd.MM.yyyy")`],
  ],
  kolonlar: [
    ['Firma', 'string', { gizli: true }], ['HesapKey', 'string', { gizli: true }], ['MuhatapKey', 'string', { gizli: true }],
    ['HesapKodu', 'string'], ['AnaHesapKodu', 'string'], ['MuhatapKodu', 'string'], ['KarsiHesap', 'string'],
    ['FisTarihi', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }], ['BelgeTarihi', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }],
    ['VadeTarihi', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }],
    ['FisNo', 'int64', { fmt: '0' }], ['SatirNo', 'int64', { fmt: '0' }], ['IslemTuru', 'string'], ['IslemTuruAdi', 'string'],
    ['BelgeNo', 'string'], ['Aciklama', 'string'],
    ['BorcTutar', 'double', { gizli: true }], ['AlacakTutar', 'double', { gizli: true }],
    ['SistemBorc', 'double', { gizli: true }], ['SistemAlacak', 'double', { gizli: true }],
    ['DovizBorc', 'double', { gizli: true }], ['DovizAlacak', 'double', { gizli: true }], ['ParaBirimi', 'string'],
    ['KapanisFisi', 'string'], ['DuzeltmeKaydi', 'string'], ['TersKayit', 'string'], ['Sube', 'int64', { fmt: '0' }], ['Proje', 'string'],
    ['EkstreSira', 'int64', { gizli: true, fmt: '0', dax: 'INT(Hareket[FisTarihi]) * 1000000000 + Hareket[FisNo] * 1000 + Hareket[SatirNo]' }],
    // Acik kalem (JDT1.BalDue*): satirin henuz kapanmamis (eslesmemis) tutari, SAP'nin verinin cekildigi andaki durumu
    ['AcikBorc', 'double', { gizli: true }], ['AcikAlacak', 'double', { gizli: true }],
    ['AcikSistemBorc', 'double', { gizli: true }], ['AcikSistemAlacak', 'double', { gizli: true }],
  ],
  m: `let
    ${birlesik(HAREKET_SQL)},
    IslemAdlari = ${islemKayit},
    Ekle = Table.AddColumn(Birlesik, "Hesaplar", each [
        HesapKey = [Firma] & ":" & [Account],
        MuhatapKey = if [ShortName] <> [Account] then [Firma] & ":" & [ShortName] else null,
        MuhatapKodu = if [ShortName] <> [Account] then [ShortName] else null,
        AnaHesapKodu = Text.Start([Account], 3),
        IslemTuruAdi = Record.FieldOrDefault(IslemAdlari, [TransType], "Diğer (" & [TransType] & ")"),
        KapanisFisi = if [TransType] = "-3" then "Evet" else "Hayır",
        DuzeltmeKaydi = if [AdjTran] = "Y" then "Evet" else "Hayır",
        TersKayit = if [StornoToTr] <> null then "Evet" else "Hayır"
    ]),
    Ac = Table.ExpandRecordColumn(Ekle, "Hesaplar", {"HesapKey", "MuhatapKey", "MuhatapKodu", "AnaHesapKodu", "IslemTuruAdi", "KapanisFisi", "DuzeltmeKaydi", "TersKayit"}),
    Secim = Table.SelectColumns(Ac, {"Firma", "HesapKey", "MuhatapKey", "Account", "AnaHesapKodu", "MuhatapKodu", "ContraAct", "RefDate", "TaxDate", "DueDate",
        "TransId", "Line_ID", "TransType", "IslemTuruAdi", "BaseRef", "LineMemo", "Debit", "Credit", "SYSDeb", "SYSCred", "FCDebit", "FCCredit", "FCCurrency",
        "KapanisFisi", "DuzeltmeKaydi", "TersKayit", "BPLId", "Project", "BalDueDeb", "BalDueCred", "BalScDeb", "BalScCred"}),
    Adlar = Table.RenameColumns(Secim, {{"Account", "HesapKodu"}, {"ContraAct", "KarsiHesap"}, {"RefDate", "FisTarihi"}, {"TaxDate", "BelgeTarihi"},
        {"DueDate", "VadeTarihi"}, {"TransId", "FisNo"}, {"Line_ID", "SatirNo"}, {"TransType", "IslemTuru"}, {"BaseRef", "BelgeNo"}, {"LineMemo", "Aciklama"},
        {"Debit", "BorcTutar"}, {"Credit", "AlacakTutar"}, {"SYSDeb", "SistemBorc"}, {"SYSCred", "SistemAlacak"}, {"FCDebit", "DovizBorc"},
        {"FCCredit", "DovizAlacak"}, {"FCCurrency", "ParaBirimi"}, {"BPLId", "Sube"}, {"Project", "Proje"},
        {"BalDueDeb", "AcikBorc"}, {"BalDueCred", "AcikAlacak"}, {"BalScDeb", "AcikSistemBorc"}, {"BalScCred", "AcikSistemAlacak"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {
        {"HesapKodu", type text}, {"AnaHesapKodu", type text}, {"MuhatapKodu", type text}, {"KarsiHesap", type text},
        {"FisTarihi", type date}, {"BelgeTarihi", type date}, {"VadeTarihi", type date}, {"FisNo", Int64.Type}, {"SatirNo", Int64.Type},
        {"IslemTuru", type text}, {"IslemTuruAdi", type text}, {"BelgeNo", type text}, {"Aciklama", type text},
        {"BorcTutar", type number}, {"AlacakTutar", type number}, {"SistemBorc", type number}, {"SistemAlacak", type number},
        {"DovizBorc", type number}, {"DovizAlacak", type number}, {"ParaBirimi", type text}, {"KapanisFisi", type text},
        {"DuzeltmeKaydi", type text}, {"TersKayit", type text}, {"Sube", Int64.Type}, {"Proje", type text},
        {"AcikBorc", type number}, {"AcikAlacak", type number}, {"AcikSistemBorc", type number}, {"AcikSistemAlacak", type number}})
in
    Tipler`,
});

// ---------------------------------------------------------------- Satis ve satinalma belgeleri
// Belge satirlari (baslik + satir) tek olgu tablosunda alt alta: Tur kodu SQL'de ASCII (HANA/MSSQL'de Turkce
// harfli metin sabiti sorun cikarabilir), Turkce ad M'de verilir. Iptal edilen (CANCELED = 'Y') ve iptal
// belgeleri ('C') haric: ikisi birbirini sifirlar, biri alinirsa tutar sisirilir.
// Belge alti iskonto (DiscSum) satir tutarina (LineTotal) dahil degildir; muhasebe iskontolu tutari yazar.
// IskontoOrani = DiscSum / belgenin satir toplami; satirlara tutarlariyla orantili dagitilir (pencere fonksiyonu
// HANA ve SQL Server'da ayni). Bu yapilmazsa belge - muhasebe mutabakati iskonto kadar fark verir.
const belgeSql = parcalar => parcalar.map(([kod, H, L]) =>
  `SELECT '${kod}' AS "Tur", H."DocNum", H."DocDate", H."DocDueDate", H."CardCode", H."SlpCode", L."ItemCode", L."Dscription", L."AcctCode", ` +
  `L."Quantity", L."LineTotal", L."TotalSumSy", L."GrssProfit", L."GrssProfSC", L."OpenSum", L."OpenSumSys", L."LineStatus", L."StockPrice", ` +
  `CASE WHEN SUM(L."LineTotal") OVER (PARTITION BY L."DocEntry") = 0 THEN 0 ELSE H."DiscSum" / SUM(L."LineTotal") OVER (PARTITION BY L."DocEntry") END AS "IskontoOrani" ` +
  `FROM {S}"${H}" H INNER JOIN {S}"${L}" L ON L."DocEntry" = H."DocEntry" WHERE H."CANCELED" = 'N'`).join(' UNION ALL ');

// turler: [kod, ad, sira, isaret]  (iade: tutar ve miktar eksi)
const belgeM = (sql, turler) => `let
    ${birlesik(sql)},
    Turler = [${turler.map(([k, a, s, i]) => `${k} = [Ad = "${a}", Sira = ${s}, Isaret = ${i}]`).join(', ')}],
    Ekle = Table.AddColumn(Birlesik, "Hesaplar", each
        let
            T = Record.Field(Turler, [Tur]),
            I = T[Isaret],
            // Iskonto sonrasi carpan: satir tutari x (1 - iskonto orani)
            K = 1 - (if [IskontoOrani] = null then 0 else [IskontoOrani])
        in [
            BelgeTuru = T[Ad],
            BelgeSira = T[Sira],
            MuhatapKey = [Firma] & ":" & [CardCode],
            KalemKey = if [ItemCode] = null then null else [Firma] & ":" & [ItemCode],
            SatisElemaniKey = [Firma] & ":" & Text.From([SlpCode]),
            AnaHesapKodu = if [AcctCode] = null then null else Text.Start([AcctCode], 3),
            Miktar = I * [Quantity],
            Tutar = I * [LineTotal] * K,
            SistemTutar = I * [TotalSumSy] * K,
            // Brut kar da iskonto kadar azalir (maliyet degismez)
            BrutKar = I * ([GrssProfit] - [LineTotal] * (1 - K)),
            BrutKarSistem = I * ([GrssProfSC] - [TotalSumSy] * (1 - K)),
            AcikTutar = [OpenSum] * K,
            AcikSistemTutar = [OpenSumSys] * K,
            // SAP satirda stok maliyeti yoksa (StockPrice = 0) brut kari satis tutarinin tamami sayar: marja katilmaz
            MaliyetVar = if [StockPrice] <> null and [StockPrice] > 0 then "Evet" else "Hayır"
        ]),
    Ac = Table.ExpandRecordColumn(Ekle, "Hesaplar", {"BelgeTuru", "BelgeSira", "MuhatapKey", "KalemKey", "SatisElemaniKey", "AnaHesapKodu",
        "Miktar", "Tutar", "SistemTutar", "BrutKar", "BrutKarSistem", "AcikTutar", "AcikSistemTutar", "MaliyetVar"}),
    Secim = Table.SelectColumns(Ac, {"Firma", "BelgeTuru", "BelgeSira", "DocNum", "DocDate", "DocDueDate", "MuhatapKey", "CardCode", "SatisElemaniKey",
        "KalemKey", "ItemCode", "Dscription", "AnaHesapKodu", "Miktar", "Tutar", "SistemTutar", "BrutKar", "BrutKarSistem", "AcikTutar", "AcikSistemTutar",
        "LineStatus", "MaliyetVar"}),
    Adlar = Table.RenameColumns(Secim, {{"DocNum", "BelgeNo"}, {"DocDate", "Tarih"}, {"DocDueDate", "VadeTarihi"}, {"CardCode", "MuhatapKodu"},
        {"ItemCode", "KalemKodu"}, {"Dscription", "KalemAciklama"}, {"LineStatus", "Durum"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {
        {"BelgeTuru", type text}, {"BelgeSira", Int64.Type}, {"BelgeNo", Int64.Type}, {"Tarih", type date}, {"VadeTarihi", type date},
        {"MuhatapKey", type text}, {"MuhatapKodu", type text}, {"SatisElemaniKey", type text}, {"KalemKey", type text}, {"KalemKodu", type text},
        {"KalemAciklama", type text}, {"AnaHesapKodu", type text}, {"Miktar", type number}, {"Tutar", type number}, {"SistemTutar", type number},
        {"BrutKar", type number}, {"BrutKarSistem", type number}, {"AcikTutar", type number}, {"AcikSistemTutar", type number}, {"Durum", type text},
        {"MaliyetVar", type text}})
in
    Tipler`;

// Sorgunun urettigi her kolon modelde tanimli olmali (satinalmada brut kar kullanilmasa da kolon vardir)
const belgeKolonlari = () => [
  ['Firma', 'string', { gizli: true }], ['BelgeTuru', 'string', { sira: 'BelgeSira' }], ['BelgeSira', 'int64', { gizli: true, fmt: '0' }],
  ['BelgeNo', 'int64', { fmt: '0' }], ['Tarih', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }], ['VadeTarihi', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }],
  ['MuhatapKey', 'string', { gizli: true }], ['MuhatapKodu', 'string'], ['SatisElemaniKey', 'string', { gizli: true }],
  ['KalemKey', 'string', { gizli: true }], ['KalemKodu', 'string'], ['KalemAciklama', 'string'], ['AnaHesapKodu', 'string'],
  ['Miktar', 'double', { fmt: '#,0.00' }], ['Tutar', 'double', { gizli: true }], ['SistemTutar', 'double', { gizli: true }],
  ['BrutKar', 'double', { gizli: true }], ['BrutKarSistem', 'double', { gizli: true }],
  ['AcikTutar', 'double', { gizli: true }], ['AcikSistemTutar', 'double', { gizli: true }], ['Durum', 'string'], ['MaliyetVar', 'string'],
];
// Secili para birimine gore toplam (yerel / sistem / belge tarihindeki kurla cevrilmis): T tablo, yerel ve sistem kolon adlari
const pbToplam = (T, yerel, sistem) => pbTutar(T, yerel, sistem, 'Tarih');
// Ilk 10 (RANKX): diger satirlar bos doner, grafikte cubuk cizilmez
const ilk10 = (olcu) => `VAR Sira = RANKX(ALLSELECTED(Muhatap[Muhatap]), [${olcu}], , DESC)
RETURN
    IF(Sira <= 10 && [${olcu}] > 0, [${olcu}])`;

// SB/AB: DAX ve TMDL icin tirnakli ad; SBT/ABT: rapor (PBIR) icin tirnaksiz varlik adi
const SB = "'Satış Belge'", SBT = 'Satış Belge';
const AB = "'Satınalma Belge'", ABT = 'Satınalma Belge';
tablolar.push({
  ad: SB,
  aciklama: 'Satis belgeleri satir duzeyinde: fatura (OINV/INV1), iade (ORIN/RIN1, eksi isaretli), siparis (ORDR/RDR1).\nNet satis = fatura + iade. Acik siparis = siparis satirinda Durum = O iken OpenSum.',
  olculer: [
    ["'Net Satış'", `CALCULATE(${pbToplam(SB, 'Tutar', 'SistemTutar')}, KEEPFILTERS(${SB}[BelgeTuru] IN {"Fatura", "İade"}))`, '#,0.00',
      'Fatura - iade, KDV haric satir tutari (LineTotal). Para birimi Sistem ise TotalSumSy, diger kodlarda belge tarihi kuruyla cevrilir.'],
    ["'Satış Belge Tutarı'", pbToplam(SB, 'Tutar', 'SistemTutar'), '#,0.00', 'Tum belge turleri (siparis, fatura, iade eksi); belge listelerinde kullanilir.'],
    ["'Satış Faturası Tutarı'", `CALCULATE(${pbToplam(SB, 'Tutar', 'SistemTutar')}, KEEPFILTERS(${SB}[BelgeTuru] = "Fatura"))`, '#,0.00'],
    ["'Satış İadesi Tutarı'", `-CALCULATE(${pbToplam(SB, 'Tutar', 'SistemTutar')}, KEEPFILTERS(${SB}[BelgeTuru] = "İade"))`, '#,0.00'],
    ["'Satış Brüt Kârı'", `CALCULATE(${pbToplam(SB, 'BrutKar', 'BrutKarSistem')}, KEEPFILTERS(${SB}[BelgeTuru] IN {"Fatura", "İade"}), KEEPFILTERS(${SB}[MaliyetVar] = "Evet"))`, '#,0.00',
      'SAP\'nin satir bazinda hesapladigi brut kar (GrssProfit = satir tutari - stok maliyeti), iskonto dusulmus.\nYalniz stok maliyeti olan satirlar: maliyeti 0 olan satirda SAP tutarin tamamini kar sayar, marji sisirir.'],
    ["'Maliyetli Net Satış'", `CALCULATE([Net Satış], KEEPFILTERS(${SB}[MaliyetVar] = "Evet"))`, '#,0.00'],
    ["'Satış Brüt Kâr Marjı'", "DIVIDE([Satış Brüt Kârı], [Maliyetli Net Satış])", '0.0%',
      'Brut kar / ayni (maliyetli) satirlarin net satisi. Pay ve payda ayni satirlardan: tutarli marj.'],
    ["'Maliyet Kapsamı'", "DIVIDE([Maliyetli Net Satış], [Net Satış])", '0.0%',
      'Net satisin ne kadarinin stok maliyeti bilinen satirlardan geldigi. Dusukse marj kucuk bir orneklemden hesaplanir.'],
    ["'Satış Fatura Adedi'", `CALCULATE(COUNTROWS(SUMMARIZE(${SB}, ${SB}[Firma], ${SB}[BelgeNo])), KEEPFILTERS(${SB}[BelgeTuru] = "Fatura"))`, '#,0'],
    ["'Ortalama Fatura Tutarı'", "DIVIDE([Satış Faturası Tutarı], [Satış Fatura Adedi])", '#,0.00'],
    ["'Müşteri Sayısı'", `CALCULATE(DISTINCTCOUNT(${SB}[MuhatapKey]), KEEPFILTERS(${SB}[BelgeTuru] IN {"Fatura", "İade"}))`, '#,0'],
    ["'Açık Satış Siparişi'", `CALCULATE(${pbToplam(SB, 'AcikTutar', 'AcikSistemTutar')}, KEEPFILTERS(${SB}[BelgeTuru] = "Sipariş"), KEEPFILTERS(${SB}[Durum] = "O"))`, '#,0.00',
      'Henuz teslim/faturalanmamis siparis tutari (satir OpenSum, satir durumu acik).'],
    ["'Net Satış İlk 10'", ilk10('Net Satış'), '#,0.00'],
    ["'Satış Muhasebe Tutarı'", `VAR Kodlar = CALCULATETABLE(VALUES(${SB}[AnaHesapKodu]), KEEPFILTERS(${SB}[BelgeTuru] IN {"Fatura", "İade"}))
RETURN
    -CALCULATE([Bakiye], TREATAS(Kodlar, Hareket[AnaHesapKodu]), Hareket[IslemTuru] IN {"13", "14"})`, '#,0.00',
      'Mutabakat: ayni gelir hesaplarina satis faturasi (13) ve satis iade faturasi (14) fislerinden yazilan net alacak.\nBelge tablosu ile yevmiye arasinda iliski yok; hesap kodu TREATAS ile tasinir. Firma ve donem filtreleri ikisine de uygulanir.'],
    ["'Satış Mutabakat Farkı'", "[Net Satış] - [Satış Muhasebe Tutarı]", '#,0.00;-#,0.00;0'],
  ],
  kolonlar: belgeKolonlari(),
  m: belgeM(belgeSql([['F', 'OINV', 'INV1'], ['I', 'ORIN', 'RIN1'], ['S', 'ORDR', 'RDR1']]),
    [['F', 'Fatura', 2, 1], ['I', 'İade', 3, -1], ['S', 'Sipariş', 1, 1]]),
});

tablolar.push({
  ad: AB,
  aciklama: 'Satinalma belgeleri satir duzeyinde: siparis (OPOR/POR1) -> mal girisi (OPDN/PDN1) -> fatura (OPCH/PCH1).',
  olculer: [
    ["'Satınalma Tutarı'", pbToplam(AB, 'Tutar', 'SistemTutar'), '#,0.00', 'Tum belge turleri; huni grafiginde belge turune gore bolunur.'],
    ["'Satınalma Siparişi Tutarı'", `CALCULATE([Satınalma Tutarı], KEEPFILTERS(${AB}[BelgeTuru] = "Sipariş"))`, '#,0.00'],
    ["'Mal Girişi Tutarı'", `CALCULATE([Satınalma Tutarı], KEEPFILTERS(${AB}[BelgeTuru] = "Mal Girişi"))`, '#,0.00'],
    ["'Alış Faturası Tutarı'", `CALCULATE([Satınalma Tutarı], KEEPFILTERS(${AB}[BelgeTuru] = "Fatura"))`, '#,0.00'],
    ["'Açık Satınalma Siparişi'", `CALCULATE(${pbToplam(AB, 'AcikTutar', 'AcikSistemTutar')}, KEEPFILTERS(${AB}[BelgeTuru] = "Sipariş"), KEEPFILTERS(${AB}[Durum] = "O"))`, '#,0.00'],
    ["'Sipariş Karşılama Oranı'", "1 - DIVIDE([Açık Satınalma Siparişi], [Satınalma Siparişi Tutarı])", '0.0%',
      'Siparis tutarinin teslim alinmis kismi (1 - acik / toplam).'],
    ["'Tedarikçi Sayısı'", `CALCULATE(DISTINCTCOUNT(${AB}[MuhatapKey]), KEEPFILTERS(${AB}[BelgeTuru] = "Fatura"))`, '#,0'],
    ["'Alış Faturası İlk 10'", ilk10('Alış Faturası Tutarı'), '#,0.00'],
    ["'Alış Muhasebe Tutarı'", `VAR Kodlar = CALCULATETABLE(VALUES(${AB}[AnaHesapKodu]), KEEPFILTERS(${AB}[BelgeTuru] = "Fatura"))
RETURN
    CALCULATE([Bakiye], TREATAS(Kodlar, Hareket[AnaHesapKodu]), Hareket[IslemTuru] IN {"18", "19"})`, '#,0.00',
      'Mutabakat: ayni hesaplara satinalma faturasi (18) ve satinalma iade faturasi (19) fislerinden yazilan net borc.'],
    ["'Alış Mutabakat Farkı'", "[Alış Faturası Tutarı] - [Alış Muhasebe Tutarı]", '#,0.00;-#,0.00;0'],
  ],
  kolonlar: belgeKolonlari(),
  m: belgeM(belgeSql([['S', 'OPOR', 'POR1'], ['G', 'OPDN', 'PDN1'], ['F', 'OPCH', 'PCH1']]),
    [['S', 'Sipariş', 1, 1], ['G', 'Mal Girişi', 2, 1], ['F', 'Fatura', 3, 1]]),
});

tablolar.push({
  ad: 'Kalem',
  aciklama: 'Stok kalemleri (OITM) ve kalem gruplari (OITB).',
  kolonlar: [['Firma', 'string', { gizli: true }], ['KalemKey', 'string', { gizli: true }], ['KalemKodu', 'string'], ['KalemAdi', 'string'], ['KalemGrubu', 'string']],
  m: `let
    ${birlesik('SELECT T0."ItemCode", T0."ItemName", T1."ItmsGrpNam" FROM {S}"OITM" T0 LEFT JOIN {S}"OITB" T1 ON T1."ItmsGrpCod" = T0."ItmsGrpCod"')},
    Anahtar = Table.AddColumn(Birlesik, "KalemKey", each [Firma] & ":" & [ItemCode], type text),
    Adlar = Table.RenameColumns(Anahtar, {{"ItemCode", "KalemKodu"}, {"ItemName", "KalemAdi"}, {"ItmsGrpNam", "KalemGrubu"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {{"KalemKodu", type text}, {"KalemAdi", type text}, {"KalemGrubu", type text}})
in
    Tipler`,
});

tablolar.push({
  ad: "'Satış Elemanı'",
  aciklama: 'Satis calisanlari (OSLP). -1 = "satis calisani yok".',
  kolonlar: [['Firma', 'string', { gizli: true }], ['SatisElemaniKey', 'string', { gizli: true }], ['SatisElemani', 'string']],
  m: `let
    ${birlesik('SELECT "SlpCode", "SlpName" FROM {S}"OSLP"')},
    Anahtar = Table.AddColumn(Birlesik, "SatisElemaniKey", each [Firma] & ":" & Text.From([SlpCode]), type text),
    Secim = Table.SelectColumns(Anahtar, {"Firma", "SatisElemaniKey", "SlpName"}),
    Adlar = Table.RenameColumns(Secim, {{"SlpName", "SatisElemani"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {{"SatisElemani", type text}})
in
    Tipler`,
});

// ---------------------------------------------------------------- Satis firsatlari (OOPR, OPR1, OOST, OOSR, OOIR)
// Demo verisi sahte (Demo/sql/sahte-firsatlar.sql), tablolar SAP B1'in kendi tablolari: rapor canlida da ayni sorgularla calisir.
// Firsat tablosunun tarihi: kapanmis firsatta kapanis, acik firsatta beklenen kapanis (aylik beklenen gelir icin).
const FR = "'Fırsat'", FRT = 'Fırsat';
const FA = "'Fırsat Aşama'", FAT = 'Fırsat Aşama';
const FIRSAT_SQL = 'SELECT O."OpprId", O."Name", O."CardCode", O."SlpCode", O."OpenDate", O."PredDate", O."CloseDate", O."MaxSumLoc", O."MaxSumSys", ' +
  'O."WtSumLoc", O."WtSumSys", O."CloPrcnt", O."Status", O."StepLast", S."Descript" AS "Asama", S."StepId" AS "AsamaSira", ' +
  'R."Descript" AS "Kaynak", I."IndName" AS "Sektor", ' +
  '(SELECT MAX(P."DocNumber") FROM {S}"OPR1" P WHERE P."OpprId" = O."OpprId" AND P."ObjType" = \'17\') AS "SiparisNo" ' +
  'FROM {S}"OOPR" O LEFT JOIN {S}"OOST" S ON S."Num" = O."StepLast" LEFT JOIN {S}"OOSR" R ON R."Num" = O."Source" ' +
  'LEFT JOIN {S}"OOIR" I ON I."IndCode" = O."Industry"';

tablolar.push({
  ad: FR,
  aciklama: 'Satis firsatlari (OOPR). Durum: Acik (O) / Kazanildi (W) / Kaybedildi (L). Tutar = potansiyel tutar (MaxSum),\nagirlikli tutar = tutar x asama kapanis yuzdesi (WtSum). SiparisNo: kazanilan firsatin bagli oldugu satis siparisi (OPR1, ObjType 17).',
  olculer: [
    ["'Fırsat Sayısı'", `COUNTROWS(${FR})`, '#,0'],
    ["'Fırsat Tutarı'", pbToplam(FR, 'Tutar', 'SistemTutar'), '#,0.00', 'Durumdan bagimsiz potansiyel tutar (halka grafikte duruma gore bolunur).'],
    ["'Açık Fırsat Tutarı'", `CALCULATE([Fırsat Tutarı], KEEPFILTERS(${FR}[Durum] = "Açık"))`, '#,0.00'],
    ["'Açık Fırsat Sayısı'", `CALCULATE([Fırsat Sayısı], KEEPFILTERS(${FR}[Durum] = "Açık"))`, '#,0'],
    ["'Ağırlıklı Beklenen Gelir'", `CALCULATE(${pbToplam(FR, 'AgirlikliTutar', 'AgirlikliSistemTutar')}, KEEPFILTERS(${FR}[Durum] = "Açık"))`, '#,0.00',
      'Acik firsatlarin tutar x asama kapanis yuzdesi toplami: huninin "gercekci" beklentisi.'],
    ["'Kazanılan Tutar'", `CALCULATE([Fırsat Tutarı], KEEPFILTERS(${FR}[Durum] = "Kazanıldı"))`, '#,0.00'],
    ["'Kaybedilen Tutar'", `CALCULATE([Fırsat Tutarı], KEEPFILTERS(${FR}[Durum] = "Kaybedildi"))`, '#,0.00'],
    ["'Kazanma Oranı'", `VAR Kazanilan = CALCULATE([Fırsat Sayısı], KEEPFILTERS(${FR}[Durum] = "Kazanıldı"))
VAR Kapanan = CALCULATE([Fırsat Sayısı], KEEPFILTERS(${FR}[Durum] IN {"Kazanıldı", "Kaybedildi"}))
RETURN
    DIVIDE(Kazanilan, Kapanan)`, '0.0%', 'Kapanan (kazanilan + kaybedilen) firsatlarin adet olarak kazanilan payi. Acik firsatlar paydaya girmez.'],
    ["'Ortalama Satış Döngüsü'", `CALCULATE(AVERAGE(${FR}[DonguGun]), KEEPFILTERS(${FR}[Durum] <> "Açık"))`, '#,0',
      'Kapanan firsatlarda acilistan kapanisa ortalama gun.'],
    ["'Bağlı Sipariş Tutarı'", `VAR Siparisler = CALCULATETABLE(VALUES(${FR}[SiparisNo]), KEEPFILTERS(${FR}[Durum] = "Kazanıldı"))
RETURN
    CALCULATE(${pbToplam(SB, 'Tutar', 'SistemTutar')},
        TREATAS(Siparisler, ${SB}[BelgeNo]), ${SB}[BelgeTuru] = "Sipariş",
        REMOVEFILTERS(Tarih), REMOVEFILTERS(Muhatap), REMOVEFILTERS('Satış Elemanı'), REMOVEFILTERS(Kalem))`, '#,0.00',
      'Finans bagi: kazanilan firsatlarin bagli oldugu satis siparislerinin (Satış Belge) tutari.\nFirsat ile belge arasinda iliski yok; siparis numarasi TREATAS ile tasinir. Siparis listesi zaten firsatin\nmuhatap/eleman/donem secimine gore suzuldugu icin belge tarafindaki bu filtreler kaldirilir (cifte suzme olmasin).'],
    ["'Bağlı Açık Sipariş'", `VAR Siparisler = CALCULATETABLE(VALUES(${FR}[SiparisNo]), KEEPFILTERS(${FR}[Durum] = "Kazanıldı"))
RETURN
    CALCULATE(${pbToplam(SB, 'AcikTutar', 'AcikSistemTutar')},
        TREATAS(Siparisler, ${SB}[BelgeNo]), ${SB}[BelgeTuru] = "Sipariş", ${SB}[Durum] = "O",
        REMOVEFILTERS(Tarih), REMOVEFILTERS(Muhatap), REMOVEFILTERS('Satış Elemanı'), REMOVEFILTERS(Kalem))`, '#,0.00'],
    ["'Teslim Edilen (Bağlı)'", "[Bağlı Sipariş Tutarı] - [Bağlı Açık Sipariş]", '#,0.00',
      'Bagli siparislerin teslim/faturalama icin kapanmis kismi (siparis - acik siparis).'],
    ["'Dönüşüm Tutarı'", `SWITCH(SELECTEDVALUE('Dönüşüm Adımı'[Sıra]),
    1, [Kazanılan Tutar],
    2, [Bağlı Sipariş Tutarı],
    3, [Teslim Edilen (Bağlı)])`, '#,0.00', 'Fırsattan teslimata huni: adim tablosundaki satira gore ilgili olcu.'],
  ],
  kolonlar: [
    ['Firma', 'string', { gizli: true }], ['FirsatKey', 'string', { gizli: true }], ['FirsatNo', 'int64', { fmt: '0' }], ['FirsatAdi', 'string'],
    ['MuhatapKey', 'string', { gizli: true }], ['SatisElemaniKey', 'string', { gizli: true }],
    ['AcilisTarihi', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }], ['BeklenenKapanis', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }],
    ['KapanisTarihi', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }], ['Tarih', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }],
    ['Tutar', 'double', { gizli: true }], ['SistemTutar', 'double', { gizli: true }],
    ['AgirlikliTutar', 'double', { gizli: true }], ['AgirlikliSistemTutar', 'double', { gizli: true }],
    ['KapanisYuzde', 'double', { fmt: '0' }], ['Durum', 'string', { sira: 'DurumSira' }], ['DurumSira', 'int64', { gizli: true, fmt: '0' }],
    ['Asama', 'string', { sira: 'AsamaSira' }], ['AsamaSira', 'int64', { gizli: true, fmt: '0' }],
    ['Kaynak', 'string'], ['Sektor', 'string'], ['SiparisNo', 'int64', { fmt: '0' }], ['DonguGun', 'int64', { fmt: '0' }],
  ],
  m: `let
    ${birlesik(FIRSAT_SQL)},
    Durumlar = [O = [Ad = "Açık", Sira = 1], W = [Ad = "Kazanıldı", Sira = 2], L = [Ad = "Kaybedildi", Sira = 3]],
    Ekle = Table.AddColumn(Birlesik, "Hesaplar", each
        let D = Record.FieldOrDefault(Durumlar, [Status], [Ad = [Status], Sira = 9])
        in [
            FirsatKey = [Firma] & ":" & Text.From([OpprId]),
            MuhatapKey = [Firma] & ":" & [CardCode],
            SatisElemaniKey = [Firma] & ":" & Text.From([SlpCode]),
            Durum = D[Ad],
            DurumSira = D[Sira],
            Tarih = if [Status] = "O" then [PredDate] else [CloseDate],
            DonguGun = if [CloseDate] = null then null else Duration.Days(DateTime.From([CloseDate]) - DateTime.From([OpenDate]))
        ]),
    Ac = Table.ExpandRecordColumn(Ekle, "Hesaplar", {"FirsatKey", "MuhatapKey", "SatisElemaniKey", "Durum", "DurumSira", "Tarih", "DonguGun"}),
    Secim = Table.SelectColumns(Ac, {"Firma", "FirsatKey", "OpprId", "Name", "MuhatapKey", "SatisElemaniKey", "OpenDate", "PredDate", "CloseDate", "Tarih",
        "MaxSumLoc", "MaxSumSys", "WtSumLoc", "WtSumSys", "CloPrcnt", "Durum", "DurumSira", "Asama", "AsamaSira", "Kaynak", "Sektor", "SiparisNo", "DonguGun"}),
    Adlar = Table.RenameColumns(Secim, {{"OpprId", "FirsatNo"}, {"Name", "FirsatAdi"}, {"OpenDate", "AcilisTarihi"}, {"PredDate", "BeklenenKapanis"},
        {"CloseDate", "KapanisTarihi"}, {"MaxSumLoc", "Tutar"}, {"MaxSumSys", "SistemTutar"}, {"WtSumLoc", "AgirlikliTutar"}, {"WtSumSys", "AgirlikliSistemTutar"},
        {"CloPrcnt", "KapanisYuzde"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {
        {"FirsatKey", type text}, {"FirsatNo", Int64.Type}, {"FirsatAdi", type text}, {"MuhatapKey", type text}, {"SatisElemaniKey", type text},
        {"AcilisTarihi", type date}, {"BeklenenKapanis", type date}, {"KapanisTarihi", type date}, {"Tarih", type date},
        {"Tutar", type number}, {"SistemTutar", type number}, {"AgirlikliTutar", type number}, {"AgirlikliSistemTutar", type number},
        {"KapanisYuzde", type number}, {"Durum", type text}, {"DurumSira", Int64.Type}, {"Asama", type text}, {"AsamaSira", Int64.Type},
        {"Kaynak", type text}, {"Sektor", type text}, {"SiparisNo", Int64.Type}, {"DonguGun", Int64.Type}})
in
    Tipler`,
});

tablolar.push({
  ad: FA,
  aciklama: 'Firsatlarin asama gecmisi (OPR1): firsat her asamaya girdiginde bir satir. Donusum hunisi: asamaya ULASAN firsat sayisi.',
  olculer: [
    ["'Aşamaya Ulaşan Fırsat'", `DISTINCTCOUNT(${FA}[FirsatKey])`, '#,0',
      'Asamaya en az bir kez giren firsat sayisi. Huni bu olcuyle soldan saga daralir: asamalar arasi donusum.'],
    ["'Aşama Dönüşüm Oranı'", `VAR Sira = SELECTEDVALUE(${FA}[AsamaSira])
VAR Ilk = CALCULATE([Aşamaya Ulaşan Fırsat], REMOVEFILTERS(${FA}[Asama], ${FA}[AsamaSira]), ${FA}[AsamaSira] = 1)
RETURN
    DIVIDE([Aşamaya Ulaşan Fırsat], Ilk)`, '0.0%', 'Ilk asamaya giren firsatlarin bu asamaya ulasan payi.'],
  ],
  kolonlar: [
    ['Firma', 'string', { gizli: true }], ['FirsatKey', 'string', { gizli: true }], ['Satir', 'int64', { fmt: '0' }],
    ['Asama', 'string', { sira: 'AsamaSira' }], ['AsamaSira', 'int64', { gizli: true, fmt: '0' }],
    ['BaslangicTarihi', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }], ['BitisTarihi', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }],
    ['KapanisYuzde', 'double', { fmt: '0' }], ['BelgeTuru', 'string'], ['BelgeNo', 'int64', { fmt: '0' }], ['Durum', 'string'],
  ],
  m: `let
    ${birlesik('SELECT P."OpprId", P."Line", P."Step_Id", P."OpenDate", P."CloseDate", P."ClosePrcnt", P."ObjType", P."DocNumber", P."Status", ' +
      'S."Descript" AS "Asama" FROM {S}"OPR1" P LEFT JOIN {S}"OOST" S ON S."Num" = P."Step_Id"')},
    Anahtar = Table.AddColumn(Birlesik, "FirsatKey", each [Firma] & ":" & Text.From([OpprId]), type text),
    Secim = Table.SelectColumns(Anahtar, {"Firma", "FirsatKey", "Line", "Asama", "Step_Id", "OpenDate", "CloseDate", "ClosePrcnt", "ObjType", "DocNumber", "Status"}),
    Adlar = Table.RenameColumns(Secim, {{"Line", "Satir"}, {"Step_Id", "AsamaSira"}, {"OpenDate", "BaslangicTarihi"}, {"CloseDate", "BitisTarihi"},
        {"ClosePrcnt", "KapanisYuzde"}, {"ObjType", "BelgeTuru"}, {"DocNumber", "BelgeNo"}, {"Status", "Durum"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {{"Satir", Int64.Type}, {"Asama", type text}, {"AsamaSira", Int64.Type}, {"BaslangicTarihi", type date},
        {"BitisTarihi", type date}, {"KapanisYuzde", type number}, {"BelgeTuru", type text}, {"BelgeNo", Int64.Type}, {"Durum", type text}})
in
    Tipler`,
});

tablolar.push({
  ad: "'Dönüşüm Adımı'",
  aciklama: 'Firsattan teslimata huni adimlari (iliskisiz secim tablosu; olcu SWITCH ile ilgili tutari dondurur).',
  kolonlar: [['Sıra', 'int64', { kaynak: '[Sıra]', gizli: true, fmt: '0' }], ['Adım', 'string', { kaynak: '[Adım]', sira: 'Sıra' }]],
  dax: 'DATATABLE("Sıra", INTEGER, "Adım", STRING, {{1, "Kazanılan fırsat"}, {2, "Siparişe bağlanan"}, {3, "Teslim edilen"}})',
});

// ---------------------------------------------------------------- Muhataplar: aktiviteler (OCLG, OCLT, OCLS)
// Demo verisi sahte (Demo/sql/sahte-aktiviteler.sql), tablolar SAP B1'in kendi tablolari.
// Durum: kapatilmis (Closed = Y) -> Tamamlandı; acik ve tarihi "bugunden" sonra -> Planlandı; acik ve gecmis -> Gecikmiş.
// "Bugun" yaslandirmadaki varsayilan tarihle ayni (son cari hareket gunu): demo verisi gecmiste kaldigi icin
// gercek bugun kullanilsaydi butun acik aktiviteler gecikmis gorunurdu.
const AKTIVITE_SQL = 'SELECT A."ClgCode", A."CardCode", A."SlpCode", A."CntctDate", A."Closed", A."Action", A."Priority", A."Details", A."OprId", ' +
  'T."Name" AS "Tip", S."Name" AS "Konu", O."Status" AS "FirsatDurum" ' +
  'FROM {S}"OCLG" A LEFT JOIN {S}"OCLT" T ON T."Code" = A."CntctType" LEFT JOIN {S}"OCLS" S ON S."Code" = A."CntctSbjct" ' +
  'LEFT JOIN {S}"OOPR" O ON O."OpprId" = A."OprId" WHERE COALESCE(A."inactive", \'N\') = \'N\'';
tablolar.push({
  ad: 'Aktivite',
  aciklama: 'Muhatap aktiviteleri (OCLG): telefon, toplanti, gorev, not. Tip (OCLT) ve konu (OCLS) adlariyla.\nFirsatSonucu: aktivitenin bagli oldugu firsatin durumu (OOPR); firsat yoksa "Fırsat yok".',
  olculer: [
    ["'Aktivite Sayısı'", 'COUNTROWS(Aktivite)', '#,0'],
    ["'Tamamlanan Aktivite'", 'CALCULATE(COUNTROWS(Aktivite), KEEPFILTERS(Aktivite[Durum] = "Tamamlandı"))', '#,0'],
    ["'Planlanan Aktivite'", 'CALCULATE(COUNTROWS(Aktivite), KEEPFILTERS(Aktivite[Durum] = "Planlandı"))', '#,0'],
    ["'Geciken Aktivite'", 'CALCULATE(COUNTROWS(Aktivite), KEEPFILTERS(Aktivite[Durum] = "Gecikmiş"))', '#,0'],
    ["'Tamamlanma Oranı'", "DIVIDE([Tamamlanan Aktivite], [Tamamlanan Aktivite] + [Geciken Aktivite])", '0.0%',
      'Zamani gelmis aktivitelerin (tamamlanan + geciken) tamamlanan payi; ileri tarihli planlar paydaya girmez.'],
    ["'Aktivite Yapılan Müşteri'", 'DISTINCTCOUNT(Aktivite[MuhatapKey])', '#,0'],
    ["'Fırsat Başına Aktivite'", 'DIVIDE(CALCULATE(COUNTROWS(Aktivite), KEEPFILTERS(NOT ISBLANK(Aktivite[FirsatNo]))), DISTINCTCOUNT(Aktivite[FirsatNo]))', '#,0.0',
      'Firsata bagli aktivitelerde firsat basina ortalama aktivite. Firsat sonucuna gore bolunce kazanilan ve kaybedilen\nfirsatlara harcanan emek karsilastirilir.'],
  ],
  kolonlar: [
    ['Firma', 'string', { gizli: true }], ['AktiviteKey', 'string', { gizli: true }], ['AktiviteNo', 'int64', { fmt: '0' }],
    ['MuhatapKey', 'string', { gizli: true }], ['SatisElemaniKey', 'string', { gizli: true }],
    ['Tarih', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }],
    ['Tur', 'string', { sira: 'TurSira' }], ['TurSira', 'int64', { gizli: true, fmt: '0' }], ['Tip', 'string'], ['Konu', 'string'], ['Aciklama', 'string'],
    ['Oncelik', 'string', { sira: 'OncelikSira' }], ['OncelikSira', 'int64', { gizli: true, fmt: '0' }], ['Kapali', 'string'],
    ['FirsatNo', 'int64', { fmt: '0' }], ['FirsatSonucu', 'string'],
    ['Durum', 'string', { sira: 'DurumSira', dax: `VAR Bugun = MAX('Yaşlandırma Ayarı'[VarsayilanTarih])
RETURN
    IF(Aktivite[Kapali] = "Evet", "Tamamlandı", IF(Aktivite[Tarih] > Bugun, "Planlandı", "Gecikmiş"))` }],
    // Sira Durum'dan DEGIL ayni kuraldan hesaplanir: Durum bu kolona gore siralandigi icin Durum'a basvurmak dongu olurdu
    ['DurumSira', 'int64', { gizli: true, fmt: '0', dax: `VAR Bugun = MAX('Yaşlandırma Ayarı'[VarsayilanTarih])
RETURN
    IF(Aktivite[Kapali] = "Evet", 3, IF(Aktivite[Tarih] > Bugun, 2, 1))` }],
  ],
  m: `let
    ${birlesik(AKTIVITE_SQL)},
    Turler = [C = [Ad = "Telefon", Sira = 1], M = [Ad = "Toplantı", Sira = 2], T = [Ad = "Görev", Sira = 3], E = [Ad = "Not", Sira = 4],
        P = [Ad = "Kampanya", Sira = 5], N = [Ad = "Diğer", Sira = 6]],
    Oncelikler = [#"0" = [Ad = "Düşük", Sira = 3], #"1" = [Ad = "Normal", Sira = 2], #"2" = [Ad = "Yüksek", Sira = 1]],
    Sonuclar = [O = "Açık", W = "Kazanıldı", L = "Kaybedildi"],
    Ekle = Table.AddColumn(Birlesik, "Hesaplar", each
        let
            T = Record.FieldOrDefault(Turler, if [Action] = null then "N" else [Action], [Ad = "Diğer", Sira = 6]),
            O = Record.FieldOrDefault(Oncelikler, if [Priority] = null then "1" else [Priority], [Ad = "Normal", Sira = 2])
        in [
            AktiviteKey = [Firma] & ":" & Text.From([ClgCode]),
            MuhatapKey = if [CardCode] = null then null else [Firma] & ":" & [CardCode],
            SatisElemaniKey = [Firma] & ":" & Text.From(if [SlpCode] = null then -1 else [SlpCode]),
            Tur = T[Ad], TurSira = T[Sira], Oncelik = O[Ad], OncelikSira = O[Sira],
            Kapali = if [Closed] = "Y" then "Evet" else "Hayır",
            FirsatSonucu = if [OprId] = null then "Fırsat yok" else Record.FieldOrDefault(Sonuclar, if [FirsatDurum] = null then "" else [FirsatDurum], "Fırsat yok")
        ]),
    Ac = Table.ExpandRecordColumn(Ekle, "Hesaplar", {"AktiviteKey", "MuhatapKey", "SatisElemaniKey", "Tur", "TurSira", "Oncelik", "OncelikSira", "Kapali", "FirsatSonucu"}),
    Secim = Table.SelectColumns(Ac, {"Firma", "AktiviteKey", "ClgCode", "MuhatapKey", "SatisElemaniKey", "CntctDate", "Tur", "TurSira", "Tip", "Konu", "Details",
        "Oncelik", "OncelikSira", "Kapali", "OprId", "FirsatSonucu"}),
    Adlar = Table.RenameColumns(Secim, {{"ClgCode", "AktiviteNo"}, {"CntctDate", "Tarih"}, {"Details", "Aciklama"}, {"OprId", "FirsatNo"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {
        {"AktiviteKey", type text}, {"AktiviteNo", Int64.Type}, {"MuhatapKey", type text}, {"SatisElemaniKey", type text}, {"Tarih", type date},
        {"Tur", type text}, {"TurSira", Int64.Type}, {"Tip", type text}, {"Konu", type text}, {"Aciklama", type text}, {"Oncelik", type text},
        {"OncelikSira", Int64.Type}, {"Kapali", type text}, {"FirsatNo", Int64.Type}, {"FirsatSonucu", type text}})
in
    Tipler`,
});

// Musteri segmentleri: son satistan gecen gun (iliskisiz secim tablosu; olcu Min/Max'i okur)
tablolar.push({
  ad: "'Müşteri Segmenti'",
  aciklama: 'Son satis faturasindan analiz tarihine gecen gune gore musteri segmentleri. Modelde iliskisi YOK.',
  kolonlar: [['Sıra', 'int64', { kaynak: '[Sıra]', gizli: true, fmt: '0' }], ['Segment', 'string', { kaynak: '[Segment]', sira: 'Sıra' }],
    ['Min', 'int64', { kaynak: '[Min]', gizli: true, fmt: '0' }], ['Max', 'int64', { kaynak: '[Max]', gizli: true, fmt: '0' }]],
  dax: `DATATABLE("Sıra", INTEGER, "Segment", STRING, "Min", INTEGER, "Max", INTEGER, {
    {1, "Aktif (0-90 gün)", 0, 90}, {2, "Yavaşlayan (91-180 gün)", 91, 180}, {3, "Risk altında (181-365 gün)", 181, 365}, {4, "Kayıp (365+ gün)", 366, 100000}
})`,
});
tablolar.push({
  ad: "'ABC Sınıfı'",
  aciklama: 'Pareto siniflari: musteri, kendisinden buyuk musterilerin net satis payi [Min, Max) araligindaysa o siniftadir.',
  kolonlar: [['Sıra', 'int64', { kaynak: '[Sıra]', gizli: true, fmt: '0' }], ['Sınıf', 'string', { kaynak: '[Sınıf]', sira: 'Sıra' }],
    ['Kısa', 'string', { kaynak: '[Kısa]', gizli: true }],
    ['Min', 'double', { kaynak: '[Min]', gizli: true }], ['Max', 'double', { kaynak: '[Max]', gizli: true }]],
  dax: `DATATABLE("Sıra", INTEGER, "Sınıf", STRING, "Kısa", STRING, "Min", DOUBLE, "Max", DOUBLE, {
    {1, "A · satışın ilk %80 kısmı", "A", 0, 0.8}, {2, "B · sonraki %15", "B", 0.8, 0.95}, {3, "C · son %5", "C", 0.95, 2}
})`,
});
// Muhatap kartinin varsayilan muhatabi yenilemede BIR KEZ hesaplanir
tablolar.push({
  ad: "'Kart Ayarı'",
  aciklama: 'Muhatap karti muhatap secilmeden acildiginda gosterilecek muhatap: satis faturasi toplami en yuksek musteri.',
  kolonlar: [['VarsayilanMuhatap', 'string', { kaynak: '[VarsayilanMuhatap]', gizli: true }]],
  dax: `VAR Sayim =
    ADDCOLUMNS(
        FILTER(VALUES(Muhatap[MuhatapKey]), NOT ISBLANK(Muhatap[MuhatapKey])),
        "@Tutar", CALCULATE(SUM('Satış Belge'[Tutar]), 'Satış Belge'[BelgeTuru] = "Fatura")
    )
RETURN
    ROW("VarsayilanMuhatap", MAXX(TOPN(1, Sayim, [@Tutar], DESC, Muhatap[MuhatapKey], ASC), Muhatap[MuhatapKey]))`,
});

// ---------------------------------------------------------------- Tarih ve karsilastirma tarihi
// Takvim yevmiye ve belge tablolarinin tum tarihlerini kapsar (siparisler yevmiyeden once baslayabilir).
const takvim = `VAR Ilk = MINX({MIN(Hareket[FisTarihi]), MIN('Satış Belge'[Tarih]), MIN('Satınalma Belge'[Tarih]), MIN('Fırsat'[Tarih]), MIN(Aktivite[Tarih])}, [Value])
VAR Son = MAXX({MAX(Hareket[FisTarihi]), MAX('Satış Belge'[Tarih]), MAX('Satınalma Belge'[Tarih]), MAX('Fırsat'[Tarih]), MAX(Aktivite[Tarih])}, [Value])
RETURN
    SELECTCOLUMNS(CALENDAR(DATE(YEAR(Ilk), 1, 1), DATE(YEAR(Son), 12, 31)), "Tarih", [Date])`;
const tarihKolonlari = T => [
  ['Tarih', 'dateTime', { fmt: 'dd.MM.yyyy', anahtar: T === 'Tarih', kaynak: '[Tarih]' }],
  ['Yıl', 'int64', { fmt: '0', dax: `YEAR(${T}[Tarih])` }],
  ['Ay', 'int64', { fmt: '0', dax: `MONTH(${T}[Tarih])` }],
  ['Dönem', 'string', { dax: `FORMAT(${T}[Tarih], "yyyy-MM")` }],
];
tablolar.push({ ad: 'Tarih', ek: ['\tdataCategory: Time'], kolonlar: tarihKolonlari('Tarih'), dax: takvim });
tablolar.push({
  ad: "'Karşılaştırma Tarihi'",
  aciklama: 'Bilanco/gelir tablosunda karsilastirma donemi. Modelde iliskisi YOK; olcu tarihleri TREATAS benzeri filtreyle uygular.',
  kolonlar: tarihKolonlari("'Karşılaştırma Tarihi'"), dax: takvim,
});

// ---------------------------------------------------------------- para birimi secimi ve kurlar
// Secenekler: 1) firmanin yerel para birimi, 2) sistem para birimi (SAP'nin her fiste kendi hesapladigi tutar),
// 3) kuru tanimli diger butun para birimleri: yerel tutar, islem tarihindeki kurla cevrilir (SAP'nin sistem
// para birimini hesaplarken kullandigi yontemle ayni). Tur kolonu olculerin hangi yolu izleyecegini belirler.
tablolar.push({
  ad: "'Para Birimi'",
  aciklama: 'Para birimi secici. Tur: Yerel (OADM.MainCurncy), Sistem (OADM.SysCurrncy) ya da Kur (OCRN; yerel tutar ORTT kuruyla cevrilir).\nYalniz ORTT\'de kuru olan para birimleri listelenir. Birden cok firmada ilk firmanin yerel/sistem para birimi esas alinir.',
  kolonlar: [['Seçim', 'string', { sira: 'Sıra' }], ['Sıra', 'int64', { gizli: true, fmt: '0' }], ['Tür', 'string', { gizli: true }], ['Kod', 'string']],
  // Tek SQL: bir kaynak cagrisindan alinan degerle (yerel PB kodu) baska bir kaynak cagrisini suzmek Power BI'in
  // gizlilik guvenlik duvarina (Formula.Firewall) takilir. Yerel, sistem ve diger PB'ler bu yuzden tek sorguda gelir.
  m: `let
    ${birlesik('SELECT 1 AS "Grup", \'Yerel\' AS "Tur", A."MainCurncy" AS "Kod", \'\' AS "Ad" FROM {S}"OADM" A ' +
      'UNION ALL SELECT 2, \'Sistem\', A."SysCurrncy", \'\' FROM {S}"OADM" A ' +
      'UNION ALL SELECT 3, \'Kur\', C."CurrCode", C."CurrName" FROM {S}"OCRN" C CROSS JOIN {S}"OADM" A ' +
      'WHERE C."CurrCode" <> A."MainCurncy" AND C."CurrCode" <> A."SysCurrncy" ' +
      'AND EXISTS (SELECT 1 FROM {S}"ORTT" R WHERE R."Currency" = C."CurrCode" AND R."Rate" > 0)')},
    Tekil = Table.Distinct(Table.SelectColumns(Birlesik, {"Grup", "Tur", "Kod", "Ad"}), {"Tur", "Kod"}),
    Sirali = Table.AddIndexColumn(Table.Sort(Tekil, {{"Grup", Order.Ascending}, {"Kod", Order.Ascending}}), "Sıra", 1, 1, Int64.Type),
    Satirlar = Table.FromRecords(Table.TransformRows(Sirali, each [
        Sıra = [Sıra], Tür = [Tur], Kod = [Kod],
        Seçim = if [Tur] = "Yerel" then "Yerel para birimi (" & [Kod] & ")"
            else if [Tur] = "Sistem" then "Sistem para birimi (" & [Kod] & ")"
            else [Kod] & " · " & (if [Ad] = null then "" else [Ad])])),
    Tipler = Table.TransformColumnTypes(Satirlar, {{"Sıra", Int64.Type}, {"Tür", type text}, {"Kod", type text}, {"Seçim", type text}})
in
    Tipler`,
});

// Gunluk kur: ORTT her gun icin kayit tutmayabilir (hafta sonu, tatil); bos gunler bir onceki gunun kuruyla
// doldurulur, son kurdan sonraki bir yil da son kurla uzatilir (ileri tarihli belgeler, beklenen kapanislar).
// YerelKarsilik = 1 birim yabanci paranin yerel para karsiligi. OADM.DirectRate = N (ters kotasyon) ise 1 / Rate.
tablolar.push({
  ad: 'Kur',
  aciklama: 'Gunluk kurlar (ORTT), firma ve para birimi basina bosluksuz. Cevrim: yabanci tutar = yerel tutar / YerelKarsilik.',
  kolonlar: [['Firma', 'string', { gizli: true }], ['PB', 'string'], ['Tarih', 'dateTime', { fmt: 'dd.MM.yyyy', tarih: true }],
    ['YerelKarsilik', 'double', { fmt: '#,0.0000' }]],
  m: `let
    ${birlesik('SELECT R."RateDate", R."Currency", R."Rate", A."DirectRate" FROM {S}"ORTT" R CROSS JOIN {S}"OADM" A WHERE R."Rate" > 0')},
    Tipli = Table.TransformColumnTypes(Birlesik, {{"RateDate", type date}, {"Currency", type text}, {"Rate", type number}, {"DirectRate", type text}}),
    Karsilik = Table.AddColumn(Tipli, "YerelKarsilik", each if [DirectRate] = "N" then 1 / [Rate] else [Rate], type number),
    Gruplar = Table.Group(Karsilik, {"Firma", "Currency"}, {{"Satirlar", each _, type table}}),
    Gunluk = Table.AddColumn(Gruplar, "Gunluk", each
        let
            T = [Satirlar],
            Ilk = List.Min(T[RateDate]),
            Son = Date.EndOfYear(Date.AddYears(List.Max(T[RateDate]), 1)),
            Gunler = Table.FromList(List.Dates(Ilk, Duration.Days(Son - Ilk) + 1, #duration(1, 0, 0, 0)), Splitter.SplitByNothing(), {"Tarih"}),
            Birles = Table.Join(Gunler, "Tarih", Table.SelectColumns(T, {"RateDate", "YerelKarsilik"}), "RateDate", JoinKind.LeftOuter),
            Dolu = Table.FillDown(Table.Sort(Birles, {"Tarih"}), {"YerelKarsilik"})
        in
            Table.SelectColumns(Dolu, {"Tarih", "YerelKarsilik"})),
    Ac = Table.ExpandTableColumn(Table.SelectColumns(Gunluk, {"Firma", "Currency", "Gunluk"}), "Gunluk", {"Tarih", "YerelKarsilik"}),
    Adlar = Table.RenameColumns(Ac, {{"Currency", "PB"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {{"PB", type text}, {"Tarih", type date}, {"YerelKarsilik", type number}})
in
    Tipler`,
});
// Yaslandirma kovalari (eklentideki varsayilan aralik sinirlari: 30/60/90/120/150 gun). Gecikme = tarih - vade.
tablolar.push({
  ad: "'Vade Aralığı'",
  aciklama: 'Yaslandirma kovalari. Modelde iliskisi YOK: olcu, secili kovanin Min/Max gununu okuyup vade tarihine uygular.',
  kolonlar: [['Sıra', 'int64', { kaynak: '[Sıra]', gizli: true, fmt: '0' }], ['Aralık', 'string', { kaynak: '[Aralık]', sira: 'Sıra' }],
    ['Min', 'int64', { kaynak: '[Min]', gizli: true, fmt: '0' }], ['Max', 'int64', { kaynak: '[Max]', gizli: true, fmt: '0' }]],
  dax: `DATATABLE("Sıra", INTEGER, "Aralık", STRING, "Min", INTEGER, "Max", INTEGER, {
    {0, "Vadesi gelmemiş", -100000, -1}, {1, "0-30 gün", 0, 30}, {2, "31-60 gün", 31, 60}, {3, "61-90 gün", 61, 90},
    {4, "91-120 gün", 91, 120}, {5, "121-150 gün", 121, 150}, {6, "150+ gün", 151, 100000}
})`,
});
tablolar.push({
  ad: "'Yaşlandırma Yöntemi'",
  aciklama: 'Hareket bakiyesi (eklenti varsayilani, Konsolide = N): tum hareketler kendi vadesine gore.\nAçık kalem (Konsolide = Y): yalniz kapanmamis tutarlar (JDT1.BalDue*).',
  kolonlar: [['Yöntem', 'string', { kaynak: '[Yöntem]' }]],
  dax: 'DATATABLE("Yöntem", STRING, {{"Hareket bakiyesi"}, {"Açık kalem"}})',
});
// Varsayilan yaslandirma tarihi yenilemede BIR KEZ hesaplanir (olcude hesaplansa her hucrede tekrar ederdi).
tablolar.push({
  ad: "'Yaşlandırma Ayarı'",
  aciklama: 'Varsayilan yaslandirma tarihi = son cari hareket tarihi; ancak kendinden onceki cari hareket gununden\n90 gunden fazla kopuk tarihler (yanlis yil girilmis tek tuk belgeler) uc deger sayilip atlanir.',
  kolonlar: [['VarsayilanTarih', 'dateTime', { kaynak: '[VarsayilanTarih]', gizli: true, fmt: 'dd.MM.yyyy' }]],
  dax: `VAR Gunler = CALCULATETABLE(VALUES(Hareket[FisTarihi]), NOT ISBLANK(Hareket[MuhatapKey]))
VAR Bitisik =
    FILTER(Gunler,
        VAR Gun = Hareket[FisTarihi]
        VAR Onceki = MAXX(FILTER(Gunler, Hareket[FisTarihi] < Gun), Hareket[FisTarihi])
        RETURN NOT ISBLANK(Onceki) && Gun - Onceki <= 90)
RETURN
    ROW("VarsayilanTarih", MAXX(Bitisik, Hareket[FisTarihi]))`,
});

// Cari ekstrenin varsayilan carisi yenilemede BIR KEZ hesaplanir (olcude hesaplansa tablonun her satirinda tekrar ederdi).
tablolar.push({
  ad: "'Ekstre Ayarı'",
  aciklama: 'Cari ekstre sayfasi ilk acildiginda (muhatap secilmemisken) gosterilecek cari: en cok yevmiye satiri olan muhatap.',
  kolonlar: [['VarsayilanMuhatap', 'string', { kaynak: '[VarsayilanMuhatap]', gizli: true }]],
  dax: `VAR Sayim =
    ADDCOLUMNS(
        FILTER(VALUES(Muhatap[MuhatapKey]), NOT ISBLANK(Muhatap[MuhatapKey])),
        "@Satir", CALCULATE(COUNTROWS(Hareket))
    )
RETURN
    ROW("VarsayilanMuhatap", MAXX(TOPN(1, Sayim, [@Satir], DESC, Muhatap[MuhatapKey], ASC), Muhatap[MuhatapKey]))`,
});

tablolar.push({ ad: "'Kapanış Fişleri'", aciklama: 'Kapanis fisleri (islem turu -3) bilanco / gelir tablosuna dahil mi.', kolonlar: [['Seçim', 'string', { kaynak: '[Seçim]' }]], dax: 'DATATABLE("Seçim", STRING, {{"Hariç"}, {"Dahil"}})' });

// ---------------------------------------------------------------- finansal tablo satirlari
// Satirlar Tek Duzen Hesap Plani'nin 1-2-3 haneli hesaplarindan (hesap planindaki adlariyla) uretilir.
// Mantik eklentideki FC_BILANCO / FC_GELIRTABLOSU ile ayni: grup (2 hane) satirlari kendi alt hesaplarinin toplami,
// sinif (1 hane) toplamlari "1T", aktif/pasif toplamlari "2Z"/"5Z", gelir tablosu ara toplamlari "61T".."69T".
// SatirKod metin olarak siralaninca rapordaki sirayi verir ("61T" -> 619'dan sonra, 62'den once).
const GELIR_ARA = [
  ['61T', 'NET SATIŞLAR', ['60', '61']],
  ['62T', 'BRÜT SATIŞ KARI VEYA ZARARI', ['60', '61', '62']],
  ['63T', 'FAALİYET KARI VEYA ZARARI', ['60', '61', '62', '63']],
  ['66T', 'OLAĞAN KAR VEYA ZARAR', ['60', '61', '62', '63', '64', '65', '66']],
  ['68T', 'DÖNEM KARI VEYA ZARARI', ['60', '61', '62', '63', '64', '65', '66', '67', '68']],
  ['69T', 'DÖNEM NET KARI VEYA ZARARI', ['60', '61', '62', '63', '64', '65', '66', '67', '68', '691']],
];
// 7/A secenegi: maliyet hesaplari gelir tablosunda ilgili 6'li hesaba yansitilir (eklentideki @SEVENS).
// 710/711 (direkt ilk madde ve malzeme) de 720/730 gibi uretim maliyetine, oradan satilan malin maliyetine (620) gider.
const YANSITMA = [['710', '620'], ['711', '620'], ['720', '620'], ['721', '620'], ['730', '620'], ['731', '620'], ['740', '622'], ['741', '622'],
  ['750', '630'], ['751', '630'], ['760', '631'], ['761', '631'], ['770', '632'], ['771', '632'], ['780', '660'], ['781', '660']];

tablolar.push({
  ad: "'Finansal Satır'",
  aciklama: 'Bilanco ve gelir tablosu satirlari. Tur: Baslik (deger yok), Grup, Hesap, Toplam.\nCarpan: pasif ve gelir satirlari -1 ile carpilir (alacak bakiyesi pozitif gorunsun). Eklenti ham (borc - alacak) gosterir.',
  kolonlar: [
    ['SatırKod', 'string', { kaynak: '[SatırKod]', gizli: true }], ['Satır', 'string', { kaynak: '[Satır]', sira: 'SatırKod' }],
    ['Rapor', 'string', { kaynak: '[Rapor]' }], ['Bölüm', 'string', { kaynak: '[Bölüm]' }], ['Tür', 'string', { kaynak: '[Tür]' }],
    ['Çarpan', 'int64', { kaynak: '[Çarpan]', gizli: true }],
  ],
  dax: `VAR Kodlar =
    FILTER(
        SUMMARIZE(Hesap, Hesap[HesapKodu]),
        LEN(Hesap[HesapKodu]) <= 3
            && IFERROR(VALUE(Hesap[HesapKodu]), -1) >= 0
            && LEFT(Hesap[HesapKodu], 1) IN {"1", "2", "3", "4", "5", "6"}
            && NOT (Hesap[HesapKodu] IN {"6", "69"})
    )
VAR HesapSatir =
    ADDCOLUMNS(
        Kodlar,
        "Ad", CALCULATE(MIN(Hesap[HesapAdi]))
    )
VAR Satirlar =
    SELECTCOLUMNS(
        HesapSatir,
        "SatırKod", Hesap[HesapKodu],
        "Satır", Hesap[HesapKodu] & "  " & [Ad],
        "Rapor", IF(LEFT(Hesap[HesapKodu], 1) = "6", "Gelir Tablosu", "Bilanço"),
        "Bölüm", SWITCH(LEFT(Hesap[HesapKodu], 1), "1", "Aktif", "2", "Aktif", "6", "Gelir", "Pasif"),
        "Tür", SWITCH(LEN(Hesap[HesapKodu]), 1, "Başlık", 2, "Grup", "Hesap"),
        "Çarpan", IF(LEFT(Hesap[HesapKodu], 1) IN {"1", "2"}, 1, -1)
    )
VAR SinifToplam =
    SELECTCOLUMNS(
        FILTER(HesapSatir, LEN(Hesap[HesapKodu]) = 1 && Hesap[HesapKodu] <> "6"),
        "SatırKod", Hesap[HesapKodu] & "T",
        "Satır", [Ad] & " TOPLAMI",
        "Rapor", "Bilanço",
        "Bölüm", IF(Hesap[HesapKodu] IN {"1", "2"}, "Aktif", "Pasif"),
        "Tür", "Toplam",
        "Çarpan", IF(Hesap[HesapKodu] IN {"1", "2"}, 1, -1)
    )
VAR Sabit =
    DATATABLE(
        "SatırKod", STRING, "Satır", STRING, "Rapor", STRING, "Bölüm", STRING, "Tür", STRING, "Çarpan", INTEGER,
        {
            {"2Z", "AKTİF (VARLIKLAR) TOPLAMI", "Bilanço", "Aktif", "Toplam", 1},
            {"59K", "DÖNEM KÂRI (ZARARI) – HENÜZ KAPANMAMIŞ (6-7 Lİ HESAPLAR)", "Bilanço", "Pasif", "Hesap", -1},
            {"5Y", "SERBEST VE NAZIM HESAPLAR (8-9; MAHSUPLAŞMA)", "Bilanço", "Pasif", "Toplam", -1},
            {"5Z", "PASİF (KAYNAKLAR) TOPLAMI", "Bilanço", "Pasif", "Toplam", -1},
${GELIR_ARA.map(([k, a]) => `            {"${k}", "${a}", "Gelir Tablosu", "Gelir", "Toplam", -1}`).join(',\n')}
        }
    )
RETURN
    UNION(Satirlar, SinifToplam, Sabit)`,
});

tablolar.push({
  ad: "'Satır Hesap'",
  aciklama: 'Her finansal satirin topladigi 3 haneli ana hesaplar (SatirKod -> AnaHesapKodu).\nOnek eslesmesi: "10" satiri 100..109\'u, "1T" 1xx\'i toplar. Gelir tablosunda 7xx maliyet hesaplari yansitma tablosuyla 6xx sayilir.',
  kolonlar: [['SatırKod', 'string', { kaynak: '[SatırKod]', gizli: true }], ['AnaHesapKodu', 'string', { kaynak: '[AnaHesapKodu]', gizli: true }]],
  // 'Finansal Satır'dan DEGIL, Hesap'tan turetilir: iki hesaplanmis tablo arasinda hem turetme hem iliski
  // olursa "dongusel bagimlilik" hatasi cikabilir. Satir kodlari Finansal Satır'daki kuralla aynidir.
  dax: `VAR Kodlar3 =
    FILTER(
        SUMMARIZE(Hesap, Hesap[HesapKodu]),
        LEN(Hesap[HesapKodu]) <= 3
            && IFERROR(VALUE(Hesap[HesapKodu]), -1) >= 0
            && LEFT(Hesap[HesapKodu], 1) IN {"1", "2", "3", "4", "5", "6"}
    )
VAR Onek =
    UNION(
        SELECTCOLUMNS(FILTER(Kodlar3, LEN(Hesap[HesapKodu]) >= 2 && Hesap[HesapKodu] <> "69"), "SK", Hesap[HesapKodu], "Önek", Hesap[HesapKodu]),
        SELECTCOLUMNS(FILTER(Kodlar3, LEN(Hesap[HesapKodu]) = 1 && Hesap[HesapKodu] <> "6"), "SK", Hesap[HesapKodu] & "T", "Önek", Hesap[HesapKodu]),
        DATATABLE(
            "SK", STRING, "Önek", STRING,
            {
                {"2Z", "1"}, {"2Z", "2"}, {"5Z", "3"}, {"5Z", "4"}, {"5Z", "5"},
                -- Bilanco esitligi: kapanmamis donem kari (6-7) ozkaynaga (59 grubu, 5T) ve pasif toplamina,
                -- 8-9 (mahsuplasma/nazim) kalintisi ayri satirla pasif toplamina girer -> Aktif = Pasif
                {"59K", "6"}, {"59K", "7"}, {"59", "6"}, {"59", "7"}, {"5T", "6"}, {"5T", "7"},
                {"5Y", "8"}, {"5Y", "9"}, {"5Z", "6"}, {"5Z", "7"}, {"5Z", "8"}, {"5Z", "9"},
${GELIR_ARA.flatMap(([k, , onekler]) => onekler.map(o => `                {"${k}", "${o}"}`)).join(',\n')}
            }
        )
    )
VAR Kodlar =
    SELECTCOLUMNS(
        FILTER(DISTINCT(Hareket[AnaHesapKodu]), NOT ISBLANK(Hareket[AnaHesapKodu])),
        "Kod", Hareket[AnaHesapKodu],
        "Etkin", SWITCH(Hareket[AnaHesapKodu], ${YANSITMA.map(([a, b]) => `"${a}", "${b}"`).join(', ')}, Hareket[AnaHesapKodu])
    )
RETURN
    SELECTCOLUMNS(
        FILTER(CROSSJOIN(Onek, Kodlar), LEFT([Etkin], LEN([Önek])) = [Önek]),
        "SatırKod", [SK],
        "AnaHesapKodu", [Kod]
    )`,
});

// Finansal tablo olculeri ayri bir olcu tablosunda
const satirOlcu = (tarihFiltre) => `VAR Tur = SELECTEDVALUE('Finansal Satır'[Tür])
VAR Rapor = SELECTEDVALUE('Finansal Satır'[Rapor])
VAR Carpan = SELECTEDVALUE('Finansal Satır'[Çarpan], 1)
VAR Kodlar = VALUES('Satır Hesap'[AnaHesapKodu])
${tarihFiltre}
RETURN
    IF(NOT HASONEVALUE('Finansal Satır'[SatırKod]) || Tur = "Başlık", BLANK(), Carpan * Deger)`;

tablolar.push({
  ad: "'Finansal Ölçüler'",
  aciklama: 'Bilanco ve gelir tablosu olculeri. Bilanco: secili bitis tarihine kadar KUMULATIF bakiye. Gelir tablosu: secili donemin hareketi.',
  olculer: [
    ["'Rapor Dönemi'", satirOlcu(`VAR Son = MAX(Tarih[Tarih])
VAR Deger =
    IF(Rapor = "Bilanço",
        CALCULATE([Finans Bakiye], TREATAS(Kodlar, Hareket[AnaHesapKodu]), REMOVEFILTERS(Tarih), Tarih[Tarih] <= Son),
        CALCULATE([Finans Bakiye], TREATAS(Kodlar, Hareket[AnaHesapKodu])))`), '#,0.00;-#,0.00;-'],
    ["'Karşılaştırma Dönemi'", satirOlcu(`VAR KIlk = MIN('Karşılaştırma Tarihi'[Tarih])
VAR KSon = MAX('Karşılaştırma Tarihi'[Tarih])
VAR Deger =
    IF(Rapor = "Bilanço",
        CALCULATE([Finans Bakiye], TREATAS(Kodlar, Hareket[AnaHesapKodu]), REMOVEFILTERS(Tarih), Tarih[Tarih] <= KSon),
        CALCULATE([Finans Bakiye], TREATAS(Kodlar, Hareket[AnaHesapKodu]), REMOVEFILTERS(Tarih), Tarih[Tarih] >= KIlk, Tarih[Tarih] <= KSon))`), '#,0.00;-#,0.00;-'],
    ['Fark', "IF(ISBLANK([Rapor Dönemi]) && ISBLANK([Karşılaştırma Dönemi]), BLANK(), [Rapor Dönemi] - [Karşılaştırma Dönemi])", '#,0.00;-#,0.00;-'],
    ["'Sapma %'", "DIVIDE([Fark], ABS([Karşılaştırma Dönemi]))", '0.0%;-0.0%;-'],
    ["'Rapor Dönemi Metni'", `"Rapor dönemi: " & FORMAT(MIN(Tarih[Tarih]), "dd.MM.yyyy") & " – " & FORMAT(MAX(Tarih[Tarih]), "dd.MM.yyyy")
    & "     Karşılaştırma: " & FORMAT(MIN('Karşılaştırma Tarihi'[Tarih]), "dd.MM.yyyy") & " – " & FORMAT(MAX('Karşılaştırma Tarihi'[Tarih]), "dd.MM.yyyy")`],
    // KPI'lar: finansal satirlarin degeri (satir kodu sabit). Rapor Dönemi olcusu satir filtresini kullanir.
    ...[
      ['Toplam Aktif', '2Z'], ['Toplam Pasif', '5Z'], ['Dönen Varlıklar', '1T'], ['Kısa Vadeli Yabancı Kaynaklar', '3T'],
      ['Uzun Vadeli Yabancı Kaynaklar', '4T'], ['Özkaynaklar', '5T'],
      ['Net Satışlar', '61T'], ['Brüt Satış Kârı', '62T'], ['Faaliyet Kârı', '63T'], ['Dönem Net Kârı', '69T'],
    ].map(([ad, kod]) => [`'${ad}'`, `CALCULATE([Rapor Dönemi], 'Finansal Satır'[SatırKod] = "${kod}")`, '#,0;-#,0;0']),
    ["'Cari Oran'", "DIVIDE([Dönen Varlıklar], [Kısa Vadeli Yabancı Kaynaklar])", '0.00', 'Donen varliklar / kisa vadeli yabanci kaynaklar.'],
    ["'Borç / Özkaynak'", "DIVIDE([Kısa Vadeli Yabancı Kaynaklar] + [Uzun Vadeli Yabancı Kaynaklar], [Özkaynaklar])", '0.00'],
    ["'Brüt Kâr Marjı'", "DIVIDE([Brüt Satış Kârı], [Net Satışlar])", '0.0%'],
    ["'Net Kâr Marjı'", "DIVIDE([Dönem Net Kârı], [Net Satışlar])", '0.0%'],
    ["'Aktif Pasif Farkı'", '[Toplam Aktif] - [Toplam Pasif]', '#,0.00;-#,0.00;0',
      'Kontrol olcusu, 0 olmali. Pasif toplami kapanmamis donem karini (6-7) ve 8-9 kalintisini da icerdigi icin\nher fis dengeli oldukca Aktif = Pasif. 0 degilse dengesiz fis ya da eslenmemis hesap sinifi vardir.'],
  ],
  kolonlar: [['Gizli', 'string', { gizli: true, kaynak: '[Gizli]' }]],
  dax: 'DATATABLE("Gizli", STRING, {{""}})',
});

// ---------------------------------------------------------------- son yenileme
tablolar.push({
  ad: 'SonYenileme',
  olculer: [["'Son Yenileme'", '"Son yenileme: " & FORMAT(MAX(SonYenileme[Zaman]), "dd.MM.yyyy HH:mm")']],
  kolonlar: [['Zaman', 'dateTime', { gizli: true, fmt: 'dd.MM.yyyy HH:mm' }]],
  m: `let
    Kaynak = #table(type table [Zaman = datetime], {{DateTime.LocalNow()}})
in
    Kaynak`,
});

// ---------------------------------------------------------------- model dosyalari
yazJson(path.join(sm, '.platform'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json',
  metadata: { type: 'SemanticModel', displayName: AD }, config: { version: '2.0', logicalId: G('model') },
});
yazJson(path.join(sm, 'definition.pbism'), { $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/semanticModel/definitionProperties/1.0.0/schema.json', version: '4.2', settings: {} });
yaz(path.join(d, 'database.tmdl'), 'database\n\tcompatibilityLevel: 1606\n\n');
yaz(path.join(d, 'cultures/tr-TR.tmdl'), 'cultureInfo tr-TR\n\n');
const dosyaAdi = ad => ad.replace(/^'|'$/g, '');
for (const t of tablolar) yaz(path.join(d, `tables/${dosyaAdi(t.ad)}.tmdl`), tabloTmdl(t));

const iliski = (from, to) => [`relationship ${G(`iliski:${from}>${to}`)}`, `\tfromColumn: ${from}`, `\ttoColumn: ${to}`, ''].join(nl);
yaz(path.join(d, 'relationships.tmdl'), [
  iliski('Hesap.Firma', 'Firma.Firma'),
  iliski('Hareket.HesapKey', 'Hesap.HesapKey'),
  iliski('Hareket.MuhatapKey', 'Muhatap.MuhatapKey'),
  [`relationship ${G('iliski:Hareket.FisTarihi>Tarih.Tarih')}`, '\tjoinOnDateBehavior: datePartOnly', '\tfromColumn: Hareket.FisTarihi', '\ttoColumn: Tarih.Tarih', ''].join(nl),
  iliski("'Satır Hesap'.SatırKod", "'Finansal Satır'.SatırKod"),
  // Belge tablolari: boyutlar dogrudan olguya baglanir (yildiz sema); belge ile yevmiye arasinda iliski yok
  ...[SB, AB].flatMap(T => [
    iliski(`${T}.Firma`, 'Firma.Firma'),
    iliski(`${T}.MuhatapKey`, 'Muhatap.MuhatapKey'),
    iliski(`${T}.KalemKey`, 'Kalem.KalemKey'),
    [`relationship ${G(`iliski:${T}.Tarih>Tarih.Tarih`)}`, '\tjoinOnDateBehavior: datePartOnly', `\tfromColumn: ${T}.Tarih`, '\ttoColumn: Tarih.Tarih', ''].join(nl),
  ]),
  iliski(`${SB}.SatisElemaniKey`, "'Satış Elemanı'.SatisElemaniKey"),
  // Firsatlar: boyutlar firsata, firsat da asama satirlarina baglanir (asama tablosuna dogrudan boyut iliskisi yok:
  // ikinci yol belirsizlik yaratirdi)
  iliski(`${FR}.Firma`, 'Firma.Firma'),
  iliski(`${FR}.MuhatapKey`, 'Muhatap.MuhatapKey'),
  iliski(`${FR}.SatisElemaniKey`, "'Satış Elemanı'.SatisElemaniKey"),
  [`relationship ${G(`iliski:${FR}.Tarih>Tarih.Tarih`)}`, '\tjoinOnDateBehavior: datePartOnly', `\tfromColumn: ${FR}.Tarih`, '\ttoColumn: Tarih.Tarih', ''].join(nl),
  iliski(`${FA}.FirsatKey`, `${FR}.FirsatKey`),
  // Aktiviteler: firsata iliski YOK (Aktivite -> Fırsat -> Muhatap ile Aktivite -> Muhatap iki yol olurdu); firsat no kolon olarak
  iliski('Aktivite.Firma', 'Firma.Firma'),
  iliski('Aktivite.MuhatapKey', 'Muhatap.MuhatapKey'),
  iliski('Aktivite.SatisElemaniKey', "'Satış Elemanı'.SatisElemaniKey"),
  [`relationship ${G('iliski:Aktivite.Tarih>Tarih.Tarih')}`, '\tjoinOnDateBehavior: datePartOnly', '\tfromColumn: Aktivite.Tarih', '\ttoColumn: Tarih.Tarih', ''].join(nl),
].join(nl));

const mSorgular = tablolar.filter(t => t.m).map(t => dosyaAdi(t.ad));
yaz(path.join(d, 'model.tmdl'), [
  'model Model', '\tculture: tr-TR', '\tdefaultPowerBIDataSourceVersion: powerBI_V3', '\tsourceQueryCulture: tr-TR',
  '\tdataAccessOptions', '\t\tlegacyRedirects', '\t\treturnErrorValuesAsNull', '',
  'annotation __PBI_TimeIntelligenceEnabled = 0', '',
  'annotation PBI_ProTooling = ["DevMode"]', '',
  `annotation PBI_QueryOrder = ${JSON.stringify(['Platform', 'Sunucu', 'HanaBaglanti', 'FirmaListesi', 'SapSorgu', ...mSorgular])}`, '',
  ...tablolar.map(t => `ref table ${t.ad}`), '', 'ref cultureInfo tr-TR', ''].join(nl));

// ============================================================ RAPOR
const lit = v => ({ expr: { Literal: { Value: v } } });
const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });
const metin = s => lit(`'${s.replace(/'/g, "''")}'`);
const KAPALI = ['title', 'background', 'border', 'dropShadow', 'visualHeader'];
const kabukYok = () => Object.fromEntries(KAPALI.map(k => [k, [{ properties: { show: lit('false') } }]]));
const SEMA = 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json';
const FONT = "'Segoe UI', wf_segoe-ui_normal, helvetica, arial, sans-serif";
const FONT_B = "'Segoe UI Semibold', wf_segoe-ui_semibold, helvetica, arial, sans-serif";
// Tasarim belirteci (portal tasarimiyla uyumlu): kirik beyaz zemin, beyaz kart, modern mavi vurgu, turkuaz ikincil.
const C = { zemin: '#F4F6FA', bant: '#0F172A', vurgu: '#2563EB', ikincil: '#14B8A6', kart: '#FFFFFF', cizgi: '#E2E8F0', baslik: '#0F172A', yazi: '#334155', soluk: '#64748B', acik: '#94A3B8', pasif: '#CBD5E1' };

const kol = (T, p, ad) => ({ field: { Column: { Expression: { SourceRef: { Entity: T } }, Property: p } }, queryRef: `${T}.${p}`, nativeQueryRef: p, ...(ad ? { displayName: ad } : {}) });
const olc = (T, p, ad) => ({ field: { Measure: { Expression: { SourceRef: { Entity: T } }, Property: p } }, queryRef: `${T}.${p}`, nativeQueryRef: p, ...(ad ? { displayName: ad } : {}) });
const filtre = (ad, T, p, degerler) => ({
  name: ad, field: { Column: { Expression: { SourceRef: { Entity: T } }, Property: p } }, type: 'Categorical',
  filter: { Version: 2, From: [{ Name: 'f', Entity: T, Type: 0 }], Where: [{ Condition: { In: { Expressions: [{ Column: { Expression: { SourceRef: { Source: 'f' } }, Property: p } }], Values: degerler.map(v => [lit(`'${v}'`).expr]) } } }] },
});
// "Bos degil" filtresi (filtre bolmesindeki Gelismis > "bos degil" ile ayni yapi)
const filtreDolu = (ad, T, p) => ({
  name: ad, field: { Column: { Expression: { SourceRef: { Entity: T } }, Property: p } }, type: 'Advanced',
  filter: { Version: 2, From: [{ Name: 'f', Entity: T, Type: 0 }], Where: [{ Condition: { Not: { Expression: { Comparison: { ComparisonKind: 0,
    Left: { Column: { Expression: { SourceRef: { Source: 'f' } }, Property: p } }, Right: lit('null').expr } } } } }] },
});

let z = 0;
const kap = (name, x, y, w, h, visual, ek = {}) => ({ $schema: SEMA, name, position: { x, y, z: (z += 10), height: h, width: w, tabOrder: z }, visual: { ...visual, drillFilterOtherVisuals: true }, ...ek });
const sekil = (name, x, y, w, h, dolgu, { cizgi, kose = 14, saydam = 0, golge = false } = {}) => kap(name, x, y, w, h, {
  visualType: 'shape',
  objects: {
    shape: [{ properties: { tileShape: lit("'rectangleRounded'"), roundEdge: lit(`${kose}L`) } }],
    fill: [{ properties: { fillColor: renk(dolgu), transparency: lit(`${saydam}D`) }, selector: { id: 'default' } }],
    outline: [{ properties: cizgi ? { show: lit('true'), lineColor: renk(cizgi), weight: lit('1D') } : { show: lit('false') }, selector: { id: 'default' } }],
  },
  // golge: Desktop'in kaydettigi bicim (yalniz show = true, varsayilan golge)
  visualContainerObjects: { ...kabukYok(), ...(golge ? { dropShadow: [{ properties: { show: lit('true') } }] } : {}) },
});
const yazi = (name, x, y, w, h, parcalar, hiza) => kap(name, x, y, w, h, {
  visualType: 'textbox',
  objects: { general: [{ properties: { paragraphs: [{ ...(hiza ? { horizontalTextAlignment: hiza } : {}), textRuns: parcalar.map(([value, boyut, color, kalin]) => ({ value, textStyle: { fontFamily: kalin ? FONT_B : FONT, fontSize: `${boyut}pt`, color, ...(kalin ? { fontWeight: 'bold' } : {}) } })) }] } }] },
  visualContainerObjects: kabukYok(),
});
const gezinti = (name, x, y, w, h, hedef, ipucu) => kap(name, x, y, w, h, {
  visualType: 'actionButton',
  objects: {
    icon: [{ properties: { shapeType: lit("'blank'") }, selector: { id: 'default' } }],
    text: [{ properties: { show: lit('false') }, selector: { id: 'default' } }],
    fill: [
      { properties: { show: lit('true'), fillColor: renk('#FFFFFF'), transparency: lit('100D') }, selector: { id: 'default' } },
      { properties: { show: lit('true'), fillColor: renk(C.vurgu), transparency: lit('92D') }, selector: { id: 'hover' } },
      { properties: { show: lit('true'), fillColor: renk(C.vurgu), transparency: lit('85D') }, selector: { id: 'press' } },
    ],
    outline: [
      { properties: { show: lit('false') }, selector: { id: 'default' } },
      { properties: { show: lit('true'), lineColor: renk(C.vurgu), weight: lit('1D'), transparency: lit('0D') }, selector: { id: 'hover' } },
    ],
  },
  visualContainerObjects: {
    ...kabukYok(),
    visualLink: [{ properties: { show: lit('true'), type: lit("'PageNavigation'"), navigationSection: lit(`'${hedef}'`), ...(ipucu ? { tooltip: metin(ipucu) } : {}) } }],
  },
}, { howCreated: 'InsertVisualButton' });
const kart = (name, x, y, w, h, T, m, etiket, { deger = C.baslik, boyut = 22 } = {}) => kap(name, x, y, w, h, {
  visualType: 'card',
  query: { queryState: { Values: { projections: [olc(T, m, etiket)] } } },
  objects: {
    labels: [{ properties: { color: renk(deger), fontSize: lit(`${boyut}D`), labelDisplayUnits: lit('1D') } }],
    categoryLabels: [{ properties: { show: lit('true'), color: renk(C.soluk), fontSize: lit('10D') } }],
  },
  visualContainerObjects: {
    ...kabukYok(),
    background: [{ properties: { show: lit('true'), color: renk(C.kart), transparency: lit('0D') } }],
    border: [{ properties: { show: lit('true'), color: renk(C.cizgi), radius: lit('14D') } }],
  },
});
const durumKart = (name, x, y, w, h, T, m, color, boyut = 11) => kap(name, x, y, w, h, {
  visualType: 'card',
  query: { queryState: { Values: { projections: [olc(T, m)] } } },
  objects: { labels: [{ properties: { color: renk(color), fontSize: lit(`${boyut}D`) } }], categoryLabels: [{ properties: { show: lit('false') } }] },
  visualContainerObjects: kabukYok(),
});
const cerceve = baslik => ({
  ...kabukYok(),
  title: [{ properties: { show: lit('true'), text: metin(baslik), fontColor: renk(C.baslik), fontSize: lit('12D') } }],
  background: [{ properties: { show: lit('true'), color: renk(C.kart), transparency: lit('0D') } }],
  border: [{ properties: { show: lit('true'), color: renk(C.cizgi), radius: lit('14D') } }],
  visualHeader: [{ properties: { show: lit('true') } }],
});
const TABLO_STIL = {
  columnHeaders: [{ properties: { fontColor: renk('#FFFFFF'), backColor: renk(C.bant), fontSize: lit('10D'), fontFamily: lit(`'''Segoe UI Semibold'', wf_segoe-ui_semibold, helvetica, arial, sans-serif'`) } }],
  values: [{ properties: { fontColorPrimary: renk(C.yazi), backColorPrimary: renk('#FFFFFF'), fontColorSecondary: renk(C.yazi), backColorSecondary: renk('#F8FAFC'), fontSize: lit('10D') } }],
  grid: [{ properties: { gridVertical: lit('false'), gridHorizontal: lit('true'), gridHorizontalColor: renk(C.cizgi), outlineColor: renk(C.cizgi), rowPadding: lit('3D') } }],
};
const siralama = (alan, yon = 'Ascending') => ({ sortDefinition: { sort: [{ field: alan.field, direction: yon }], isDefaultSort: true } });
const tablo = (name, x, y, w, h, baslik, kolonlar, { toplam = false, filtreler, sira, siraYon } = {}) => kap(name, x, y, w, h, {
  visualType: 'tableEx',
  query: { queryState: { Values: { projections: kolonlar } }, ...(sira ? siralama(sira, siraYon) : {}) },
  objects: { ...TABLO_STIL, total: [{ properties: { totals: lit(toplam ? 'true' : 'false') } }] },
  visualContainerObjects: cerceve(baslik),
}, filtreler ? { filterConfig: { filters: filtreler } } : {});
const matris = (name, x, y, w, h, baslik, satirlar, degerler) => kap(name, x, y, w, h, {
  visualType: 'pivotTable',
  query: { queryState: { Rows: { projections: satirlar.map(s => ({ ...s, active: true })) }, Values: { projections: degerler } } },
  objects: {
    ...TABLO_STIL,
    rowHeaders: [{ properties: { fontColor: renk(C.yazi), fontSize: lit('10D'), stepped: lit('true'), steppedLayoutIndentation: lit('14D') } }],
    subTotals: [{ properties: { rowSubtotals: lit('true') } }],
  },
  visualContainerObjects: cerceve(baslik),
});
// secili: varsayilan secim (degerler). Bicim, Desktop'in dilimleyici secimini kaydederken yazdigi general.filter.
const dilimSecimi = (proj, degerler) => ({
  filter: {
    Version: 2, From: [{ Name: 't', Entity: proj.field.Column.Expression.SourceRef.Entity, Type: 0 }],
    Where: [{ Condition: { In: { Expressions: [{ Column: { Expression: { SourceRef: { Source: 't' } }, Property: proj.field.Column.Property } }],
      Values: degerler.map(d => [lit(`'${d}'`).expr]) } } }],
  },
});
const dilimleyici = (name, x, y, w, h, proj, baslik, { mod = 'Dropdown', tekSecim = false, secili } = {}) => kap(name, x, y, w, h, {
  visualType: 'slicer',
  query: { queryState: { Values: { projections: [{ ...proj, displayName: baslik, active: true }] } } },
  objects: {
    data: [{ properties: { mode: lit(`'${mod}'`) } }],
    ...(mod === 'Dropdown' || secili ? { general: [{ properties: {
      ...(mod === 'Dropdown' ? { selfFilterEnabled: lit('true') } : {}),
      ...(secili ? { filter: dilimSecimi(proj, secili) } : {}),
    } }] } : {}),
    ...(tekSecim ? { selection: [{ properties: { strictSingleSelect: lit('true') } }] } : {}),
    header: [{ properties: { show: lit('true'), fontColor: renk(C.soluk), textSize: lit('10D') } }],
  },
  visualContainerObjects: kabukYok(),
});

// ---------------------------------------------------------------- ikonlar (Lucide, ISC lisansi)
// SVG cizgi ikonlari istenen renge boyanip rapora gomulur (RegisteredResources). Ayni ikon+renk bir kez yazilir.
const LUCIDE = path.join(__dirname, 'node_modules/lucide-static/icons');
const ikonKaynaklari = new Map();   // dosya adi -> svg metni
const ikonDosya = (ad, hex) => {
  const dosya = `ikon-${ad}-${hex.replace('#', '').toLowerCase()}.svg`;
  if (!ikonKaynaklari.has(dosya)) {
    const svg = fs.readFileSync(path.join(LUCIDE, `${ad}.svg`), 'utf8')
      .replace(/<!--[\s\S]*?-->\s*/g, '')
      .replace(/stroke="currentColor"/, `stroke="${hex}"`)
      .replace(/stroke-width="2"/, 'stroke-width="1.75"');
    ikonKaynaklari.set(dosya, svg);
  }
  return dosya;
};
const ikon = (name, x, y, boyut, ad, hex) => kap(name, x, y, boyut, boyut, {
  visualType: 'image',
  objects: {
    general: [{ properties: { imageUrl: { expr: { ResourcePackageItem: { PackageName: 'RegisteredResources', PackageType: 1, ItemName: ikonDosya(ad, hex) } } } } }],
    imageScaling: [{ properties: { imageScalingType: lit("'Fit'") } }],
  },
  visualContainerObjects: kabukYok(),
});
// Renk ciftleri: [ikon rengi, ikon zemini]
const TON = { mavi: ['#2563EB', '#EFF6FF'], turkuaz: ['#0D9488', '#F0FDFA'], amber: ['#D97706', '#FFFBEB'], gul: ['#E11D48', '#FFF1F2'],
  mor: ['#7C3AED', '#F5F3FF'], gri: ['#94A3B8', '#F1F5F9'] };
// Ikonlu kutu zemini: yuvarlak koseli renkli kare + ortasinda ikon
const ikonKutu = (name, x, y, boyut, ad, ton) => [
  sekil(`${name}Zemin`, x, y, boyut, boyut, TON[ton][1], { kose: 12 }),
  ikon(`${name}Ikon`, x + boyut * 0.25, y + boyut * 0.25, boyut * 0.5, ad, TON[ton][0]),
];

// KPI kutucugu: golgeli beyaz kart, solda ton renginde ince serit, ikon, sagda deger + etiket
const kpi = (name, x, y, w, h, T, m, etiket, ad, ton, { boyut = 22 } = {}) => [
  sekil(`${name}Kart`, x, y, w, h, C.kart, { cizgi: C.cizgi, golge: true }),
  sekil(`${name}Serit`, x + 8, y + 18, 5, h - 36, TON[ton][0], { kose: 3 }),
  ...ikonKutu(name, x + 24, y + (h - 52) / 2, 52, ad, ton),
  kap(`${name}Deger`, x + 88, y + 10, w - 100, h - 20, {
    visualType: 'card',
    query: { queryState: { Values: { projections: [olc(T, m, etiket)] } } },
    objects: {
      labels: [{ properties: { color: renk(C.baslik), fontSize: lit(`${boyut}D`), labelDisplayUnits: lit('1D') } }],
      categoryLabels: [{ properties: { show: lit('true'), color: renk(C.soluk), fontSize: lit('10D') } }],
    },
    visualContainerObjects: kabukYok(),
  }),
];

// ---------------------------------------------------------------- grafikler
const seriRenk = (degerler, renkler) => degerler.map((d, i) => ({ properties: { fill: renk(renkler[i % renkler.length]) }, selector: { metadata: d.queryRef } }));
const GRAFIK_RENK = ['#2563EB', '#14B8A6', '#F59E0B', '#E11D48', '#7C3AED'];
const eksenStil = {
  valueAxis: [{ properties: { show: lit('true'), gridlineShow: lit('true'), gridlineColor: renk(C.cizgi), fontSize: lit('9D'), labelColor: renk(C.soluk), showAxisTitle: lit('false'), labelDisplayUnits: lit('1000000D') } }],
  categoryAxis: [{ properties: { fontSize: lit('9D'), labelColor: renk(C.soluk), showAxisTitle: lit('false') } }],
};
// birim: eksen ve etiket gosterim birimi (1000000 = milyon; adet gosteren grafiklerde 1)
// kategoriRenkler: [[kategori degeri, renk], ...] verilirse cubuklar seri yerine kategori degerine gore boyanir
const grafik = (tur, name, x, y, w, h, baslik, kategori, degerler, { filtreler, sira, efsane = degerler.length > 1, etiket = false, renkler = GRAFIK_RENK,
  birim = 1000000, kategoriRenkler } = {}) => kap(name, x, y, w, h, {
  visualType: tur,
  query: { queryState: { Category: { projections: [{ ...kategori, active: true }] }, Y: { projections: degerler } }, ...(sira ? { sortDefinition: { sort: [{ field: sira.field, direction: sira.yon || 'Ascending' }], isDefaultSort: true } } : {}) },
  objects: {
    ...eksenStil,
    valueAxis: [{ properties: { ...eksenStil.valueAxis[0].properties, labelDisplayUnits: lit(`${birim}D`) } }],
    dataPoint: kategoriRenkler ? kategoriRenk(kategori, kategoriRenkler) : seriRenk(degerler, renkler),
    legend: [{ properties: { show: lit(efsane ? 'true' : 'false'), position: lit("'Top'"), fontSize: lit('9D'), labelColor: renk(C.yazi) } }],
    labels: [{ properties: { show: lit(etiket ? 'true' : 'false'), fontSize: lit('9D'), color: renk(C.yazi), labelDisplayUnits: lit(`${birim}D`) } }],
  },
  visualContainerObjects: cerceve(baslik),
}, filtreler ? { filterConfig: { filters: filtreler } } : {});
const sutun = (...a) => grafik('clusteredColumnChart', ...a);
const cubuk = (...a) => grafik('clusteredBarChart', ...a);
const cizgiGrafik = (...a) => grafik('lineChart', ...a);
const alanGrafik = (...a) => grafik('areaChart', ...a);

// Kategori degerine gore sabit renk (ornek: vade araliklari yesilden kirmiziya). Secici: kategori kolonu = deger.
const kategoriRenk = (kategori, ciftler) => ciftler.map(([deger, hex]) => ({
  properties: { fill: renk(hex) },
  selector: { data: [{ scopeId: { Comparison: { ComparisonKind: 0, Left: kategori.field, Right: { Literal: { Value: `'${deger}'` } } } } }] },
}));
// Halka (donut): Category + Y
const halka = (name, x, y, w, h, baslik, kategori, deger, { renkler, filtreler, birim = 1000000 } = {}) => kap(name, x, y, w, h, {
  visualType: 'donutChart',
  query: { queryState: { Category: { projections: [{ ...kategori, active: true }] }, Y: { projections: [deger] } } },
  objects: {
    legend: [{ properties: { show: lit('true'), position: lit("'Right'"), fontSize: lit('9D'), labelColor: renk(C.yazi) } }],
    labels: [{ properties: { show: lit('true'), fontSize: lit('9D'), color: renk(C.yazi), labelDisplayUnits: lit(`${birim}D`) } }],
    ...(renkler ? { dataPoint: kategoriRenk(kategori, renkler) } : {}),
  },
  visualContainerObjects: cerceve(baslik),
}, filtreler ? { filterConfig: { filters: filtreler } } : {});
// Agac haritasi: Group + Values
const agacHarita = (name, x, y, w, h, baslik, kategori, deger) => kap(name, x, y, w, h, {
  visualType: 'treemap',
  query: { queryState: { Group: { projections: [{ ...kategori, active: true }] }, Values: { projections: [deger] } } },
  objects: {
    legend: [{ properties: { show: lit('false') } }],
    labels: [{ properties: { show: lit('true'), fontSize: lit('9D'), labelDisplayUnits: lit('1000000D') } }],
    categoryLabels: [{ properties: { show: lit('true'), fontSize: lit('10D') } }],
  },
  visualContainerObjects: cerceve(baslik),
});
// Huni: Category + Y (siparis -> mal girisi -> fatura akisi)
const huni = (name, x, y, w, h, baslik, kategori, deger, { sira } = {}) => kap(name, x, y, w, h, {
  visualType: 'funnel',
  query: { queryState: { Category: { projections: [{ ...kategori, active: true }] }, Y: { projections: [deger] } }, ...(sira ? siralama(sira) : {}) },
  objects: {
    dataPoint: [{ properties: { fill: renk(C.vurgu) } }],
    labels: [{ properties: { show: lit('true'), fontSize: lit('10D'), color: renk('#FFFFFF'), labelDisplayUnits: lit('1000000D') } }],
    categoryAxis: [{ properties: { fontSize: lit('10D'), color: renk(C.yazi) } }],
  },
  visualContainerObjects: cerceve(baslik),
});
// Birlesik grafik: sutunlar (Y) + cizgi (Y2), ornek: aylik satis + brut kar marji
const birlesikGrafik = (name, x, y, w, h, baslik, kategori, sutunlar, cizgiler, { sira, renkler = GRAFIK_RENK } = {}) => kap(name, x, y, w, h, {
  visualType: 'lineClusteredColumnComboChart',
  query: { queryState: { Category: { projections: [{ ...kategori, active: true }] }, Y: { projections: sutunlar }, Y2: { projections: cizgiler } },
    ...(sira ? siralama(sira, sira.yon) : {}) },
  objects: {
    ...eksenStil,
    dataPoint: seriRenk([...sutunlar, ...cizgiler], renkler),
    legend: [{ properties: { show: lit('true'), position: lit("'Top'"), fontSize: lit('9D'), labelColor: renk(C.yazi) } }],
    lineStyles: [{ properties: { strokeWidth: lit('3D'), showMarker: lit('true') } }],
  },
  visualContainerObjects: cerceve(baslik),
});

// Gradyan bant: SVG goruntu olarak gomulur (sekil gorseli gradyan desteklemez). Dekoratif yari saydam daireler.
const bantSvg = ([r1, r2, r3], w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">` +
  `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0.3"><stop offset="0" stop-color="${r1}"/><stop offset="0.55" stop-color="${r2}"/><stop offset="1" stop-color="${r3}"/></linearGradient></defs>` +
  `<rect width="${w}" height="${h}" fill="url(#g)"/>` +
  `<circle cx="${w - 220}" cy="${-h * 0.4}" r="${h * 1.6}" fill="#FFFFFF" fill-opacity="0.07"/>` +
  `<circle cx="${w - 60}" cy="${h * 1.1}" r="${h * 1.2}" fill="#FFFFFF" fill-opacity="0.06"/>` +
  `<circle cx="${w * 0.42}" cy="${h * 1.5}" r="${h}" fill="#FFFFFF" fill-opacity="0.05"/></svg>`;
const gradyan = (name, x, y, w, h, renkler) => {
  const dosya = `bant-${renkler.map(r => r.replace('#', '').toLowerCase()).join('-')}-${w}x${h}.svg`;
  ikonKaynaklari.set(dosya, bantSvg(renkler, w, h));
  return kap(name, x, y, w, h, {
    visualType: 'image',
    objects: {
      general: [{ properties: { imageUrl: { expr: { ResourcePackageItem: { PackageName: 'RegisteredResources', PackageType: 1, ItemName: dosya } } } } }],
      imageScaling: [{ properties: { imageScalingType: lit("'Fill'") } }],
    },
    visualContainerObjects: kabukYok(),
  });
};

// ---------------------------------------------------------------- sayfa iskeleti
const FINANS_SAYFA = [['Mizan', 'Mizan'], ['Bilanco', 'Bilanço'], ['GelirTablosu', 'Gelir Tablosu'], ['CariEkstre', 'Cari Ekstre'], ['Yaslandirma', 'Yaşlandırma']];
const SATIS_SAYFA = [['SatisAnalizi', 'Satış Analizi'], ['SatinalmaAnalizi', 'Satınalma Analizi']];
const FIRSAT_SAYFA = [['FirsatHuni', 'Satış Hunisi'], ['FirsatPerformans', 'Fırsat Performansı']];
const MUHATAP_SAYFA = [['MusteriAnalizi', 'Müşteri Analizi'], ['MuhatapKarti', 'Muhatap Kartı'], ['Aktiviteler', 'Aktiviteler']];
// Modul: baslik bandinin gradyani, sekmeleri ve menu sayfasi
const MODUL = {
  finans: { ad: 'Finansallar', menu: 'FinansMenu', sayfalar: FINANS_SAYFA, gradyan: ['#1E3A8A', '#2563EB', '#0EA5E9'], koyu: '#1E3A8A' },
  satis: { ad: 'Satış ve Satınalma', menu: 'SatisMenu', sayfalar: SATIS_SAYFA, gradyan: ['#134E4A', '#0D9488', '#22C55E'], koyu: '#115E59' },
  firsat: { ad: 'Satış Fırsatları', menu: 'FirsatMenu', sayfalar: FIRSAT_SAYFA, gradyan: ['#3B0764', '#7C3AED', '#C084FC'], koyu: '#5B21B6' },
  muhatap: { ad: 'Muhataplar', menu: 'MuhatapMenu', sayfalar: MUHATAP_SAYFA, gradyan: ['#7C2D12', '#EA580C', '#F59E0B'], koyu: '#9A3412' },
};
const ustBant = (aktif, baslik, aciklama, modul = MODUL.finans) => {
  const v = [
    gradyan('imgUstBant', 0, 0, 1920, 88, modul.gradyan),
    yazi('txtGeri', 24, 24, 140, 40, [['‹  Ana Menü', 11, '#E0F2FE']]),
    gezinti('btnGeri', 24, 24, 140, 40, 'AnaMenu', 'Ana menüye dön'),
    sekil('shpUstVurgu', 184, 20, 5, 48, '#FFFFFF', { kose: 3, saydam: 40 }),
    yazi('txtSayfaBaslik', 198, 8, 900, 44, [[`${modul.ad}  ›  `, 20, '#DBEAFE'], [baslik, 20, '#FFFFFF', true]]),
    yazi('txtSayfaAciklama', 198, 46, 900, 34, [[aciklama, 10, '#E0F2FE']]),
  ];
  const w = 150, b = 8, x0 = 1900 - modul.sayfalar.length * (w + b) + b;
  modul.sayfalar.forEach(([ad, etiket], i) => {
    const x = x0 + i * (w + b);
    const secili = ad === aktif;
    // Secili sekme beyaz hap, digerleri yari saydam beyaz (gradyan uzerinde cam etkisi)
    v.push(sekil(`shpNav${ad}`, x, 22, w, 44, '#FFFFFF', { kose: 10, saydam: secili ? 0 : 82 }));
    v.push(yazi(`txtNav${ad}`, x, 28, w, 34, [[etiket, 11, secili ? modul.koyu : '#FFFFFF', secili]], 'center'));
    if (!secili) v.push(gezinti(`btnNav${ad}`, x, 22, w, 44, ad, etiket));
  });
  return v;
};

// detay: [tablo, kolon] verilirse sayfa "detaya git" (drillthrough) hedefi olur: baska sayfada o kolonun bir degerine
// sag tiklanip "Detaya git > <sayfa>" secilince deger bu sayfanin filtresine gelir. Bicim Desktop'in kaydettigi hal:
// howCreated = Drillthrough olan (degersiz) sayfa filtresi + ona baglanan pageBinding parametresi.
const sayfa = (ad, gorunen, gorseller, { zemin = C.zemin, filtreler, detay } = {}) => {
  const dir = path.join(rp, 'definition/pages', ad);
  const detayAlan = detay && { Column: { Expression: { SourceRef: { Entity: detay[0] } }, Property: detay[1] } };
  const tumFiltreler = [...(filtreler || []), ...(detay ? [{ name: `fDetay${ad}`, field: detayAlan, type: 'Categorical', howCreated: 'Drillthrough' }] : [])];
  yazJson(path.join(dir, 'page.json'), {
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.0.0/schema.json',
    name: ad, displayName: gorunen, displayOption: 'FitToPage', height: 1080, width: 1920,
    ...(tumFiltreler.length ? { filterConfig: { filters: tumFiltreler } } : {}),
    ...(detay ? { pageBinding: { name: `bag${ad}`, type: 'Drillthrough', parameters: [
      { name: `prm${ad}`, boundFilter: `fDetay${ad}`, asAggregation: false, qnaSingleSelectRequired: false, fieldExpr: detayAlan }] } } : {}),
    objects: { background: [{ properties: { color: renk(zemin), transparency: lit('0D') } }], outspace: [{ properties: { color: renk(zemin), transparency: lit('0D') } }] },
  });
  const isimler = new Set();
  for (const g of gorseller) {
    if (isimler.has(g.name)) throw new Error(`${ad}: ayni gorsel adi ${g.name}`);
    isimler.add(g.name);
    yazJson(path.join(dir, 'visuals', g.name, 'visual.json'), g);
  }
};

// Ortak filtre seridi: firma, tarih araligi, tutar turu (+ sayfaya ozel ek dilimleyiciler)
const filtreSerit = (ekler = [], { tarih = true, tarihBaslik = 'Rapor dönemi' } = {}) => {
  const v = [sekil('shpFiltre', 20, 104, 1880, 92, C.kart, { cizgi: C.cizgi })];
  v.push(dilimleyici('slcFirma', 36, 112, 300, 76, kol('Firma', 'FirmaAdi'), 'Firma'));
  let x = 352;
  if (tarih) { v.push(dilimleyici('slcTarih', x, 112, 420, 76, kol('Tarih', 'Tarih'), tarihBaslik, { mod: 'Between' })); x += 436; }
  v.push(dilimleyici('slcParaBirimi', x, 112, 260, 76, kol('Para Birimi', 'Seçim'), 'Para birimi', { tekSecim: true }));
  x += 276;
  for (const [ad, proj, baslik, o] of ekler) {
    const w = (o && o.w) || 300;
    v.push(dilimleyici(ad, x, 112, w, 76, proj, baslik, o));
    x += w + 16;
  }
  return v;
};

// ---------- 1) Ana menu: SAP B1 modulleri
// [ad, aciklama, rapor sayisi, hedef sayfa (yoksa "hazirlaniyor"), Lucide ikonu, ton]
const MODULLER = [
  ['Finansallar', 'Mizan, bilanço, gelir tablosu, cari ekstre, yaşlandırma', FINANS_SAYFA.length, 'FinansMenu', 'landmark', 'mavi'],
  ['Satış Fırsatları', 'Satış hunisi, beklenen gelir, kazanma oranı, fırsattan siparişe', FIRSAT_SAYFA.length, 'FirsatMenu', 'target', 'mor'],
  ['Satış ve Satınalma', 'Satış analizi, satınalma akışı, muhasebe mutabakatı', SATIS_SAYFA.length, 'SatisMenu', 'shopping-cart', 'turkuaz'],
  ['Muhataplar', 'Müşteri analizi, muhatap kartı (360°), aktiviteler', MUHATAP_SAYFA.length, 'MuhatapMenu', 'users', 'amber'],
  ['Bankacılık İşlemleri', 'Çekler, ödemeler, banka mutabakatı', 0, null, 'banknote'],
  ['Stok', 'Stok durumu, değerleme, hareketler, seri / parti', 0, null, 'package'],
  ['Üretim', 'Ürün ağacı, üretim siparişleri', 0, null, 'factory'],
  ['MİP', 'Malzeme ihtiyaç planlaması', 0, null, 'calendar-cog'],
  ['Hizmet', 'Servis çağrıları, servis sözleşmeleri', 0, null, 'wrench'],
  ['İnsan Kaynakları', 'Çalışanlar, devamsızlık', 0, null, 'id-card'],
];
{
  z = 0;
  const v = [
    // Gradyanli karsilama alani; KPI kartlari altina, bandin hemen bitimine oturur
    gradyan('imgHero', 0, 0, 1920, 196, MODUL.finans.gradyan),
    ...ikonKutu('logo', 80, 44, 40, 'chart-column', 'mavi'),
    yazi('txtUygulama', 130, 46, 900, 40, [['SAP Business One', 13, '#FFFFFF', true], ['   ·   Analitik Portal', 13, '#DBEAFE']]),
    durumKart('crdSonYenileme', 1500, 50, 360, 36, 'SonYenileme', 'Son Yenileme', '#E0F2FE', 10),
    yazi('txtKarsilama', 80, 96, 1200, 56, [['Hoş geldiniz', 28, '#FFFFFF', true]]),
    yazi('txtKarsilamaAlt', 80, 148, 1400, 34, [['Şirketin finansal görünümü (tüm dönem) ve SAP Business One modüllerine göre gruplanmış raporlar.', 12, '#E0F2FE']]),
  ];
  // Ozet KPI seridi: finans, satis ve cari bir arada
  [['Net Satışlar', 'Finansal Ölçüler', 'Net satışlar', 'circle-dollar-sign', 'mavi'],
    ['Dönem Net Kârı', 'Finansal Ölçüler', 'Dönem net kârı', 'trending-up', 'turkuaz'],
    ['Toplam Aktif', 'Finansal Ölçüler', 'Toplam aktif', 'building-2', 'mor'],
    ['Ticari Alacak', 'Hareket', 'Ticari alacak (120)', 'wallet', 'amber']]
    .forEach(([m, T, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 80 + i * 444, 212, 428, 110, T, m, e, ad, ton)));
  v.push(yazi('txtModuller', 80, 350, 600, 36, [['Modüller', 16, C.baslik, true]]));
  const kw = 336, kh = 196, bx = 20, by = 20, x0 = 80, y0 = 396;
  MODULLER.forEach(([ad, aciklama, sayi, hedef, ikonAd, ton = 'mavi'], i) => {
    const x = x0 + (i % 5) * (kw + bx), y = y0 + Math.floor(i / 5) * (kh + by);
    const etkin = !!hedef;
    const k = `M${i}`;
    v.push(sekil(`shpKart${k}`, x, y, kw, kh, C.kart, { cizgi: etkin ? TON[ton][0] : C.cizgi, kose: 16, golge: etkin }));
    if (etkin) v.push(sekil(`shpUst${k}`, x + 1, y + 1, kw - 2, 6, TON[ton][0], { kose: 3 }));
    v.push(...ikonKutu(`ikn${k}`, x + 22, y + 22, 52, ikonAd, etkin ? ton : 'gri'));
    if (etkin) {
      v.push(sekil(`shpRozet${k}`, x + kw - 110, y + 32, 88, 26, '#ECFDF5', { kose: 13 }));
      v.push(yazi(`txtRozet${k}`, x + kw - 110, y + 33, 88, 24, [['Etkin', 9, '#047857', true]], 'center'));
    }
    v.push(yazi(`txtAd${k}`, x + 18, y + 88, kw - 36, 36, [[ad, 15, etkin ? C.baslik : C.soluk, true]]));
    v.push(yazi(`txtAciklama${k}`, x + 18, y + 120, kw - 36, 44, [[aciklama, 10, C.soluk]]));
    v.push(yazi(`txtSayi${k}`, x + 18, y + 160, kw - 36, 28, [[etkin ? `${sayi} rapor  ›` : 'Hazırlanıyor', 10, etkin ? C.vurgu : C.acik, etkin]]));
    if (etkin) v.push(gezinti(`btnModul${k}`, x, y, kw, kh, hedef, `${ad} raporlarını aç`));
  });
  v.push(yazi('txtAltBilgi', 80, 1030, 1760, 30, [['Demo veritabanı: SAP Business One tabloları. Muhatap, personel ve hesap adları maskelenmiştir.  ·  İkonlar: Lucide (ISC lisansı)', 9, C.acik]]));
  sayfa('AnaMenu', 'Ana Menü', v);
}

// ---------- 2) Modul menuleri (Finansallar, Satis ve Satinalma): gradyanli baslik, rapor kartlari, ozet KPI + grafik
// raporlar: [sayfa, ad, aciklama, etiket, ikon, ton];  kpilar: [tablo, olcu, etiket, ikon, ton];  grafik: (v) => gorsel
const modulMenu = ({ modul, ikonAd, altBaslik, raporlar, ozetBaslik, kpilar, grafik: grafikUret }) => {
  z = 0;
  const v = [
    gradyan('imgHero', 0, 0, 1920, 190, modul.gradyan),
    yazi('txtGeriAna', 80, 30, 300, 36, [['‹  Ana Menü', 12, '#E0F2FE']]),
    gezinti('btnGeriAna', 80, 30, 160, 36, 'AnaMenu', 'Ana menüye dön'),
    sekil('shpBaslikZemin', 80, 84, 72, 72, '#FFFFFF', { kose: 16, saydam: 0 }),
    ikon('iknBaslik', 98, 102, 36, ikonAd, modul.koyu),
    yazi('txtBaslik', 172, 78, 1200, 50, [[modul.ad, 28, '#FFFFFF', true]]),
    yazi('txtBaslikAlt', 172, 124, 1200, 30, [[`${altBaslik}  ·  ${raporlar.length} rapor`, 12, '#E0F2FE']]),
  ];
  const bx = 16, x0 = 80, kh = 250, y0 = 212;
  const kw = Math.min(428, Math.floor((1760 - (raporlar.length - 1) * bx) / raporlar.length));
  raporlar.forEach(([hedef, ad, aciklama, etiket, ikonAdi, ton], i) => {
    const x = x0 + i * (kw + bx), y = y0;
    v.push(sekil(`shpRapor${i}`, x, y, kw, kh, C.kart, { cizgi: C.cizgi, kose: 16, golge: true }));
    v.push(sekil(`shpRaporUst${i}`, x + 1, y + 1, kw - 2, 6, TON[ton][0], { kose: 3 }));
    v.push(...ikonKutu(`ikn${i}`, x + 24, y + 26, 56, ikonAdi, ton));
    v.push(sekil(`shpEtiket${i}`, x + kw - 124, y + 38, 104, 28, TON[ton][1], { kose: 14 }));
    v.push(yazi(`txtEtiket${i}`, x + kw - 124, y + 40, 104, 26, [[etiket, 9, TON[ton][0], true]], 'center'));
    v.push(yazi(`txtRaporAd${i}`, x + 20, y + 100, kw - 40, 40, [[ad, 18, C.baslik, true]]));
    v.push(yazi(`txtRaporAciklama${i}`, x + 20, y + 140, kw - 40, 64, [[aciklama, 11, C.soluk]]));
    v.push(yazi(`txtAc${i}`, x + 20, y + 206, kw - 40, 30, [['Raporu aç  ›', 11, TON[ton][0], true]]));
    v.push(gezinti(`btnRapor${i}`, x, y, kw, kh, hedef, `${ad} raporunu aç`));
  });
  v.push(yazi('txtOzet', 80, 496, 900, 36, [[ozetBaslik, 16, C.baslik, true]]));
  kpilar.forEach(([T, m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 80 + i * 444, 540, 428, 110, T, m, e, ad, ton)));
  v.push(grafikUret());
  sayfa(modul.menu, modul.ad, v);
};

const FINANS_RAPOR = [
  ['Mizan', 'Mizan', 'Hesap planı hiyerarşisinde devir, borç, alacak ve kapanış bakiyesi; para birimi kolonu.', 'Muhasebe', 'scale', 'mavi'],
  ['Bilanco', 'Bilanço', 'Aktif = pasif; karşılaştırma dönemi, fark, sapma; cari oran ve borç / özkaynak.', 'Finansal', 'layers', 'mor'],
  ['GelirTablosu', 'Gelir Tablosu', 'Net satışlardan dönem net kârına; kâr marjları ve aylık trend.', 'Finansal', 'trending-up', 'turkuaz'],
  ['CariEkstre', 'Cari Ekstre', 'Muhatap bazında devir, hareketler ve yürüyen bakiye.', 'Muhataplar', 'file-text', 'amber'],
  ['Yaslandirma', 'Yaşlandırma', 'Açık alacak ve borçların vade gecikmesine göre dağılımı; riskli müşteriler.', 'Risk', 'hourglass', 'gul'],
];
modulMenu({
  modul: MODUL.finans, ikonAd: 'landmark', altBaslik: 'Muhasebe, finansal tablolar ve cari hesaplar', raporlar: FINANS_RAPOR,
  ozetBaslik: 'Finansal özet  ·  tüm dönem',
  kpilar: [['Finansal Ölçüler', 'Net Satışlar', 'Net satışlar', 'circle-dollar-sign', 'mavi'], ['Finansal Ölçüler', 'Brüt Kâr Marjı', 'Brüt kâr marjı', 'percent', 'turkuaz'],
    ['Finansal Ölçüler', 'Dönem Net Kârı', 'Dönem net kârı', 'trending-up', 'turkuaz'], ['Finansal Ölçüler', 'Cari Oran', 'Cari oran', 'scale', 'mor']],
  grafik: () => birlesikGrafik('cmbAylikSatis', 80, 670, 1760, 380, 'Aylık net satış ve dönem net kârı', kol('Tarih', 'Dönem'),
    [olc('Finansal Ölçüler', 'Net Satışlar', 'Net satışlar')], [olc('Finansal Ölçüler', 'Dönem Net Kârı', 'Dönem net kârı')],
    { sira: kol('Tarih', 'Dönem'), renkler: ['#2563EB', '#14B8A6'] }),
});

const SATIS_RAPOR = [
  ['SatisAnalizi', 'Satış Analizi', 'Net satış, brüt kâr ve marj; müşteri, satış elemanı ve kalem grubu kırılımı; 600 hesabı ile mutabakat.', 'Satış', 'badge-percent', 'turkuaz'],
  ['SatinalmaAnalizi', 'Satınalma Analizi', 'Sipariş → mal girişi → fatura akışı, açık siparişler, tedarikçiler; muhasebe ile mutabakat.', 'Satınalma', 'truck', 'mavi'],
];
modulMenu({
  modul: MODUL.satis, ikonAd: 'shopping-cart', altBaslik: 'Satış ve satınalma belgeleri, muhasebeyle bağlantılı', raporlar: SATIS_RAPOR,
  ozetBaslik: 'Satış ve satınalma özeti  ·  tüm dönem',
  kpilar: [[SBT, 'Net Satış', 'Net satış (faturalar)', 'circle-dollar-sign', 'turkuaz'], [SBT, 'Satış Brüt Kâr Marjı', 'Brüt kâr marjı', 'percent', 'mor'],
    [ABT, 'Alış Faturası Tutarı', 'Alış faturaları', 'receipt', 'mavi'], [ABT, 'Açık Satınalma Siparişi', 'Açık satınalma siparişi', 'clipboard-list', 'amber']],
  grafik: () => alanGrafik('arAylik', 80, 670, 1760, 380, 'Aylık satış ve alış faturaları', kol('Tarih', 'Dönem'),
    [olc(SBT, 'Net Satış', 'Net satış'), olc(ABT, 'Alış Faturası Tutarı', 'Alış faturası')], { sira: kol('Tarih', 'Dönem'), renkler: ['#0D9488', '#2563EB'] }),
});

// ---------- 3) Mizan
{
  z = 0;
  const v = [...ustBant('Mizan', 'Mizan', 'Hesap planı hiyerarşisi (LV 1 → LV 7)  ·  satırları genişletmek için + işaretine tıklayın'), ...filtreSerit()];
  [['Devir Bakiye', 'Devir', 'book-open', 'gri'], ['Borç', 'Borç', 'trending-up', 'mavi'], ['Alacak', 'Alacak', 'trending-down', 'gul'],
    ['Kapanış Bakiye', 'Kapanış bakiyesi', 'wallet', 'turkuaz'], ['Fiş Sayısı', 'Fiş sayısı', 'receipt', 'amber']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, 'Hareket', m, e, ad, ton)));
  v.push(matris('mtxMizan', 20, 338, 1240, 722, 'Mizan',
    LV.map(n => kol('Hesap', `LV ${n}`, `Seviye ${n}`)),
    [olc('Hareket', 'Devir Bakiye', 'Devir'), olc('Hareket', 'Borç'), olc('Hareket', 'Alacak'), olc('Hareket', 'Kapanış Bakiye', 'Kapanış Bakiyesi'),
      olc('Hareket', 'Mizan PB', 'PB')]));
  v.push(sutun('colAylik', 1276, 338, 624, 350, 'Aylık borç ve alacak', kol('Tarih', 'Dönem'),
    [olc('Hareket', 'Borç'), olc('Hareket', 'Alacak')], { sira: kol('Tarih', 'Dönem'), renkler: ['#2563EB', '#E11D48'] }));
  v.push(cubuk('barSinif', 1276, 704, 624, 356, 'Hesap sınıfına göre kapanış bakiyesi', kol('Hesap', 'LV 2', 'Hesap sınıfı'),
    [olc('Hareket', 'Kapanış Bakiye', 'Kapanış bakiyesi')], { sira: kol('Hesap', 'LV 2'), etiket: true }));
  sayfa('Mizan', 'Mizan', v);
}

// ---------- 4) Bilanco
const finansKolonlar = baslik => [kol('Finansal Satır', 'Satır', baslik), olc('Finansal Ölçüler', 'Rapor Dönemi'), olc('Finansal Ölçüler', 'Karşılaştırma Dönemi'),
  olc('Finansal Ölçüler', 'Fark'), olc('Finansal Ölçüler', 'Sapma %')];
const karsilastirmaDilim = ['slcKarsilastirma', kol('Karşılaştırma Tarihi', 'Tarih'), 'Karşılaştırma dönemi', { mod: 'Between', w: 420 }];
const kapanisDilim = ['slcKapanis', kol('Kapanış Fişleri', 'Seçim'), 'Kapanış fişleri', { tekSecim: true, w: 200 }];
{
  z = 0;
  const v = [...ustBant('Bilanco', 'Bilanço', 'Bitiş tarihine kadar kümülatif bakiye  ·  pasif hesaplar alacak bakiyesiyle pozitif gösterilir'),
    ...filtreSerit([karsilastirmaDilim, kapanisDilim])];
  [['Toplam Aktif', 'Toplam aktif', 'building-2', 'mavi'], ['Toplam Pasif', 'Toplam pasif', 'layers', 'mor'],
    ['Özkaynaklar', 'Özkaynaklar', 'landmark', 'turkuaz'], ['Cari Oran', 'Cari oran', 'scale', 'amber'], ['Borç / Özkaynak', 'Borç / özkaynak', 'percent', 'gul']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, 'Finansal Ölçüler', m, e, ad, ton)));
  v.push(durumKart('crdDonem', 20, 330, 1400, 30, 'Finansal Ölçüler', 'Rapor Dönemi Metni', C.soluk, 10));
  v.push(tablo('tblAktif', 20, 364, 700, 696, 'Aktif (Varlıklar)', finansKolonlar('Hesap'),
    { filtreler: [filtre('fAktif', 'Finansal Satır', 'Bölüm', ['Aktif'])], sira: kol('Finansal Satır', 'Satır') }));
  v.push(tablo('tblPasif', 732, 364, 700, 696, 'Pasif (Kaynaklar)', finansKolonlar('Hesap'),
    { filtreler: [filtre('fPasif', 'Finansal Satır', 'Bölüm', ['Pasif'])], sira: kol('Finansal Satır', 'Satır') }));
  const grupFiltre = (ad, bolum) => [filtre(`${ad}Bolum`, 'Finansal Satır', 'Bölüm', [bolum]), filtre(`${ad}Tur`, 'Finansal Satır', 'Tür', ['Grup'])];
  v.push(cubuk('barAktif', 1444, 364, 456, 340, 'Aktif dağılımı (hesap grubu)', kol('Finansal Satır', 'Satır', 'Grup'),
    [olc('Finansal Ölçüler', 'Rapor Dönemi', 'Tutar')], { filtreler: grupFiltre('fBarAktif', 'Aktif'), sira: kol('Finansal Satır', 'Satır'), renkler: ['#2563EB'] }));
  v.push(cubuk('barPasif', 1444, 720, 456, 340, 'Pasif dağılımı (hesap grubu)', kol('Finansal Satır', 'Satır', 'Grup'),
    [olc('Finansal Ölçüler', 'Rapor Dönemi', 'Tutar')], { filtreler: grupFiltre('fBarPasif', 'Pasif'), sira: kol('Finansal Satır', 'Satır'), renkler: ['#7C3AED'] }));
  sayfa('Bilanco', 'Bilanço', v);
}

// ---------- 5) Gelir tablosu
{
  z = 0;
  const v = [...ustBant('GelirTablosu', 'Gelir Tablosu', 'Seçili dönemin hareketi  ·  7/A maliyet hesapları ilgili 6\'lı hesaba yansıtılır  ·  gelirler pozitif'),
    ...filtreSerit([karsilastirmaDilim, kapanisDilim])];
  [['Net Satışlar', 'Net satışlar', 'circle-dollar-sign', 'mavi'], ['Brüt Satış Kârı', 'Brüt satış kârı', 'chart-column', 'turkuaz'],
    ['Faaliyet Kârı', 'Faaliyet kârı', 'chart-pie', 'mor'], ['Dönem Net Kârı', 'Dönem net kârı', 'trending-up', 'turkuaz'], ['Net Kâr Marjı', 'Net kâr marjı', 'percent', 'amber']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, 'Finansal Ölçüler', m, e, ad, ton)));
  v.push(durumKart('crdDonem', 20, 330, 1400, 30, 'Finansal Ölçüler', 'Rapor Dönemi Metni', C.soluk, 10));
  v.push(tablo('tblGelir', 20, 364, 1000, 696, 'Gelir Tablosu', finansKolonlar('Kalem'),
    { filtreler: [filtre('fGelir', 'Finansal Satır', 'Rapor', ['Gelir Tablosu'])], sira: kol('Finansal Satır', 'Satır') }));
  v.push(sutun('colTrend', 1036, 364, 864, 340, 'Aylık net satış ve dönem net kârı', kol('Tarih', 'Dönem'),
    [olc('Finansal Ölçüler', 'Net Satışlar', 'Net satışlar'), olc('Finansal Ölçüler', 'Dönem Net Kârı', 'Dönem net kârı')], { sira: kol('Tarih', 'Dönem') }));
  v.push(cubuk('barGruplar', 1036, 720, 864, 340, 'Gelir tablosu grupları (dönem)', kol('Finansal Satır', 'Satır', 'Grup'),
    [olc('Finansal Ölçüler', 'Rapor Dönemi', 'Tutar')], {
      filtreler: [filtre('fGrupRapor', 'Finansal Satır', 'Rapor', ['Gelir Tablosu']), filtre('fGrupTur', 'Finansal Satır', 'Tür', ['Grup'])],
      sira: kol('Finansal Satır', 'Satır'), etiket: true, renkler: ['#14B8A6'],
    }));
  sayfa('GelirTablosu', 'Gelir Tablosu', v);
}

// ---------- 6) Cari ekstre
{
  z = 0;
  const v = [...ustBant('CariEkstre', 'Cari Ekstre', 'Muhatap seçin (seçim yoksa ilk cari gösterilir)  ·  bakiye: dönem öncesi devir + satıra kadar hareketler'),
    ...filtreSerit([['slcMuhatap', kol('Muhatap', 'Muhatap'), 'Muhatap (kod veya ad yazın)', { w: 480, tekSecim: true }],['slcMuhatapTuru', kol('Muhatap', 'MuhatapTuru'), 'Muhatap türü', { w: 200 }]])];
  [['Ekstre Devir', 'Devir', 'book-open', 'gri'], ['Ekstre Borç', 'Borç', 'trending-up', 'mavi'], ['Ekstre Alacak', 'Alacak', 'trending-down', 'gul'],
    ['Ekstre Kapanış', 'Bakiye', 'wallet', 'turkuaz']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 475, 212, 459, 110, 'Hareket', m, e, ad, ton)));
  v.push(durumKart('crdEkstreCari', 20, 330, 1240, 30, 'Hareket', 'Ekstre Başlık', C.vurgu, 11));
  v.push(sutun('colAylik', 1276, 338, 624, 350, 'Aylık borç ve alacak (gösterilen cari)', kol('Tarih', 'Dönem'),
    [olc('Hareket', 'Ekstre Borç', 'Borç'), olc('Hareket', 'Ekstre Alacak', 'Alacak')], { sira: kol('Tarih', 'Dönem'), renkler: ['#2563EB', '#E11D48'] }));
  v.push(cubuk('barMuhatap', 1276, 704, 624, 356, 'Bakiyeye göre muhataplar', kol('Muhatap', 'MuhatapAdi', 'Muhatap'),
    [olc('Hareket', 'Kapanış Bakiye', 'Bakiye')], { sira: { ...olc('Hareket', 'Kapanış Bakiye'), yon: 'Descending' }, renkler: ['#0D9488'] }));
  v.push(tablo('tblEkstre', 20, 366, 1240, 694, 'Hareketler', [
    kol('Hareket', 'FisTarihi', 'Tarih'), kol('Hareket', 'FisNo', 'Fiş No'), kol('Hareket', 'SatirNo', 'Satır'), kol('Hareket', 'IslemTuruAdi', 'İşlem Türü'),
    kol('Hareket', 'BelgeNo', 'Belge No'), kol('Hareket', 'Aciklama', 'Açıklama'), kol('Hareket', 'VadeTarihi', 'Vade'),
    olc('Hareket', 'Ekstre Borç', 'Borç'), olc('Hareket', 'Ekstre Alacak', 'Alacak'), olc('Hareket', 'Ekstre Bakiye', 'Bakiye'),
    olc('Hareket', 'Ekstre PB', 'PB'), olc('Hareket', 'İşlem PB', 'İşlem PB'), olc('Hareket', 'Ekstre Döviz Tutar', 'Döviz Tutarı')],
  { toplam: false, sira: kol('Hareket', 'FisTarihi') }));
  // Sayfadaki her gorsel yalniz muhatap satirlarini gorur (yevmiyenin cari olmayan ~%95'i disarida)
  sayfa('CariEkstre', 'Cari Ekstre', v, { filtreler: [filtreDolu('fMuhatapSatiri', 'Hareket', 'MuhatapKey')] });
}

// Capraz matris: satir x kolon (ornek: muhatap x vade araligi)
const capraz = (name, x, y, w, h, baslik, satir, kolon, deger, { sira } = {}) => kap(name, x, y, w, h, {
  visualType: 'pivotTable',
  query: { queryState: { Rows: { projections: [{ ...satir, active: true }] }, Columns: { projections: [{ ...kolon, active: true }] }, Values: { projections: [deger] } },
    ...(sira ? siralama(sira, 'Descending') : {}) },
  objects: {
    ...TABLO_STIL,
    rowHeaders: [{ properties: { fontColor: renk(C.yazi), fontSize: lit('10D') } }],
    subTotals: [{ properties: { rowSubtotals: lit('true'), columnSubtotals: lit('true') } }],
  },
  visualContainerObjects: cerceve(baslik),
});

// ---------- 7) Yaslandirma
{
  z = 0;
  const VADE_RENK = [['Vadesi gelmemiş', '#10B981'], ['0-30 gün', '#84CC16'], ['31-60 gün', '#FACC15'], ['61-90 gün', '#F59E0B'],
    ['91-120 gün', '#F97316'], ['121-150 gün', '#EF4444'], ['150+ gün', '#991B1B']];
  const vade = kol('Vade Aralığı', 'Aralık', 'Vade aralığı');
  const v = [...ustBant('Yaslandirma', 'Yaşlandırma', 'Cari bakiyelerin vade gecikmesine göre dağılımı  ·  yaşlandırma tarihi: dönem filtresinin son günü'),
    ...filtreSerit([['slcYontem', kol('Yaşlandırma Yöntemi', 'Yöntem'), 'Yöntem', { w: 180, tekSecim: true }],
      // Eklentideki "mutabakat hesabi" secenegi: varsayilan ticari hesaplar (120 alicilar, 320 saticilar).
      // Avans (340/159) ve diger hesaplar eklenebilir; eklenmezse musteri bakiyesi avanslarla eksiye doner.
      ['slcKontrolHesap', kol('Hareket', 'AnaHesapKodu'), 'Kontrol hesabı', { w: 180, secili: ['120', '320'] }],
      ['slcMuhatapTuru', kol('Muhatap', 'MuhatapTuru'), 'Muhatap türü', { w: 160 }], ['slcMuhatap', kol('Muhatap', 'Muhatap'), 'Muhatap', { w: 240 }]],
    { tarihBaslik: 'Yaşlandırma tarihi (bitiş günü)' })];
  [['Açık Alacak', 'Açık alacak (müşteri)', 'wallet', 'turkuaz'], ['Vadesi Geçmiş Alacak', 'Vadesi geçmiş alacak', 'triangle-alert', 'gul'],
    ['Vadesi Geçmiş Oranı', 'Vadesi geçmiş oranı', 'percent', 'amber'], ['Ortalama Gecikme Gün', 'Ort. gecikme (gün, tutar ağırlıklı)', 'clock', 'mor'],
    ['Açık Borç', 'Açık borç (tedarikçi)', 'credit-card', 'mavi']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, 'Hareket', m, e, ad, ton)));
  v.push(durumKart('crdYaslandirmaBilgi', 20, 330, 1880, 30, 'Hareket', 'Yaşlandırma Bilgisi', C.soluk, 10));
  v.push(sutun('colVade', 20, 366, 1100, 330, 'Vade aralığına göre açık alacak ve borç', vade,
    [olc('Hareket', 'Açık Alacak', 'Açık alacak'), olc('Hareket', 'Açık Borç', 'Açık borç')], { sira: vade, etiket: true, renkler: ['#0D9488', '#2563EB'] }));
  v.push(halka('dnVadeAlacak', 1136, 366, 764, 330, 'Alacakların vade dağılımı', vade, olc('Hareket', 'Açık Alacak', 'Açık alacak'), { renkler: VADE_RENK }));
  v.push(cubuk('barGecikmis', 20, 712, 620, 348, 'Vadesi geçmiş alacakta ilk 10 müşteri', kol('Muhatap', 'Muhatap'),
    [olc('Hareket', 'Vadesi Geçmiş Alacak İlk 10', 'Vadesi geçmiş')], { sira: { ...olc('Hareket', 'Vadesi Geçmiş Alacak İlk 10'), yon: 'Descending' }, etiket: true, renkler: ['#E11D48'] }));
  v.push(capraz('mtxYaslandirma', 656, 712, 1244, 348, 'Muhatap bazında yaşlandırma (bakiye, borç +)', kol('Muhatap', 'Muhatap'), vade,
    olc('Hareket', 'Yaşlandırma Tutarı', 'Bakiye'), { sira: olc('Hareket', 'Yaşlandırma Tutarı') }));
  sayfa('Yaslandirma', 'Yaşlandırma', v, { filtreler: [filtreDolu('fMuhatapSatiri', 'Hareket', 'MuhatapKey')] });
}

// ---------- 8) Satis analizi
{
  z = 0;
  const v = [...ustBant('SatisAnalizi', 'Satış Analizi', 'Faturalar − iadeler, KDV hariç, belge altı iskonto dağıtılmış  ·  marj: stok maliyeti olan satırlardan', MODUL.satis),
    ...filtreSerit([['slcSatisElemani', kol('Satış Elemanı', 'SatisElemani'), 'Satış elemanı', { w: 260 }], ['slcKalemGrubu', kol('Kalem', 'KalemGrubu'), 'Kalem grubu', { w: 300 }]])];
  [['Net Satış', 'Net satış (iskonto sonrası)', 'circle-dollar-sign', 'turkuaz'], ['Satış Brüt Kâr Marjı', 'Brüt kâr marjı (maliyetli satırlar)', 'percent', 'mor'],
    ['Maliyet Kapsamı', 'Maliyet kapsamı', 'scale', 'mavi'], ['Satış Fatura Adedi', 'Fatura adedi', 'receipt', 'amber'],
    ['Açık Satış Siparişi', 'Açık satış siparişi', 'clipboard-list', 'gul']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, SBT, m, e, ad, ton)));
  v.push(birlesikGrafik('cmbAylik', 20, 338, 1100, 342, 'Aylık net satış ve brüt kâr marjı', kol('Tarih', 'Dönem'),
    [olc(SBT, 'Net Satış', 'Net satış')], [olc(SBT, 'Satış Brüt Kâr Marjı', 'Brüt kâr marjı')],
    { sira: kol('Tarih', 'Dönem'), renkler: ['#0D9488', '#7C3AED'] }));
  v.push(halka('dnSatisElemani', 1136, 338, 764, 342, 'Satış elemanına göre net satış', kol('Satış Elemanı', 'SatisElemani', 'Satış elemanı'), olc(SBT, 'Net Satış', 'Net satış')));
  v.push(cubuk('barMusteri', 20, 696, 620, 364, 'En çok satış yapılan 10 müşteri', kol('Muhatap', 'Muhatap'),
    [olc(SBT, 'Net Satış İlk 10', 'Net satış')], { sira: { ...olc(SBT, 'Net Satış İlk 10'), yon: 'Descending' }, etiket: true, renkler: ['#0D9488'] }));
  v.push(agacHarita('tmKalemGrubu', 656, 696, 620, 364, 'Kalem grubuna göre net satış', kol('Kalem', 'KalemGrubu', 'Kalem grubu'), olc(SBT, 'Net Satış', 'Net satış')));
  v.push(tablo('tblMutabakat', 1292, 696, 608, 364, 'Muhasebe mutabakatı (gelir hesabı; firma + dönem)', [
    kol(SBT, 'AnaHesapKodu', 'Hesap'), olc(SBT, 'Net Satış', 'Belge'), olc(SBT, 'Satış Muhasebe Tutarı', 'Muhasebe'), olc(SBT, 'Satış Mutabakat Farkı', 'Fark')],
  { toplam: true, sira: kol(SBT, 'AnaHesapKodu') }));
  sayfa('SatisAnalizi', 'Satış Analizi', v);
}

// ---------- 9) Satinalma analizi
{
  z = 0;
  const v = [...ustBant('SatinalmaAnalizi', 'Satınalma Analizi', 'Sipariş → mal girişi → fatura  ·  KDV hariç satır tutarları  ·  açık sipariş: teslim alınmamış kısım', MODUL.satis),
    ...filtreSerit([['slcKalemGrubu', kol('Kalem', 'KalemGrubu'), 'Kalem grubu', { w: 300 }], ['slcTedarikci', kol('Muhatap', 'Muhatap'), 'Tedarikçi (kod veya ad yazın)', { w: 420 }]])];
  [['Satınalma Siparişi Tutarı', 'Sipariş', 'clipboard-list', 'mavi'], ['Mal Girişi Tutarı', 'Mal girişi', 'package-check', 'turkuaz'],
    ['Alış Faturası Tutarı', 'Alış faturası', 'receipt', 'mor'], ['Açık Satınalma Siparişi', 'Açık sipariş', 'hourglass', 'amber'],
    ['Sipariş Karşılama Oranı', 'Sipariş karşılama oranı', 'circle-check', 'gul']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, ABT, m, e, ad, ton)));
  v.push(huni('fnAkis', 20, 338, 620, 342, 'Satınalma akışı: sipariş → mal girişi → fatura', kol(ABT, 'BelgeTuru', 'Belge türü'),
    olc(ABT, 'Satınalma Tutarı', 'Tutar'), { sira: kol(ABT, 'BelgeTuru') }));
  v.push(alanGrafik('arAylik', 656, 338, 1244, 342, 'Aylık sipariş, mal girişi ve fatura', kol('Tarih', 'Dönem'),
    [olc(ABT, 'Satınalma Siparişi Tutarı', 'Sipariş'), olc(ABT, 'Mal Girişi Tutarı', 'Mal girişi'), olc(ABT, 'Alış Faturası Tutarı', 'Fatura')],
    { sira: kol('Tarih', 'Dönem'), renkler: ['#2563EB', '#14B8A6', '#7C3AED'] }));
  v.push(cubuk('barTedarikci', 20, 696, 620, 364, 'En çok alım yapılan 10 tedarikçi', kol('Muhatap', 'Muhatap'),
    [olc(ABT, 'Alış Faturası İlk 10', 'Alış faturası')], { sira: { ...olc(ABT, 'Alış Faturası İlk 10'), yon: 'Descending' }, etiket: true, renkler: ['#2563EB'] }));
  v.push(agacHarita('tmKalemGrubu', 656, 696, 620, 364, 'Kalem grubuna göre alış faturası', kol('Kalem', 'KalemGrubu', 'Kalem grubu'), olc(ABT, 'Alış Faturası Tutarı', 'Alış faturası')));
  v.push(tablo('tblMutabakat', 1292, 696, 608, 364, 'Muhasebe mutabakatı (hesap; firma + dönem)', [
    kol(ABT, 'AnaHesapKodu', 'Hesap'), olc(ABT, 'Alış Faturası Tutarı', 'Belge'), olc(ABT, 'Alış Muhasebe Tutarı', 'Muhasebe'), olc(ABT, 'Alış Mutabakat Farkı', 'Fark')],
  { toplam: true, sira: kol(ABT, 'AnaHesapKodu') }));
  sayfa('SatinalmaAnalizi', 'Satınalma Analizi', v);
}

// ---------- 10) Satis firsatlari: menu + iki rapor
const FIRSAT_RAPOR = [
  ['FirsatHuni', 'Satış Hunisi', 'Aşamalar arası dönüşüm, açık fırsatlar, ağırlıklı beklenen gelir ve beklenen kapanış ayları.', 'Huni', 'filter', 'mor'],
  ['FirsatPerformans', 'Fırsat Performansı', 'Kazanılan / kaybedilen, kazanma oranı, satış elemanı ve kaynak; fırsattan siparişe finans bağı.', 'Performans', 'trophy', 'turkuaz'],
];
modulMenu({
  modul: MODUL.firsat, ikonAd: 'target', altBaslik: 'Fırsat yönetimi (OOPR / OPR1), satış siparişleriyle bağlantılı', raporlar: FIRSAT_RAPOR,
  ozetBaslik: 'Fırsat özeti  ·  tüm dönem',
  kpilar: [[FRT, 'Açık Fırsat Tutarı', 'Açık fırsat tutarı', 'target', 'mor'], [FRT, 'Ağırlıklı Beklenen Gelir', 'Ağırlıklı beklenen gelir', 'scale', 'turkuaz'],
    [FRT, 'Kazanma Oranı', 'Kazanma oranı', 'trophy', 'amber'], [FRT, 'Ortalama Satış Döngüsü', 'Ort. satış döngüsü (gün)', 'clock', 'mavi']],
  grafik: () => birlesikGrafik('cmbAylik', 80, 670, 1760, 380, 'Aylık kazanılan tutar ve kazanma oranı', kol('Tarih', 'Dönem'),
    [olc(FRT, 'Kazanılan Tutar', 'Kazanılan tutar')], [olc(FRT, 'Kazanma Oranı', 'Kazanma oranı')], { sira: kol('Tarih', 'Dönem'), renkler: ['#7C3AED', '#F59E0B'] }),
});

const firsatFiltre = () => filtreSerit([['slcSatisElemani', kol('Satış Elemanı', 'SatisElemani'), 'Satış elemanı', { w: 260 }],
  ['slcKaynak', kol(FRT, 'Kaynak'), 'Kaynak', { w: 220 }], ['slcSektor', kol(FRT, 'Sektor'), 'Sektör', { w: 220 }]],
{ tarihBaslik: 'Kapanış / beklenen kapanış' });

{
  z = 0;
  const v = [...ustBant('FirsatHuni', 'Satış Hunisi', 'Açık fırsatlar beklenen kapanış ayına, kapanmışlar kapanış ayına göre  ·  ağırlıklı gelir = tutar × aşama %', MODUL.firsat),
    ...firsatFiltre()];
  [['Açık Fırsat Tutarı', 'Açık fırsat tutarı', 'target', 'mor'], ['Ağırlıklı Beklenen Gelir', 'Ağırlıklı beklenen gelir', 'scale', 'turkuaz'],
    ['Açık Fırsat Sayısı', 'Açık fırsat', 'layers', 'mavi'], ['Kazanma Oranı', 'Kazanma oranı', 'trophy', 'amber'],
    ['Ortalama Satış Döngüsü', 'Ort. satış döngüsü (gün)', 'clock', 'gul']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, FRT, m, e, ad, ton)));
  v.push(huni('fnAsama', 20, 338, 620, 342, 'Dönüşüm hunisi: aşamaya ulaşan fırsat', kol(FAT, 'Asama', 'Aşama'),
    olc(FAT, 'Aşamaya Ulaşan Fırsat', 'Fırsat'), { sira: kol(FAT, 'Asama') }));
  v.push(birlesikGrafik('cmbBeklenen', 656, 338, 1244, 342, 'Aylık açık fırsat ve ağırlıklı beklenen gelir', kol('Tarih', 'Dönem'),
    [olc(FRT, 'Açık Fırsat Tutarı', 'Açık fırsat')], [olc(FRT, 'Ağırlıklı Beklenen Gelir', 'Ağırlıklı beklenen gelir')],
    { sira: kol('Tarih', 'Dönem'), renkler: ['#C4B5FD', '#7C3AED'] }));
  v.push(cubuk('barAsama', 20, 696, 620, 364, 'Açık fırsatlar: aşamaya göre', kol(FRT, 'Asama', 'Aşama'),
    [olc(FRT, 'Açık Fırsat Tutarı', 'Tutar'), olc(FRT, 'Ağırlıklı Beklenen Gelir', 'Ağırlıklı')], { sira: kol(FRT, 'Asama'), renkler: ['#C4B5FD', '#7C3AED'] }));
  v.push(tablo('tblAcik', 656, 696, 1244, 364, 'Açık fırsatlar (beklenen kapanışa göre)', [
    kol(FRT, 'FirsatNo', 'No'), kol(FRT, 'FirsatAdi', 'Fırsat'), kol('Muhatap', 'Muhatap'), kol('Satış Elemanı', 'SatisElemani', 'Satış elemanı'),
    kol(FRT, 'Asama', 'Aşama'), kol(FRT, 'BeklenenKapanis', 'Beklenen kapanış'), olc(FRT, 'Açık Fırsat Tutarı', 'Tutar'),
    olc(FRT, 'Ağırlıklı Beklenen Gelir', 'Ağırlıklı')], { toplam: true, sira: kol(FRT, 'BeklenenKapanis') }));
  sayfa('FirsatHuni', 'Satış Hunisi', v);
}

{
  z = 0;
  const v = [...ustBant('FirsatPerformans', 'Fırsat Performansı', 'Kapanan fırsatlar: kazanma oranı adet bazında  ·  finans bağı: kazanılan fırsatın satış siparişi (OPR1 → ORDR)', MODUL.firsat),
    ...firsatFiltre()];
  [['Kazanılan Tutar', 'Kazanılan tutar', 'trophy', 'turkuaz'], ['Kaybedilen Tutar', 'Kaybedilen tutar', 'circle-x', 'gul'],
    ['Kazanma Oranı', 'Kazanma oranı', 'percent', 'amber'], ['Bağlı Sipariş Tutarı', 'Siparişe bağlanan', 'shopping-cart', 'mavi'],
    ['Teslim Edilen (Bağlı)', 'Teslim edilen (sipariş − açık)', 'package-check', 'mor']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, FRT, m, e, ad, ton)));
  v.push(halka('dnDurum', 20, 338, 620, 342, 'Fırsat durumu (tutar)', kol(FRT, 'Durum', 'Durum'), olc(FRT, 'Fırsat Tutarı', 'Tutar'),
    { renkler: [['Açık', '#7C3AED'], ['Kazanıldı', '#10B981'], ['Kaybedildi', '#EF4444']] }));
  v.push(sutun('colSonuc', 656, 338, 1244, 342, 'Aylık kazanılan ve kaybedilen tutar', kol('Tarih', 'Dönem'),
    [olc(FRT, 'Kazanılan Tutar', 'Kazanılan'), olc(FRT, 'Kaybedilen Tutar', 'Kaybedilen')], { sira: kol('Tarih', 'Dönem'), renkler: ['#10B981', '#EF4444'] }));
  v.push(cubuk('barEleman', 20, 696, 620, 364, 'Satış elemanına göre kazanma oranı', kol('Satış Elemanı', 'SatisElemani', 'Satış elemanı'),
    [olc(FRT, 'Kazanma Oranı', 'Kazanma oranı')], { sira: { ...olc(FRT, 'Kazanma Oranı'), yon: 'Descending' }, etiket: true, renkler: ['#F59E0B'] }));
  v.push(huni('fnDonusum', 656, 696, 620, 364, 'Fırsattan teslimata (finans bağı)', kol('Dönüşüm Adımı', 'Adım', 'Adım'),
    olc(FRT, 'Dönüşüm Tutarı', 'Tutar'), { sira: kol('Dönüşüm Adımı', 'Adım') }));
  v.push(agacHarita('tmKaynak', 1292, 696, 608, 364, 'Kaynağa göre kazanılan tutar', kol(FRT, 'Kaynak', 'Kaynak'), olc(FRT, 'Kazanılan Tutar', 'Kazanılan')));
  sayfa('FirsatPerformans', 'Fırsat Performansı', v);
}

// ---------- 11) Muhataplar: menu + uc rapor
const MUHATAP_RAPOR = [
  ['MusteriAnalizi', 'Müşteri Analizi', 'Faturalı, yeni ve risk altındaki müşteriler; ABC (Pareto) yoğunlaşması; segment, ülke ve müşteri listesi.', 'Müşteri', 'users', 'amber'],
  ['MuhatapKarti', 'Muhatap Kartı', 'Tek muhatabın 360° özeti: bakiye, satış, alış, vade, fırsat ve aktiviteler. Diğer sayfalarda sağ tık → Detaya git.', '360°', 'contact', 'turkuaz'],
  ['Aktiviteler', 'Aktiviteler', 'Telefon, toplantı ve görevler; tamamlanan, planlanan, geciken; fırsat sonucuna göre harcanan emek.', 'CRM', 'calendar-check', 'mor'],
];
modulMenu({
  modul: MODUL.muhatap, ikonAd: 'users', altBaslik: 'Müşteri ve tedarikçiler; satış, fırsat ve cari hesaplarla bağlantılı', raporlar: MUHATAP_RAPOR,
  ozetBaslik: 'Muhatap özeti  ·  tüm dönem',
  kpilar: [[SBT, 'Müşteri Sayısı', 'Faturalı müşteri', 'users', 'amber'], ['Muhatap', 'İlk 10 Müşteri Payı', 'İlk 10 müşterinin satış payı', 'crown', 'mor'],
    ['Hareket', 'Ticari Alacak', 'Ticari alacak (120)', 'wallet', 'turkuaz'], ['Aktivite', 'Geciken Aktivite', 'Geciken aktivite', 'alarm-clock', 'gul']],
  grafik: () => birlesikGrafik('cmbAylik', 80, 670, 1760, 380, 'Aylık net satış, faturalı müşteri ve yeni müşteri', kol('Tarih', 'Dönem'),
    [olc(SBT, 'Net Satış', 'Net satış')], [olc(SBT, 'Müşteri Sayısı', 'Faturalı müşteri'), olc('Muhatap', 'Yeni Müşteri', 'Yeni müşteri')],
    { sira: kol('Tarih', 'Dönem'), renkler: ['#F59E0B', '#0D9488', '#7C3AED'] }),
});

// Musteri analizi
{
  z = 0;
  const v = [...ustBant('MusteriAnalizi', 'Müşteri Analizi', 'Net satış: faturalar − iadeler  ·  segment: son faturadan analiz tarihine (dönem sonu) geçen gün  ·  ABC: satış payına göre', MODUL.muhatap),
    ...filtreSerit([['slcSatisElemani', kol('Satış Elemanı', 'SatisElemani'), 'Satış elemanı', { w: 240 }], ['slcUlke', kol('Muhatap', 'Ulke'), 'Ülke', { w: 220 }]])];
  [[SBT, 'Müşteri Sayısı', 'Faturalı müşteri', 'users', 'amber'], ['Muhatap', 'Yeni Müşteri', 'Yeni müşteri (ilk faturası dönemde)', 'user-plus', 'turkuaz'],
    ['Muhatap', 'Müşteri Başına Satış', 'Müşteri başına net satış', 'circle-dollar-sign', 'mavi'], ['Muhatap', 'İlk 10 Müşteri Payı', 'İlk 10 müşterinin payı', 'crown', 'mor'],
    ['Muhatap', 'Risk Altındaki Müşteri', 'Risk altı + kayıp (181+ gün)', 'user-x', 'gul']]
    .forEach(([T, m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, T, m, e, ad, ton)));
  v.push(birlesikGrafik('cmbPareto', 20, 338, 1100, 342, 'Pareto: müşterilere göre net satış ve kümülatif pay', kol('Muhatap', 'Muhatap'),
    [olc(SBT, 'Net Satış', 'Net satış')], [olc('Muhatap', 'Kümülatif Satış Payı', 'Kümülatif pay')],
    { sira: { ...olc(SBT, 'Net Satış'), yon: 'Descending' }, renkler: ['#F59E0B', '#9A3412'] }));
  const abc = kol('ABC Sınıfı', 'Sınıf', 'Sınıf');
  v.push(halka('dnABC', 1136, 338, 764, 342, 'ABC sınıfına göre müşteri sayısı', abc, olc('Muhatap', 'ABC Müşteri Sayısı', 'Müşteri'),
    { birim: 1, renkler: [['A · satışın ilk %80 kısmı', '#9A3412'], ['B · sonraki %15', '#F59E0B'], ['C · son %5', '#FDE68A']] }));
  const segment = kol('Müşteri Segmenti', 'Segment', 'Segment');
  v.push(sutun('colSegment', 20, 696, 460, 364, 'Müşteri segmentleri (son satıştan geçen gün)', segment,
    [olc('Muhatap', 'Segment Müşteri Sayısı', 'Müşteri')], { sira: segment, etiket: true, birim: 1,
      kategoriRenkler: [['Aktif (0-90 gün)', '#10B981'], ['Yavaşlayan (91-180 gün)', '#FACC15'], ['Risk altında (181-365 gün)', '#F97316'], ['Kayıp (365+ gün)', '#E11D48']] }));
  v.push(cubuk('barUlke', 496, 696, 460, 364, 'Ülkeye göre net satış', kol('Muhatap', 'Ulke', 'Ülke'), [olc(SBT, 'Net Satış', 'Net satış')],
    { sira: { ...olc(SBT, 'Net Satış'), yon: 'Descending' }, etiket: true, renkler: ['#EA580C'] }));
  v.push(tablo('tblMusteri', 972, 696, 928, 364, 'Müşteriler  ·  sağ tık → Detaya git → Muhatap Kartı', [
    kol('Muhatap', 'Muhatap'), olc('Muhatap', 'Müşteri ABC Sınıfı', 'ABC'), olc('Muhatap', 'Müşteri Segmenti', 'Segment'),
    olc('Muhatap', 'Son Satış Tarihi', 'Son satış'), olc(SBT, 'Net Satış', 'Net satış'), olc(SBT, 'Satış Brüt Kâr Marjı', 'Marj'),
    olc('Hareket', 'Ticari Alacak', 'Alacak (120)')], { sira: olc(SBT, 'Net Satış'), siraYon: 'Descending' }));
  // Sayfadaki her gorsel yalniz musterileri gorur
  sayfa('MusteriAnalizi', 'Müşteri Analizi', v, { filtreler: [filtre('fMusteri', 'Muhatap', 'MuhatapTuru', ['Müşteri'])] });
}

// Muhatap karti (360): detaya git hedefi
{
  z = 0;
  const v = [...ustBant('MuhatapKarti', 'Muhatap Kartı', 'Seçim yoksa en yüksek satışlı müşteri gösterilir  ·  diğer sayfalarda muhatap üzerinde sağ tık → Detaya git → Muhatap Kartı', MODUL.muhatap),
    ...filtreSerit([['slcMuhatap', kol('Muhatap', 'Muhatap'), 'Muhatap (kod veya ad yazın)', { w: 480, tekSecim: true }], ['slcMuhatapTuru', kol('Muhatap', 'MuhatapTuru'), 'Muhatap türü', { w: 200 }]])];
  v.push(sekil('shpKartBaslik', 20, 212, 1880, 52, '#FFF7ED', { cizgi: '#FED7AA', kose: 12 }));
  v.push(...ikonKutu('iknKart', 32, 218, 40, 'contact', 'amber'));
  v.push(durumKart('crdKartBaslik', 84, 214, 1800, 48, 'Muhatap', 'Kart Başlık', '#9A3412', 13));
  [['Kart Bakiye', 'Cari bakiye (analiz tarihi, borç +)', 'wallet', 'turkuaz'], ['Kart Net Satış', 'Net satış (dönem)', 'circle-dollar-sign', 'amber'],
    ['Kart Alış', 'Alış faturası (dönem)', 'receipt', 'mavi'], ['Kart Vadesi Geçmiş', 'Vadesi geçmiş bakiye', 'triangle-alert', 'gul'],
    ['Kart Açık Sipariş', 'Açık sipariş (satış + satınalma)', 'clipboard-list', 'mor']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 276, 364, 104, 'Muhatap', m, e, ad, ton)));
  [['Kart İlk İşlem', 'İlk cari hareket'], ['Kart Son İşlem', 'Son cari hareket'], ['Kart Fatura Adedi', 'Satış faturası (dönem)'],
    ['Kart Açık Fırsat', 'Açık fırsat tutarı'], ['Kart Son Aktivite', 'Son aktivite'], ['Kart Bekleyen Aktivite', 'Bekleyen ilk aktivite']]
    .forEach(([m, e], i) => v.push(kart(`crdBilgi${i}`, 20 + i * 316, 392, 300, 76, 'Muhatap', m, e, { boyut: 15 })));
  v.push(birlesikGrafik('cmbKartAylik', 20, 480, 1100, 286, 'Aylık satış, alış ve ay sonu cari bakiye', kol('Tarih', 'Dönem'),
    [olc('Muhatap', 'Kart Net Satış', 'Net satış'), olc('Muhatap', 'Kart Alış', 'Alış faturası')], [olc('Muhatap', 'Kart Bakiye', 'Ay sonu bakiye')],
    { sira: kol('Tarih', 'Dönem'), renkler: ['#F59E0B', '#2563EB', '#9A3412'] }));
  const vade = kol('Vade Aralığı', 'Aralık', 'Vade aralığı');
  v.push(sutun('colKartVade', 1136, 480, 764, 286, 'Vade aralığına göre bakiye (borç +)', vade, [olc('Muhatap', 'Kart Yaşlandırma', 'Bakiye')], {
    sira: vade, etiket: true, kategoriRenkler: [['Vadesi gelmemiş', '#10B981'], ['0-30 gün', '#84CC16'], ['31-60 gün', '#FACC15'], ['61-90 gün', '#F59E0B'],
      ['91-120 gün', '#F97316'], ['121-150 gün', '#EF4444'], ['150+ gün', '#991B1B']] }));
  v.push(tablo('tblKartBelge', 20, 782, 620, 278, 'Satış belgeleri', [kol(SBT, 'BelgeTuru', 'Belge'), kol(SBT, 'BelgeNo', 'No'), kol(SBT, 'Tarih', 'Tarih'),
    kol(SBT, 'VadeTarihi', 'Vade'), olc('Muhatap', 'Kart Satış Belgesi', 'Tutar')], { sira: kol(SBT, 'Tarih'), siraYon: 'Descending' }));
  v.push(tablo('tblKartFirsat', 656, 782, 620, 278, 'Fırsatlar', [kol(FRT, 'FirsatNo', 'No'), kol(FRT, 'FirsatAdi', 'Fırsat'), kol(FRT, 'Durum', 'Durum'),
    kol(FRT, 'Asama', 'Aşama'), kol(FRT, 'Tarih', 'Tarih'), olc('Muhatap', 'Kart Fırsat', 'Tutar')], { sira: kol(FRT, 'Tarih'), siraYon: 'Descending' }));
  v.push(tablo('tblKartAktivite', 1292, 782, 608, 278, 'Aktiviteler', [kol('Aktivite', 'Tarih', 'Tarih'), kol('Aktivite', 'Tur', 'Tür'), kol('Aktivite', 'Konu', 'Konu'),
    kol('Aktivite', 'Durum', 'Durum'), olc('Muhatap', 'Kart Aktivite', 'Adet')], { sira: kol('Aktivite', 'Tarih'), siraYon: 'Descending' }));
  sayfa('MuhatapKarti', 'Muhatap Kartı', v, { detay: ['Muhatap', 'Muhatap'] });
}

// Aktiviteler
{
  z = 0;
  const v = [...ustBant('Aktiviteler', 'Aktiviteler', 'Kapatılan → tamamlandı; açık ve tarihi geçmiş → gecikmiş; ileri tarihli → planlandı  ·  bugün: son cari hareket günü', MODUL.muhatap),
    ...filtreSerit([['slcSatisElemani', kol('Satış Elemanı', 'SatisElemani'), 'Satış elemanı', { w: 240 }], ['slcTur', kol('Aktivite', 'Tur'), 'Aktivite türü', { w: 200 }],
      ['slcDurum', kol('Aktivite', 'Durum'), 'Durum', { w: 180 }]])];
  [['Aktivite Sayısı', 'Aktivite', 'activity', 'mavi'], ['Tamamlanan Aktivite', 'Tamamlanan', 'circle-check', 'turkuaz'],
    ['Planlanan Aktivite', 'Planlanan', 'calendar-clock', 'amber'], ['Geciken Aktivite', 'Geciken', 'alarm-clock', 'gul'],
    ['Tamamlanma Oranı', 'Tamamlanma oranı (zamanı gelenler)', 'percent', 'mor']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, 'Aktivite', m, e, ad, ton)));
  v.push(sutun('colAylik', 20, 338, 1100, 342, 'Aylık aktivite: tamamlanan, planlanan, geciken', kol('Tarih', 'Dönem'),
    [olc('Aktivite', 'Tamamlanan Aktivite', 'Tamamlanan'), olc('Aktivite', 'Planlanan Aktivite', 'Planlanan'), olc('Aktivite', 'Geciken Aktivite', 'Geciken')],
    { sira: kol('Tarih', 'Dönem'), birim: 1, renkler: ['#0D9488', '#F59E0B', '#E11D48'] }));
  v.push(halka('dnTur', 1136, 338, 764, 342, 'Aktivite türü', kol('Aktivite', 'Tur', 'Tür'), olc('Aktivite', 'Aktivite Sayısı', 'Aktivite'),
    { birim: 1, renkler: [['Telefon', '#2563EB'], ['Toplantı', '#7C3AED'], ['Görev', '#F59E0B'], ['Not', '#94A3B8']] }));
  v.push(cubuk('barEleman', 20, 696, 460, 364, 'Satış elemanına göre aktivite', kol('Satış Elemanı', 'SatisElemani', 'Satış elemanı'),
    [olc('Aktivite', 'Aktivite Sayısı', 'Aktivite')], { sira: { ...olc('Aktivite', 'Aktivite Sayısı'), yon: 'Descending' }, etiket: true, birim: 1, renkler: ['#EA580C'] }));
  const sonuc = kol('Aktivite', 'FirsatSonucu', 'Fırsat sonucu');
  v.push(sutun('colFirsatSonucu', 496, 696, 460, 364, 'Fırsat sonucuna göre fırsat başına aktivite', sonuc, [olc('Aktivite', 'Fırsat Başına Aktivite', 'Aktivite / fırsat')],
    { etiket: true, birim: 1, kategoriRenkler: [['Kazanıldı', '#10B981'], ['Kaybedildi', '#E11D48'], ['Açık', '#7C3AED']] }));
  v.push(tablo('tblBekleyen', 972, 696, 928, 364, 'Bekleyen aktiviteler (geciken ve planlanan)', [kol('Aktivite', 'Tarih', 'Tarih'), kol('Aktivite', 'Durum', 'Durum'),
    kol('Aktivite', 'Tur', 'Tür'), kol('Aktivite', 'Konu', 'Konu'), kol('Muhatap', 'Muhatap'), kol('Satış Elemanı', 'SatisElemani', 'Satış elemanı'),
    kol('Aktivite', 'Oncelik', 'Öncelik')], { sira: kol('Aktivite', 'Tarih'), filtreler: [filtre('fBekleyen', 'Aktivite', 'Durum', ['Gecikmiş', 'Planlandı'])] }));
  sayfa('Aktiviteler', 'Aktiviteler', v);
}

// ---------------------------------------------------------------- rapor dosyalari
yazJson(path.join(rp, '.platform'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json',
  metadata: { type: 'Report', displayName: AD }, config: { version: '2.0', logicalId: G('rapor') },
});
yazJson(path.join(rp, 'definition.pbir'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definitionProperties/2.0.0/schema.json',
  version: '4.0', datasetReference: { byPath: { path: `../${AD}.SemanticModel` } },
});
yazJson(path.join(rp, 'definition/version.json'), { $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/versionMetadata/1.0.0/schema.json', version: '2.0.0' });
const surum = { visual: '2.6.0', report: '3.1.0', page: '2.3.0' };
yazJson(path.join(rp, 'definition/report.json'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/report/3.1.0/schema.json',
  themeCollection: { baseTheme: { name: 'CY26SU02', reportVersionAtImport: surum, type: 'SharedResources' } },
  objects: { outspacePane: [{ properties: { expanded: lit('false') } }] },
  resourcePackages: [
    { name: 'RegisteredResources', type: 'RegisteredResources', items: [...ikonKaynaklari.keys()].sort().map(f => ({ name: f, path: f, type: 'Image' })) },
    { name: 'SharedResources', type: 'SharedResources', items: [{ name: 'CY26SU02', path: 'BaseThemes/CY26SU02.json', type: 'BaseTheme' }] },
  ],
  settings: { useStylableVisualContainerHeader: true, exportDataMode: 'AllowSummarized', defaultDrillFilterOtherVisuals: true, allowChangeFilterTypes: true, useEnhancedTooltips: true, useDefaultAggregateDisplayName: true },
});
const tema = path.join(rp, 'StaticResources/SharedResources/BaseThemes/CY26SU02.json');
fs.mkdirSync(path.dirname(tema), { recursive: true });
fs.copyFileSync(temaKaynak, tema);
for (const [dosya, svg] of ikonKaynaklari) yaz(path.join(rp, 'StaticResources/RegisteredResources', dosya), svg);
yazJson(path.join(rp, 'definition/pages/pages.json'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/pagesMetadata/1.1.0/schema.json',
  pageOrder: ['AnaMenu', 'FinansMenu', ...FINANS_SAYFA.map(s => s[0]), 'SatisMenu', ...SATIS_SAYFA.map(s => s[0]),
    'FirsatMenu', ...FIRSAT_SAYFA.map(s => s[0]), 'MuhatapMenu', ...MUHATAP_SAYFA.map(s => s[0])], activePageName: 'AnaMenu',
});
yazJson(path.join(demo, `${AD}.pbip`), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/pbip/pbipProperties/1.0.0/schema.json',
  version: '1.0', artifacts: [{ report: { path: `${AD}.Report` } }], settings: { enableAutoRecovery: true },
});
const sayfaSayisi = fs.readdirSync(path.join(rp, 'definition/pages'), { withFileTypes: true }).filter(e => e.isDirectory()).length;
console.log(`ok -> ${path.join(demo, AD + '.pbip')}  (${tablolar.length} tablo, ${sayfaSayisi} sayfa, ${ikonKaynaklari.size} ikon/gorsel)`);
