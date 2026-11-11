// =====================================================================================
//  Demo SAP B1 raporu (PBIP) ureticisi: model (TMDL) + rapor (PBIR)
//
//  Calistir (depo kokunden, Power BI Desktop KAPALIYKEN):
//    node Demo/tools/uret-rapor.js
//  Cikti: Demo/SAPB1Demo.pbip, Demo/SAPB1Demo.SemanticModel, Demo/SAPB1Demo.Report
//
//  Ilk iskelet icindir: Desktop'ta acilip kaydedildikten sonra yeniden calistirmak Desktop'ta
//  yapilan degisiklikleri ezer (lineageTag/logicalId yeniden uretilir). Sonraki degisiklikler
//  ya bu betikte yapilip yeniden uretilir (henuz Desktop'ta ozellestirme yoksa) ya da yama ile.
//
//  Veri kaynagi: SAP B1 tablolari (OACT, OJDT, JDT1, OCRD, OADM). Ayni SQL iki platformda calisir:
//    Platform = "MSSQL" -> Sql.Database(Sunucu, <firma veritabani>)   (demo: LocalDB DEMO_FIRMA1)
//    Platform = "HANA"  -> Odbc.Query(HanaBaglanti), tablo adlarinin onune "SEMA". eklenir
//  SQL'de {S} yer tutucusu sema onekidir; tanimlayicilar cift tirnakli ("AcctCode").
// =====================================================================================

const fs = require('fs');
const path = require('path');
const { randomUUID: G } = require('crypto');

const demo = path.resolve(__dirname, '..');
const depo = path.resolve(demo, '..');
const AD = 'SAPB1Demo';
const sm = path.join(demo, `${AD}.SemanticModel`);
const rp = path.join(demo, `${AD}.Report`);
const temaKaynak = path.join(depo, 'Aydinli/DinamikFinans.Report/StaticResources/SharedResources/BaseThemes/CY26SU02.json');

const yaz = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t.replace(/\r\n/g, '\n'), 'utf8'); };
const yazJson = (p, o) => yaz(p, JSON.stringify(o, null, 2) + '\n');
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
	lineageTag: ${G()}

	annotation PBI_ResultType = Text

/// SQL Server sunucusu (Platform = MSSQL). Demo: LocalDB.
expression Sunucu = "(localdb)\\MSSQLLocalDB" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]
	lineageTag: ${G()}

	annotation PBI_ResultType = Text

/// HANA ODBC baglanti metni (Platform = HANA). Kullanici/sifre Desktop'ta sorulur.
expression HanaBaglanti = "DRIVER={B1CRHPROXY};SERVERNODE=localhost:30015;" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]
	lineageTag: ${G()}

	annotation PBI_ResultType = Text

/// Rapora giren sirketler: MSSQL'de veritabani adi, HANA'da sema adi. Yeni sirket = listeye bir satir.
expression FirmaListesi =
		let
		    Kaynak = {"DEMO_FIRMA1"}
		in
		    Kaynak
	lineageTag: ${G()}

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
	lineageTag: ${G()}

	annotation PBI_ResultType = Function
`);

// Firma basina ayni sorgu, alt alta, Firma sutunuyla
const birlesik = sql => `Sql = "${sql.replace(/"/g, '""')}",
    Parcalar = List.Transform(FirmaListesi, (f) => Table.AddColumn(SapSorgu(f, Sql), "Firma", each f, type text)),
    Birlesik = Table.Combine(Parcalar)`;

// ---------------------------------------------------------------- tablo yazicilari
const kolonTmdl = (ad, tip, o = {}) => [
  `\tcolumn ${ad}${o.dax ? ' = ' + o.dax : ''}`,
  `\t\tdataType: ${tip}`,
  ...(o.fmt ? [`\t\tformatString: ${o.fmt}`] : []),
  ...(o.gizli ? ['\t\tisHidden'] : []),
  ...(o.anahtar ? ['\t\tisKey'] : []),
  `\t\tlineageTag: ${G()}`,
  `\t\tsummarizeBy: none`,
  ...(o.dax ? [] : [`\t\tsourceColumn: ${o.kaynak || ad.replace(/^'|'$/g, '')}`]),
  ...(o.sira ? [`\t\tsortByColumn: ${o.sira}`] : []),
  ...(o.tarih ? ['', '\t\tannotation UnderlyingDateTimeDataType = Date'] : []),
  '', '\t\tannotation SummarizationSetBy = User', ''].join(nl);

const olcuTmdl = (ad, ifade, fmt, aciklama) => [
  ...(aciklama ? aciklama.split('\n').map(s => `\t/// ${s}`) : []),
  ifade.includes('\n') ? `\tmeasure ${ad} =\n${ifade.trim().split('\n').map(s => '\t\t\t' + s).join(nl)}` : `\tmeasure ${ad} = ${ifade}`,
  ...(fmt ? [`\t\tformatString: ${fmt}`] : []),
  `\t\tlineageTag: ${G()}`, ''].join(nl);

const tabloTmdl = ({ ad, aciklama, olculer = [], kolonlar = [], m, dax, ek = [] }) => [
  ...(aciklama ? aciklama.split('\n').map(s => `/// ${s}`) : []),
  `table ${ad}`, `\tlineageTag: ${G()}`, ...ek, '',
  ...olculer.map(o => olcuTmdl(...o)),
  ...kolonlar.map(k => kolonTmdl(...k)),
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
tablolar.push({
  ad: 'Muhatap',
  aciklama: 'Muhataplar (OCRD). Firma ile iliskisi yok (Hareket uzerinden iki yol olusmasin diye); anahtar firma icerir.',
  kolonlar: [
    ['Firma', 'string', { gizli: true }], ['MuhatapKey', 'string', { gizli: true }], ['MuhatapKodu', 'string'], ['MuhatapAdi', 'string'],
    ['Muhatap', 'string'], ['MuhatapTuru', 'string'], ['GrupKodu', 'int64', { fmt: '0' }], ['ParaBirimi', 'string'],
  ],
  m: `let
    ${birlesik('SELECT "CardCode", "CardName", "CardType", "GroupCode", "Currency" FROM {S}"OCRD"')},
    Anahtar = Table.AddColumn(Birlesik, "MuhatapKey", each [Firma] & ":" & [CardCode], type text),
    Gorunen = Table.AddColumn(Anahtar, "Muhatap", each [CardCode] & "  " & (if [CardName] = null then "" else [CardName]), type text),
    Tur = Table.AddColumn(Gorunen, "MuhatapTuru", each if [CardType] = "C" then "Müşteri" else if [CardType] = "S" then "Tedarikçi" else "Aday", type text),
    Secim = Table.SelectColumns(Tur, {"Firma", "MuhatapKey", "CardCode", "CardName", "Muhatap", "MuhatapTuru", "GroupCode", "Currency"}),
    Adlar = Table.RenameColumns(Secim, {{"CardCode", "MuhatapKodu"}, {"CardName", "MuhatapAdi"}, {"GroupCode", "GrupKodu"}, {"Currency", "ParaBirimi"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {{"MuhatapKodu", type text}, {"MuhatapAdi", type text}, {"GrupKodu", Int64.Type}, {"ParaBirimi", type text}})
in
    Tipler`,
});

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
  'T0."AdjTran", T0."StornoToTr", T1."BPLId", T1."Project" ' +
  'FROM {S}"JDT1" T1 INNER JOIN {S}"OJDT" T0 ON T0."TransId" = T1."TransId"';

tablolar.push({
  ad: 'Hareket',
  aciklama: 'Yevmiye satirlari (JDT1 + OJDT), tum firmalar. Tutarlar yerel para (Borc/Alacak), sistem para (SistemBorc/Alacak) ve doviz.\nMuhatap satiri: ShortName <> Account (ShortName muhatap kodudur).',
  olculer: [
    ['\'Yerel Borç\'', 'SUM(Hareket[BorcTutar])', '#,0.00'],
    ['\'Yerel Alacak\'', 'SUM(Hareket[AlacakTutar])', '#,0.00'],
    ['\'Sistem Borç\'', 'SUM(Hareket[SistemBorc])', '#,0.00'],
    ['\'Sistem Alacak\'', 'SUM(Hareket[SistemAlacak])', '#,0.00'],
    ['Borç', 'IF(SELECTEDVALUE(\'Tutar Türü\'[Tür], "Yerel") = "Sistem", [Sistem Borç], [Yerel Borç])', '#,0.00',
      'Tutar Turu dilimleyicisine gore yerel ya da sistem para birimi. Secim yoksa yerel.'],
    ['Alacak', 'IF(SELECTEDVALUE(\'Tutar Türü\'[Tür], "Yerel") = "Sistem", [Sistem Alacak], [Yerel Alacak])', '#,0.00'],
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
RETURN
    IF(Kapanis = "Dahil", [Bakiye], CALCULATE([Bakiye], Hareket[KapanisFisi] = "Hayır"))`, '#,0.00',
      'Bilanco / gelir tablosu tabani: kapanis fisleri (islem turu -3) varsayilan olarak HARIC.\nKapanis fisi 6 ve 7 li hesaplari sifirlar; dahil edilirse yil sonunda gelir tablosu 0 gorunur.'],
    ['\'Ekstre Bakiye\'', `VAR Sira = MAX(Hareket[EkstreSira])
VAR IlkGun = MIN(Tarih[Tarih])
VAR Devir = CALCULATE([Bakiye], ALLSELECTED(Hareket), REMOVEFILTERS(Tarih), Tarih[Tarih] < IlkGun)
VAR Donem = CALCULATE([Bakiye], ALLSELECTED(Hareket), Hareket[EkstreSira] <= Sira)
RETURN
    IF(ISBLANK(Sira), BLANK(), Devir + Donem)`, '#,0.00',
      'Cari ekstrede yuruyen bakiye: donem oncesi devir + bu satira kadar (tarih, fis, satir sirasiyla) donem hareketleri.\nALLSELECTED(Hareket): tablodaki satir filtresini kaldirir, dilimleyicileri (muhatap, tarih) korur.'],
    ['\'Ekstre Devir\'', `VAR IlkGun = MIN(Tarih[Tarih])
RETURN
    CALCULATE([Bakiye], REMOVEFILTERS(Tarih), Tarih[Tarih] < IlkGun)`, '#,0.00'],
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
        "KapanisFisi", "DuzeltmeKaydi", "TersKayit", "BPLId", "Project"}),
    Adlar = Table.RenameColumns(Secim, {{"Account", "HesapKodu"}, {"ContraAct", "KarsiHesap"}, {"RefDate", "FisTarihi"}, {"TaxDate", "BelgeTarihi"},
        {"DueDate", "VadeTarihi"}, {"TransId", "FisNo"}, {"Line_ID", "SatirNo"}, {"TransType", "IslemTuru"}, {"BaseRef", "BelgeNo"}, {"LineMemo", "Aciklama"},
        {"Debit", "BorcTutar"}, {"Credit", "AlacakTutar"}, {"SYSDeb", "SistemBorc"}, {"SYSCred", "SistemAlacak"}, {"FCDebit", "DovizBorc"},
        {"FCCredit", "DovizAlacak"}, {"FCCurrency", "ParaBirimi"}, {"BPLId", "Sube"}, {"Project", "Proje"}}),
    Tipler = Table.TransformColumnTypes(Adlar, {
        {"HesapKodu", type text}, {"AnaHesapKodu", type text}, {"MuhatapKodu", type text}, {"KarsiHesap", type text},
        {"FisTarihi", type date}, {"BelgeTarihi", type date}, {"VadeTarihi", type date}, {"FisNo", Int64.Type}, {"SatirNo", Int64.Type},
        {"IslemTuru", type text}, {"IslemTuruAdi", type text}, {"BelgeNo", type text}, {"Aciklama", type text},
        {"BorcTutar", type number}, {"AlacakTutar", type number}, {"SistemBorc", type number}, {"SistemAlacak", type number},
        {"DovizBorc", type number}, {"DovizAlacak", type number}, {"ParaBirimi", type text}, {"KapanisFisi", type text},
        {"DuzeltmeKaydi", type text}, {"TersKayit", type text}, {"Sube", Int64.Type}, {"Proje", type text}})
in
    Tipler`,
});

// ---------------------------------------------------------------- Tarih ve karsilastirma tarihi
const takvim = `SELECTCOLUMNS(
    CALENDAR(DATE(YEAR(MIN(Hareket[FisTarihi])), 1, 1), DATE(YEAR(MAX(Hareket[FisTarihi])), 12, 31)),
    "Tarih", [Date]
)`;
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

// ---------------------------------------------------------------- secim tablolari
tablolar.push({ ad: "'Tutar Türü'", aciklama: 'Yerel para (OADM.MainCurncy) ya da sistem para (OADM.SysCurrncy).', kolonlar: [['Tür', 'string', { kaynak: '[Tür]' }]], dax: 'DATATABLE("Tür", STRING, {{"Yerel"}, {"Sistem"}})' });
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
const YANSITMA = [['720', '620'], ['721', '620'], ['730', '620'], ['731', '620'], ['740', '622'], ['741', '622'],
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
    ["'Aktif Pasif Farkı'", `VAR Son = MAX(Tarih[Tarih])
VAR Toplam = CALCULATE([Finans Bakiye], Hareket[AnaHesapKodu] >= "1", Hareket[AnaHesapKodu] < "6", REMOVEFILTERS(Tarih), Tarih[Tarih] <= Son)
RETURN
    Toplam`, '#,0.00;-#,0.00;0', 'Aktif - Pasif (1-5 li hesaplarin bakiyesi). Donem kari henuz kapatilmadiysa 6-7 li hesaplarin bakiyesi kadar fark cikar.'],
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
  metadata: { type: 'SemanticModel', displayName: AD }, config: { version: '2.0', logicalId: G() },
});
yazJson(path.join(sm, 'definition.pbism'), { $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/semanticModel/definitionProperties/1.0.0/schema.json', version: '4.2', settings: {} });
yaz(path.join(d, 'database.tmdl'), 'database\n\tcompatibilityLevel: 1606\n\n');
yaz(path.join(d, 'cultures/tr-TR.tmdl'), 'cultureInfo tr-TR\n\n');
const dosyaAdi = ad => ad.replace(/^'|'$/g, '');
for (const t of tablolar) yaz(path.join(d, `tables/${dosyaAdi(t.ad)}.tmdl`), tabloTmdl(t));

const iliski = (from, to) => [`relationship ${G()}`, `\tfromColumn: ${from}`, `\ttoColumn: ${to}`, ''].join(nl);
yaz(path.join(d, 'relationships.tmdl'), [
  iliski('Hesap.Firma', 'Firma.Firma'),
  iliski('Hareket.HesapKey', 'Hesap.HesapKey'),
  iliski('Hareket.MuhatapKey', 'Muhatap.MuhatapKey'),
  [`relationship ${G()}`, '\tjoinOnDateBehavior: datePartOnly', '\tfromColumn: Hareket.FisTarihi', '\ttoColumn: Tarih.Tarih', ''].join(nl),
  iliski("'Satır Hesap'.SatırKod", "'Finansal Satır'.SatırKod"),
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

let z = 0;
const kap = (name, x, y, w, h, visual, ek = {}) => ({ $schema: SEMA, name, position: { x, y, z: (z += 10), height: h, width: w, tabOrder: z }, visual: { ...visual, drillFilterOtherVisuals: true }, ...ek });
const sekil = (name, x, y, w, h, dolgu, { cizgi, kose = 14, saydam = 0 } = {}) => kap(name, x, y, w, h, {
  visualType: 'shape',
  objects: {
    shape: [{ properties: { tileShape: lit("'rectangleRounded'"), roundEdge: lit(`${kose}L`) } }],
    fill: [{ properties: { fillColor: renk(dolgu), transparency: lit(`${saydam}D`) }, selector: { id: 'default' } }],
    outline: [{ properties: cizgi ? { show: lit('true'), lineColor: renk(cizgi), weight: lit('1D') } : { show: lit('false') }, selector: { id: 'default' } }],
  },
  visualContainerObjects: kabukYok(),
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
const tablo = (name, x, y, w, h, baslik, kolonlar, { toplam = false, filtreler, sira } = {}) => kap(name, x, y, w, h, {
  visualType: 'tableEx',
  query: { queryState: { Values: { projections: kolonlar } }, ...(sira ? siralama(sira) : {}) },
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
const dilimleyici = (name, x, y, w, h, proj, baslik, { mod = 'Dropdown', tekSecim = false } = {}) => kap(name, x, y, w, h, {
  visualType: 'slicer',
  query: { queryState: { Values: { projections: [{ ...proj, displayName: baslik, active: true }] } } },
  objects: {
    data: [{ properties: { mode: lit(`'${mod}'`) } }],
    ...(mod === 'Dropdown' ? { general: [{ properties: { selfFilterEnabled: lit('true') } }] } : {}),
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

// KPI kutucugu: beyaz kart, solda ikon, sagda deger + etiket
const kpi = (name, x, y, w, h, T, m, etiket, ad, ton, { boyut = 22 } = {}) => [
  sekil(`${name}Kart`, x, y, w, h, C.kart, { cizgi: C.cizgi }),
  ...ikonKutu(name, x + 20, y + (h - 52) / 2, 52, ad, ton),
  kap(`${name}Deger`, x + 84, y + 10, w - 96, h - 20, {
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
const grafik = (tur, name, x, y, w, h, baslik, kategori, degerler, { filtreler, sira, efsane = degerler.length > 1, etiket = false, renkler = GRAFIK_RENK } = {}) => kap(name, x, y, w, h, {
  visualType: tur,
  query: { queryState: { Category: { projections: [{ ...kategori, active: true }] }, Y: { projections: degerler } }, ...(sira ? { sortDefinition: { sort: [{ field: sira.field, direction: sira.yon || 'Ascending' }], isDefaultSort: true } } : {}) },
  objects: {
    ...eksenStil,
    dataPoint: seriRenk(degerler, renkler),
    legend: [{ properties: { show: lit(efsane ? 'true' : 'false'), position: lit("'Top'"), fontSize: lit('9D'), labelColor: renk(C.yazi) } }],
    labels: [{ properties: { show: lit(etiket ? 'true' : 'false'), fontSize: lit('9D'), color: renk(C.yazi), labelDisplayUnits: lit('1000000D') } }],
  },
  visualContainerObjects: cerceve(baslik),
}, filtreler ? { filterConfig: { filters: filtreler } } : {});
const sutun = (...a) => grafik('clusteredColumnChart', ...a);
const cubuk = (...a) => grafik('clusteredBarChart', ...a);
const cizgiGrafik = (...a) => grafik('lineChart', ...a);

// ---------------------------------------------------------------- sayfa iskeleti
const FINANS_SAYFA = [['Mizan', 'Mizan'], ['Bilanco', 'Bilanço'], ['GelirTablosu', 'Gelir Tablosu'], ['CariEkstre', 'Cari Ekstre']];
const ustBant = (aktif, baslik, aciklama) => {
  const v = [
    kap('shpUstBant', 0, 0, 1920, 88, {
      visualType: 'shape',
      objects: { shape: [{ properties: { tileShape: lit("'rectangle'") } }], fill: [{ properties: { fillColor: renk(C.bant), transparency: lit('0D') }, selector: { id: 'default' } }], outline: [{ properties: { show: lit('false') }, selector: { id: 'default' } }] },
      visualContainerObjects: kabukYok(),
    }),
    yazi('txtGeri', 24, 24, 140, 40, [['‹  Ana Menü', 11, '#CBD5E1']]),
    gezinti('btnGeri', 24, 24, 140, 40, 'AnaMenu', 'Ana menüye dön'),
    sekil('shpUstVurgu', 184, 20, 5, 48, C.vurgu, { kose: 3 }),
    yazi('txtSayfaBaslik', 198, 8, 760, 44, [['Finansallar  ›  ', 20, C.acik], [baslik, 20, '#FFFFFF', true]]),
    yazi('txtSayfaAciklama', 198, 46, 760, 34, [[aciklama, 10, C.acik]]),
  ];
  const w = 150, b = 8, x0 = 1900 - FINANS_SAYFA.length * (w + b) + b;
  FINANS_SAYFA.forEach(([ad, etiket], i) => {
    const x = x0 + i * (w + b);
    const secili = ad === aktif;
    v.push(kap(`shpNav${ad}`, x, 22, w, 44, {
      visualType: 'shape',
      objects: {
        shape: [{ properties: { tileShape: lit("'rectangleRounded'"), roundEdge: lit('10L') } }],
        fill: [{ properties: { fillColor: renk(secili ? C.vurgu : '#1E293B'), transparency: lit('0D') }, selector: { id: 'default' } }],
        outline: [{ properties: { show: lit('false') }, selector: { id: 'default' } }],
      },
      visualContainerObjects: kabukYok(),
    }));
    v.push(yazi(`txtNav${ad}`, x, 28, w, 34, [[etiket, 11, secili ? '#FFFFFF' : '#CBD5E1', secili]], 'center'));
    if (!secili) v.push(gezinti(`btnNav${ad}`, x, 22, w, 44, ad, etiket));
  });
  return v;
};

const sayfa = (ad, gorunen, gorseller, zemin = C.zemin) => {
  const dir = path.join(rp, 'definition/pages', ad);
  yazJson(path.join(dir, 'page.json'), {
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.0.0/schema.json',
    name: ad, displayName: gorunen, displayOption: 'FitToPage', height: 1080, width: 1920,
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
const filtreSerit = (ekler = []) => {
  const v = [sekil('shpFiltre', 20, 104, 1880, 92, C.kart, { cizgi: C.cizgi })];
  v.push(dilimleyici('slcFirma', 36, 112, 300, 76, kol('Firma', 'FirmaAdi'), 'Firma'));
  v.push(dilimleyici('slcTarih', 352, 112, 420, 76, kol('Tarih', 'Tarih'), 'Rapor dönemi', { mod: 'Between' }));
  v.push(dilimleyici('slcTutarTuru', 788, 112, 200, 76, kol('Tutar Türü', 'Tür'), 'Para birimi', { tekSecim: true }));
  let x = 1004;
  for (const [ad, proj, baslik, o] of ekler) {
    const w = (o && o.w) || 300;
    v.push(dilimleyici(ad, x, 112, w, 76, proj, baslik, o));
    x += w + 16;
  }
  return v;
};

// ---------- 1) Ana menu: SAP B1 modulleri
// [ad, aciklama, rapor sayisi, hedef sayfa (yoksa "hazirlaniyor"), Lucide ikonu]
const MODULLER = [
  ['Finansallar', 'Mizan, bilanço, gelir tablosu, cari ekstre', 4, 'FinansMenu', 'landmark'],
  ['Satış Fırsatları', 'Fırsat tahmini, aşama analizi, kazanılan / kaybedilen', 0, null, 'target'],
  ['Satış ve Satınalma', 'Açık belgeler, satış ve satınalma analizi', 0, null, 'shopping-cart'],
  ['Muhataplar', 'Aktivite, müşteri, tedarikçi, tahsilat', 0, null, 'users'],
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
    ...ikonKutu('logo', 80, 44, 40, 'chart-column', 'mavi'),
    yazi('txtUygulama', 130, 46, 900, 40, [['SAP Business One', 13, C.baslik, true], ['   ·   Analitik Portal', 13, C.soluk]]),
    durumKart('crdSonYenileme', 1500, 50, 360, 36, 'SonYenileme', 'Son Yenileme', C.soluk, 10),
    yazi('txtKarsilama', 80, 104, 1200, 56, [['Hoş geldiniz', 28, C.baslik, true]]),
    yazi('txtKarsilamaAlt', 80, 158, 1400, 34, [['Şirketin finansal görünümü (tüm dönem) ve SAP Business One modüllerine göre gruplanmış raporlar.', 12, C.soluk]]),
  ];
  // Ozet KPI seridi
  [['Net Satışlar', 'Finansal Ölçüler', 'Net satışlar', 'circle-dollar-sign', 'mavi'],
    ['Dönem Net Kârı', 'Finansal Ölçüler', 'Dönem net kârı', 'trending-up', 'turkuaz'],
    ['Toplam Aktif', 'Finansal Ölçüler', 'Toplam aktif', 'building-2', 'mor'],
    ['Fiş Sayısı', 'Hareket', 'Yevmiye fişi', 'receipt', 'amber']]
    .forEach(([m, T, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 80 + i * 444, 212, 428, 110, T, m, e, ad, ton)));
  v.push(yazi('txtModuller', 80, 350, 600, 36, [['Modüller', 16, C.baslik, true]]));
  const kw = 336, kh = 196, bx = 20, by = 20, x0 = 80, y0 = 396;
  MODULLER.forEach(([ad, aciklama, sayi, hedef, ikonAd], i) => {
    const x = x0 + (i % 5) * (kw + bx), y = y0 + Math.floor(i / 5) * (kh + by);
    const etkin = !!hedef;
    const k = `M${i}`;
    v.push(sekil(`shpKart${k}`, x, y, kw, kh, C.kart, { cizgi: etkin ? '#BFDBFE' : C.cizgi, kose: 16 }));
    v.push(...ikonKutu(`ikn${k}`, x + 22, y + 22, 52, ikonAd, etkin ? 'mavi' : 'gri'));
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

// ---------- 2) Finansallar alt menusu
// [sayfa, ad, aciklama, alt baslik etiketi, ikon, ton]
const FINANS_RAPOR = [
  ['Mizan', 'Mizan', 'Hesap planı hiyerarşisinde devir, borç, alacak ve kapanış bakiyesi; aylık hareket grafiği.', 'Muhasebe', 'scale', 'mavi'],
  ['Bilanco', 'Bilanço', 'Aktif ve pasif; karşılaştırma dönemi, fark, sapma; cari oran ve borç / özkaynak.', 'Finansal', 'layers', 'mor'],
  ['GelirTablosu', 'Gelir Tablosu', 'Net satışlardan dönem net kârına; kâr marjları ve aylık trend.', 'Finansal', 'trending-up', 'turkuaz'],
  ['CariEkstre', 'Cari Ekstre', 'Muhatap bazında devir, hareketler ve yürüyen bakiye.', 'Muhataplar', 'file-text', 'amber'],
];
{
  z = 0;
  const v = [
    yazi('txtGeriAna', 80, 44, 300, 36, [['‹  Ana Menü', 12, C.vurgu]]),
    gezinti('btnGeriAna', 80, 44, 160, 36, 'AnaMenu', 'Ana menüye dön'),
    ...ikonKutu('baslik', 80, 100, 64, 'landmark', 'mavi'),
    yazi('txtBaslik', 160, 96, 1200, 50, [['Finansallar', 28, C.baslik, true]]),
    yazi('txtBaslikAlt', 160, 142, 1200, 30, [['Muhasebe, finansal tablolar ve cari hesaplar  ·  4 rapor', 12, C.soluk]]),
  ];
  const kw = 428, kh = 250, bx = 16, x0 = 80, y0 = 212;
  FINANS_RAPOR.forEach(([hedef, ad, aciklama, etiket, ikonAd, ton], i) => {
    const x = x0 + i * (kw + bx), y = y0;
    v.push(sekil(`shpRapor${i}`, x, y, kw, kh, C.kart, { cizgi: C.cizgi, kose: 16 }));
    v.push(...ikonKutu(`ikn${i}`, x + 24, y + 24, 56, ikonAd, ton));
    v.push(sekil(`shpEtiket${i}`, x + kw - 134, y + 36, 110, 28, TON[ton][1], { kose: 14 }));
    v.push(yazi(`txtEtiket${i}`, x + kw - 134, y + 38, 110, 26, [[etiket, 9, TON[ton][0], true]], 'center'));
    v.push(yazi(`txtRaporAd${i}`, x + 20, y + 100, kw - 40, 40, [[ad, 18, C.baslik, true]]));
    v.push(yazi(`txtRaporAciklama${i}`, x + 20, y + 140, kw - 40, 60, [[aciklama, 11, C.soluk]]));
    v.push(yazi(`txtAc${i}`, x + 20, y + 206, kw - 40, 30, [['Raporu aç  ›', 11, C.vurgu, true]]));
    v.push(gezinti(`btnRapor${i}`, x, y, kw, kh, hedef, `${ad} raporunu aç`));
  });
  // Finansal ozet: tum donem KPI'lari
  v.push(yazi('txtOzet', 80, 496, 600, 36, [['Finansal özet  ·  tüm dönem', 16, C.baslik, true]]));
  [['Net Satışlar', 'Net satışlar', 'circle-dollar-sign', 'mavi'], ['Brüt Kâr Marjı', 'Brüt kâr marjı', 'percent', 'turkuaz'],
    ['Dönem Net Kârı', 'Dönem net kârı', 'trending-up', 'turkuaz'], ['Cari Oran', 'Cari oran', 'scale', 'mor']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 80 + i * 444, 540, 428, 110, 'Finansal Ölçüler', m, e, ad, ton)));
  v.push(sutun('colAylikSatis', 80, 670, 1760, 380, 'Aylık net satış ve dönem net kârı', kol('Tarih', 'Dönem'),
    [olc('Finansal Ölçüler', 'Net Satışlar', 'Net satışlar'), olc('Finansal Ölçüler', 'Dönem Net Kârı', 'Dönem net kârı')], { sira: kol('Tarih', 'Dönem') }));
  sayfa('FinansMenu', 'Finansallar', v);
}

// ---------- 3) Mizan
{
  z = 0;
  const v = [...ustBant('Mizan', 'Mizan', 'Hesap planı hiyerarşisi (LV 1 → LV 7)  ·  satırları genişletmek için + işaretine tıklayın'), ...filtreSerit()];
  [['Devir Bakiye', 'Devir', 'book-open', 'gri'], ['Borç', 'Borç', 'trending-up', 'mavi'], ['Alacak', 'Alacak', 'trending-down', 'gul'],
    ['Kapanış Bakiye', 'Kapanış bakiyesi', 'wallet', 'turkuaz'], ['Fiş Sayısı', 'Fiş sayısı', 'receipt', 'amber']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 380, 212, 364, 110, 'Hareket', m, e, ad, ton)));
  v.push(matris('mtxMizan', 20, 338, 1240, 722, 'Mizan',
    LV.map(n => kol('Hesap', `LV ${n}`, `Seviye ${n}`)),
    [olc('Hareket', 'Devir Bakiye', 'Devir'), olc('Hareket', 'Borç'), olc('Hareket', 'Alacak'), olc('Hareket', 'Kapanış Bakiye', 'Kapanış Bakiyesi')]));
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
  const v = [...ustBant('CariEkstre', 'Cari Ekstre', 'Bir muhatap seçin  ·  bakiye: dönem öncesi devir + satıra kadar hareketler'),
    ...filtreSerit([['slcMuhatap', kol('Muhatap', 'Muhatap'), 'Muhatap (kod veya ad yazın)', { w: 480 }], ['slcMuhatapTuru', kol('Muhatap', 'MuhatapTuru'), 'Muhatap türü', { w: 200 }]])];
  [['Ekstre Devir', 'Devir', 'book-open', 'gri'], ['Borç', 'Borç', 'trending-up', 'mavi'], ['Alacak', 'Alacak', 'trending-down', 'gul'],
    ['Kapanış Bakiye', 'Bakiye', 'wallet', 'turkuaz']]
    .forEach(([m, e, ad, ton], i) => v.push(...kpi(`kpi${i}`, 20 + i * 475, 212, 459, 110, 'Hareket', m, e, ad, ton)));
  v.push(sutun('colAylik', 1276, 338, 624, 350, 'Aylık borç ve alacak', kol('Tarih', 'Dönem'),
    [olc('Hareket', 'Borç'), olc('Hareket', 'Alacak')], { sira: kol('Tarih', 'Dönem'), renkler: ['#2563EB', '#E11D48'] }));
  v.push(cubuk('barMuhatap', 1276, 704, 624, 356, 'Bakiyeye göre muhataplar', kol('Muhatap', 'MuhatapAdi', 'Muhatap'),
    [olc('Hareket', 'Kapanış Bakiye', 'Bakiye')], { sira: { ...olc('Hareket', 'Kapanış Bakiye'), yon: 'Descending' }, renkler: ['#0D9488'] }));
  v.push(tablo('tblEkstre', 20, 338, 1240, 722, 'Hareketler', [
    kol('Hareket', 'FisTarihi', 'Tarih'), kol('Hareket', 'FisNo', 'Fiş No'), kol('Hareket', 'SatirNo', 'Satır'), kol('Hareket', 'IslemTuruAdi', 'İşlem Türü'),
    kol('Hareket', 'BelgeNo', 'Belge No'), kol('Hareket', 'Aciklama', 'Açıklama'), kol('Hareket', 'VadeTarihi', 'Vade'), kol('Hareket', 'ParaBirimi', 'PB'),
    olc('Hareket', 'Borç'), olc('Hareket', 'Alacak'), olc('Hareket', 'Ekstre Bakiye', 'Bakiye')],
  { toplam: false, sira: kol('Hareket', 'FisTarihi') }));
  sayfa('CariEkstre', 'Cari Ekstre', v);
}

// ---------------------------------------------------------------- rapor dosyalari
yazJson(path.join(rp, '.platform'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json',
  metadata: { type: 'Report', displayName: AD }, config: { version: '2.0', logicalId: G() },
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
  pageOrder: ['AnaMenu', 'FinansMenu', ...FINANS_SAYFA.map(s => s[0])], activePageName: 'AnaMenu',
});
yazJson(path.join(demo, `${AD}.pbip`), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/pbip/pbipProperties/1.0.0/schema.json',
  version: '1.0', artifacts: [{ report: { path: `${AD}.Report` } }], settings: { enableAutoRecovery: true },
});
console.log(`ok -> ${path.join(demo, AD + '.pbip')}  (${tablolar.length} tablo, 6 sayfa, ${ikonKaynaklari.size} ikon)`);
