// Yonetici Paneli (yoneticipanosu.pbip) ilk iskeletini uretir: Import modeli (TMDL) + 5 sayfa (PBIR).
// Kaynak: "Pavezyum Yonetim Dashboardlari PowerBI.docx" -> rpt.Yon_* view'lari (sql/views).
// Operasyonel rapordan (uretimtakipraporu) AYRI rapor ve model: uygulamada yalniz "Yonetim" kitlesine verilir.
// Kullanim: node tools/Gen-YoneticiPanosu.js [--force]   (Power BI Desktop KAPALIYKEN)
//   Rapor zaten varsa durur: Desktop'ta kaydedilen hal esas alinir, sonraki degisiklikler tools/patch-yon-*.js ile.
const fs = require('fs');
const path = require('path');
const { randomUUID: G } = require('crypto');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const AD = 'yoneticipanosu';
const sm = path.join(root, `${AD}.SemanticModel`);
const rp = path.join(root, `${AD}.Report`);
const esk = path.join(root, 'uretimtakipraporu.Report');
try { if (execSync('tasklist /FI "IMAGENAME eq PBIDesktop.exe"').toString().includes('PBIDesktop.exe')) throw new Error('Power BI Desktop acik. Kapatip tekrar calistirin.'); } catch (e) { if (e.message.startsWith('Power BI')) throw e; }
if (fs.existsSync(rp) && !process.argv.includes('--force')) throw new Error(`${AD}.Report zaten var (Desktop'ta kaydedilen hal esastir). Ustune yazmak icin --force.`);

const yaz = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t.replace(/\r\n/g, '\n'), 'utf8'); };
const yazJson = (p, o) => yaz(p, JSON.stringify(o, null, 2) + '\n');

// ============================================================ MODEL
const SIPARIS_KOLON = [
  ['DocEntry', 'int64', { gizli: true }], ['BelgeNo', 'int64', { fmt: '0' }], ['MuhatapKodu', 'string'], ['MuhatapAdi', 'string'],
  ['BelgeTarihi', 'dateTime', { fmt: 'dd.MM.yyyy' }], ['BelgeTeslimTarihi', 'dateTime', { fmt: 'dd.MM.yyyy' }],
  ['BelgeToplami', 'double', { fmt: '#,0.00' }], ['ParaBirimi', 'string'], ['SatirNo', 'int64', { gizli: true }],
  ['KalemKodu', 'string'], ['KalemAdi', 'string'], ['Miktar', 'double', { fmt: '#,0.###' }], ['AcikMiktar', 'double', { fmt: '#,0.###' }],
  ['KarsilananMiktar', 'double', { fmt: '#,0.###' }], ['Birim', 'string'], ['IndirimYuzde', 'double', { fmt: '0.##' }],
  ['BirimFiyat', 'double', { fmt: '#,0.00' }], ['SatirParaBirimi', 'string'], ['SatirToplami', 'double', { fmt: '#,0.00' }],
  ['AcikTutar', 'double', { fmt: '#,0.00' }], ['DepoKodu', 'string'], ['TeslimTarihi', 'dateTime', { fmt: 'dd.MM.yyyy' }],
  ['GecikmeGun', 'int64', { fmt: '0' }], ['GecikmeAraligi', 'string', { sira: 'GecikmeSira' }],
];
const GECIKME_SIRA = 'SWITCH([GecikmeAraligi], "Zamanında", 1, "1-7 gün", 2, "8-30 gün", 3, 4)';
// Siparis olculeri: on ek (A satin alma, S satis). Tutarlar SAP yerel para biriminde (OpenSum / LineTotal).
const siparisOlcu = (T, o) => [
  [`${o}_AcikSatir`, `COUNTROWS(${T}) + 0`, '#,0'],
  [`${o}_AcikBelge`, `DISTINCTCOUNT(${T}[DocEntry]) + 0`, '#,0'],
  [`${o}_AcikTutar`, `SUM(${T}[AcikTutar]) + 0`, '#,0'],
  [`${o}_GecikmisSatir`, `CALCULATE(COUNTROWS(${T}), ${T}[GecikmeGun] > 0) + 0`, '#,0'],
  [`${o}_GecikmisTutar`, `CALCULATE(SUM(${T}[AcikTutar]), ${T}[GecikmeGun] > 0) + 0`, '#,0'],
  [`${o}_OrtGecikmeGun`, `AVERAGEX(FILTER(${T}, ${T}[GecikmeGun] > 0), ${T}[GecikmeGun])`, '#,0'],
];
const TABLOLAR = [
  {
    ad: 'AcikSatinAlma', view: 'rpt.Yon_AcikSatinAlma', kolon: SIPARIS_KOLON, hesap: [['GecikmeSira', GECIKME_SIRA, 'int64']],
    olcu: [...siparisOlcu('AcikSatinAlma', 'A'),
      ['A_Durum', 'IF(ISEMPTY(AcikSatinAlma), "Açık satın alma siparişi yok — SAP\'de satın alma siparişi (OPOR) kullanıldıkça burada görünür.", "")']],
  },
  {
    ad: 'AcikSatis', view: 'rpt.Yon_AcikSatis', kolon: SIPARIS_KOLON, hesap: [['GecikmeSira', GECIKME_SIRA, 'int64']],
    olcu: [...siparisOlcu('AcikSatis', 'S'), ['S_Durum', 'IF(ISEMPTY(AcikSatis), "Açık satış siparişi yok.", "")']],
  },
  {
    ad: 'Stok', view: 'rpt.Yon_Stok',
    kolon: [['KalemKodu', 'string'], ['KalemAdi', 'string'], ['Kalem', 'string'], ['KalemGrubu', 'string'], ['DepoKodu', 'string'], ['Depo', 'string'],
      ['Miktar', 'double', { fmt: '#,0.###' }], ['Rezerve', 'double', { fmt: '#,0.###' }], ['Sipariste', 'double', { fmt: '#,0.###' }],
      ['Kullanilabilir', 'double', { fmt: '#,0.###' }], ['Birim', 'string']],
    olcu: [
      ['K_KalemSayisi', 'DISTINCTCOUNT(Stok[KalemKodu]) + 0', '#,0'],
      ['K_DepoSayisi', 'DISTINCTCOUNT(Stok[DepoKodu]) + 0', '#,0'],
      ['K_HmKalem', 'CALCULATE(DISTINCTCOUNT(Stok[KalemKodu]), Stok[KalemGrubu] = "Hammadde") + 0', '#,0'],
      ['K_Depo04Kalem', 'CALCULATE(DISTINCTCOUNT(Stok[KalemKodu]), Stok[DepoKodu] = "04") + 0', '#,0'],
      ['K_EksiStok', 'CALCULATE(COUNTROWS(Stok), Stok[Kullanilabilir] < 0) + 0', '#,0'],
    ],
  },
  {
    ad: 'UretimEmri', view: 'rpt.Yon_UretimEmri',
    kolon: [['DocEntry', 'int64', { gizli: true }], ['UretimNo', 'int64', { fmt: '0' }], ['Durum', 'string'], ['Tur', 'string'], ['KalemKodu', 'string'],
      ['KalemAdi', 'string'], ['PlanlananMiktar', 'double', { fmt: '#,0.###' }], ['TamamlananMiktar', 'double', { fmt: '#,0.###' }],
      ['KalanMiktar', 'double', { fmt: '#,0.###' }], ['Birim', 'string'], ['SiparisTarihi', 'dateTime', { fmt: 'dd.MM.yyyy' }],
      ['BitisTarihi', 'dateTime', { fmt: 'dd.MM.yyyy' }], ['GecikmeGun', 'int64', { fmt: '0' }], ['BagliBelgeTuru', 'string'],
      ['BagliBelgeNo', 'int64', { fmt: '0' }], ['MuhatapKodu', 'string'], ['DepoKodu', 'string']],
    olcu: [
      ['U_AcikEmir', 'COUNTROWS(UretimEmri) + 0', '#,0'],
      ['U_GecikmisEmir', 'CALCULATE(COUNTROWS(UretimEmri), UretimEmri[GecikmeGun] > 0) + 0', '#,0'],
      ['U_UretimiBitmisAcikEmir', 'CALCULATE(COUNTROWS(UretimEmri), UretimEmri[KalanMiktar] <= 0) + 0', '#,0'],
      ['U_EksikBilesenliEmir', 'CALCULATE(DISTINCTCOUNT(UretimBilesen[DocEntry]), UretimBilesen[Eksik] = 1) + 0', '#,0'],
      ['U_Durum', 'IF(ISEMPTY(UretimEmri), "04 Yarı Mamul deposunda açık üretim emri yok.", "")'],
    ],
  },
  {
    ad: 'UretimBilesen', view: 'rpt.Yon_UretimBilesen',
    kolon: [['DocEntry', 'int64', { gizli: true }], ['SatirNo', 'int64', { gizli: true }], ['BilesenTuru', 'string'], ['KalemKodu', 'string'], ['KalemAdi', 'string'],
      ['TemelMiktar', 'double', { fmt: '#,0.######' }], ['PlanlananMiktar', 'double', { fmt: '#,0.###' }], ['CikilanMiktar', 'double', { fmt: '#,0.###' }],
      ['KalanMiktar', 'double', { fmt: '#,0.###' }], ['Kullanilabilir', 'double', { fmt: '#,0.###' }], ['Eksik', 'int64', { fmt: '0' }],
      ['BirimKodu', 'string'], ['BirimAdi', 'string'], ['DepoKodu', 'string'], ['CikisYontemi', 'string']],
    olcu: [],
  },
];

const nl = '\n';
const tabloTmdl = t => {
  const s = [`table ${t.ad}`, `\tlineageTag: ${G()}`, ''];
  for (const [ad, ifade, fmt] of t.olcu) {
    s.push(`\tmeasure ${ad} = ${ifade}`);
    if (fmt) s.push(`\t\tformatString: ${fmt}`);
    s.push(`\t\tlineageTag: ${G()}`, '');
  }
  for (const [ad, tip, o = {}] of t.kolon) {
    s.push(`\tcolumn ${ad}`, `\t\tdataType: ${tip}`);
    if (o.fmt) s.push(`\t\tformatString: ${o.fmt}`);
    if (o.gizli) s.push('\t\tisHidden');
    s.push(`\t\tlineageTag: ${G()}`, '\t\tsummarizeBy: none', `\t\tsourceColumn: ${ad}`);
    if (o.sira) s.push(`\t\tsortByColumn: ${o.sira}`);
    s.push('', '\t\tannotation SummarizationSetBy = User', '');
  }
  for (const [ad, ifade, tip] of t.hesap || []) {
    s.push(`\tcolumn ${ad} = ${ifade}`, `\t\tdataType: ${tip}`, '\t\tisHidden', `\t\tlineageTag: ${G()}`, '\t\tsummarizeBy: none', '',
      '\t\tannotation SummarizationSetBy = User', '');
  }
  s.push(`\tpartition ${t.ad} = m`, '\t\tmode: import', '\t\tsource =', '\t\t\t\tlet',
    `\t\t\t\t    Kaynak = Sql.Database(SqlServer, SqlDatabase, [Query = "SELECT * FROM ${t.view}"])`, '\t\t\t\tin', '\t\t\t\t    Kaynak', '',
    '\tannotation PBI_ResultType = Table', '');
  return s.join(nl);
};

const d = path.join(sm, 'definition');
yazJson(path.join(sm, '.platform'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json',
  metadata: { type: 'SemanticModel', displayName: AD }, config: { version: '2.0', logicalId: G() },
});
yazJson(path.join(sm, 'definition.pbism'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/semanticModel/definitionProperties/1.0.0/schema.json', version: '4.2', settings: {},
});
yaz(path.join(d, 'database.tmdl'), 'database\n\tcompatibilityLevel: 1606\n\n');
yaz(path.join(d, 'cultures/tr-TR.tmdl'), 'cultureInfo tr-TR\n\n');
// SqlServer / SqlDatabase: operasyonel raporla ayni kaynak -> Service'te ayni gateway baglantisi eslenir.
yaz(path.join(d, 'expressions.tmdl'), [
  'expression SqlServer = "SAP-SERVER" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]', `\tlineageTag: ${G()}`, '',
  '\tannotation PBI_ResultType = Text', '',
  'expression SqlDatabase = "PAV-CANLI" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]', `\tlineageTag: ${G()}`, '',
  '\tannotation PBI_ResultType = Text', ''].join(nl));
for (const t of TABLOLAR) yaz(path.join(d, `tables/${t.ad}.tmdl`), tabloTmdl(t));
// Son yenileme: Service saat dilimi UTC; Turkiye UTC+3.
yaz(path.join(d, 'tables/Yenileme.tmdl'), [
  'table Yenileme', `\tlineageTag: ${G()}`, '',
  '\tmeasure Y_SonYenileme = "Son yenileme: " & FORMAT(MAX(Yenileme[Zaman]), "dd.MM.yyyy HH:mm")', `\t\tlineageTag: ${G()}`, '',
  '\tcolumn Zaman', '\t\tdataType: dateTime', '\t\tformatString: dd.MM.yyyy HH:mm', '\t\tisHidden', `\t\tlineageTag: ${G()}`, '\t\tsummarizeBy: none',
  '\t\tsourceColumn: Zaman', '', '\t\tannotation SummarizationSetBy = User', '',
  '\tpartition Yenileme = m', '\t\tmode: import', '\t\tsource =', '\t\t\t\tlet',
  '\t\t\t\t    Zaman = DateTimeZone.RemoveZone(DateTimeZone.SwitchZone(DateTimeZone.UtcNow(), 3)),',
  '\t\t\t\t    Kaynak = #table(type table [Zaman = datetime], {{Zaman}})', '\t\t\t\tin', '\t\t\t\t    Kaynak', '',
  '\tannotation PBI_ResultType = Table', ''].join(nl));
yaz(path.join(d, 'relationships.tmdl'), [`relationship ${G()}`, '\tfromColumn: UretimBilesen.DocEntry', '\ttoColumn: UretimEmri.DocEntry', ''].join(nl));
const tabloAdlari = [...TABLOLAR.map(t => t.ad), 'Yenileme'];
yaz(path.join(d, 'model.tmdl'), [
  'model Model', '\tculture: tr-TR', '\tdefaultPowerBIDataSourceVersion: powerBI_V3', '\tsourceQueryCulture: tr-TR', '\tvalueFilterBehavior: independent',
  '\tdataAccessOptions', '\t\tlegacyRedirects', '\t\treturnErrorValuesAsNull', '',
  'annotation __PBI_TimeIntelligenceEnabled = 0', '',
  'annotation PBI_ProTooling = ["DevMode"]', '',
  `annotation PBI_QueryOrder = ${JSON.stringify(['SqlServer', 'SqlDatabase', ...tabloAdlari])}`, '',
  ...tabloAdlari.map(t => `ref table ${t}`), '', 'ref cultureInfo tr-TR', ''].join(nl));

// ============================================================ RAPOR
const lit = v => ({ expr: { Literal: { Value: v } } });
const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });
const metin = s => lit(`'${s.replace(/'/g, "''")}'`);
const KAPALI = ['title', 'background', 'border', 'dropShadow', 'visualHeader'];
const kabukYok = () => Object.fromEntries(KAPALI.map(k => [k, [{ properties: { show: lit('false') } }]]));
const SEMA = 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json';
const FONT = "'Segoe UI', wf_segoe-ui_normal, helvetica, arial, sans-serif";
const FONT_B = "'Segoe UI Semibold', wf_segoe-ui_semibold, helvetica, arial, sans-serif";
const C = { zemin: '#F4F6FA', bant: '#0B1220', vurgu: '#2563EB', kart: '#FFFFFF', cizgi: '#E2E8F0', baslik: '#1A2747', yazi: '#334155', soluk: '#64748B', acik: '#94A3B8' };
// Gecikme araliklari: durum renkleri (iyi / uyari / ciddi / kritik) - her zaman etiketiyle birlikte gosterilir.
const GECIKME_RENK = [['Zamanında', '#0CA30C'], ['1-7 gün', '#FAB219'], ['8-30 gün', '#EC835A'], ['30+ gün', '#D03B3B']];

const kol = (T, p, ad) => ({ field: { Column: { Expression: { SourceRef: { Entity: T } }, Property: p } }, queryRef: `${T}.${p}`, nativeQueryRef: p, ...(ad ? { displayName: ad } : {}) });
const olc = (T, p, ad) => ({ field: { Measure: { Expression: { SourceRef: { Entity: T } }, Property: p } }, queryRef: `${T}.${p}`, nativeQueryRef: p, ...(ad ? { displayName: ad } : {}) });
const filtre = (ad, T, p, deger) => ({
  name: ad, field: { Column: { Expression: { SourceRef: { Entity: T } }, Property: p } }, type: 'Categorical',
  filter: { Version: 2, From: [{ Name: 'f', Entity: T, Type: 0 }], Where: [{ Condition: { In: { Expressions: [{ Column: { Expression: { SourceRef: { Source: 'f' } }, Property: p } }], Values: [[lit(`'${deger}'`).expr]] } } }] },
});

let z = 0;
const kap = (name, x, y, w, h, visual, ek = {}) => ({ $schema: SEMA, name, position: { x, y, z: (z += 10), height: h, width: w, tabOrder: z }, visual: { ...visual, drillFilterOtherVisuals: true }, ...ek });
const sekil = (name, x, y, w, h, dolgu, { cizgi, kose = 16 } = {}) => kap(name, x, y, w, h, {
  visualType: 'shape',
  objects: {
    shape: [{ properties: { tileShape: lit("'rectangleRounded'"), roundEdge: lit(`${kose}L`) } }],
    fill: [{ properties: { fillColor: renk(dolgu), transparency: lit('0D') }, selector: { id: 'default' } }],
    outline: [{ properties: cizgi ? { show: lit('true'), lineColor: renk(cizgi), weight: lit('1D') } : { show: lit('false') }, selector: { id: 'default' } }],
  },
  visualContainerObjects: kabukYok(),
});
const yazi = (name, x, y, w, h, parcalar) => kap(name, x, y, w, h, {
  visualType: 'textbox',
  objects: { general: [{ properties: { paragraphs: [{ textRuns: parcalar.map(([value, boyut, color, kalin]) => ({ value, textStyle: { fontFamily: kalin ? FONT_B : FONT, fontSize: `${boyut}pt`, color, ...(kalin ? { fontWeight: 'bold' } : {}) } })) }] } }] },
  visualContainerObjects: kabukYok(),
});
const gezinti = (name, x, y, w, h, hedef) => kap(name, x, y, w, h, {
  visualType: 'actionButton',
  objects: {
    icon: [{ properties: { shapeType: lit("'blank'") }, selector: { id: 'default' } }],
    text: [{ properties: { show: lit('false') }, selector: { id: 'default' } }],
    fill: [
      { properties: { show: lit('true'), fillColor: renk('#FFFFFF'), transparency: lit('100D') }, selector: { id: 'default' } },
      { properties: { show: lit('true'), fillColor: renk('#60A5FA'), transparency: lit('85D') }, selector: { id: 'hover' } },
      { properties: { show: lit('true'), fillColor: renk('#000000'), transparency: lit('85D') }, selector: { id: 'press' } },
    ],
    outline: [{ properties: { show: lit('false') }, selector: { id: 'default' } }],
  },
  visualContainerObjects: {
    ...kabukYok(),
    visualLink: [{ properties: { show: lit('true'), type: lit("'PageNavigation'"), navigationSection: lit(`'${hedef}'`) } }],
  },
}, { howCreated: 'InsertVisualButton' });
const kart = (name, x, y, w, h, T, m, etiket, { deger = C.baslik, boyut = 28 } = {}) => kap(name, x, y, w, h, {
  visualType: 'card',
  query: { queryState: { Values: { projections: [olc(T, m, etiket)] } } },
  objects: {
    labels: [{ properties: { color: renk(deger), fontSize: lit(`${boyut}D`), labelDisplayUnits: lit('1D') } }],
    categoryLabels: [{ properties: { show: lit('true'), color: renk(C.soluk), fontSize: lit('11D') } }],
  },
  visualContainerObjects: {
    ...kabukYok(),
    background: [{ properties: { show: lit('true'), color: renk(C.kart), transparency: lit('0D') } }],
    border: [{ properties: { show: lit('true'), color: renk(C.cizgi), radius: lit('16D') } }],
  },
});
// Metin olcusu (bos durum / son yenileme): cerceve ve kategori etiketi yok.
const durumKart = (name, x, y, w, h, T, m, color, boyut = 12) => kap(name, x, y, w, h, {
  visualType: 'card',
  query: { queryState: { Values: { projections: [olc(T, m)] } } },
  objects: { labels: [{ properties: { color: renk(color), fontSize: lit(`${boyut}D`) } }], categoryLabels: [{ properties: { show: lit('false') } }] },
  visualContainerObjects: kabukYok(),
});
const cerceve = baslik => ({
  ...kabukYok(),
  title: [{ properties: { show: lit('true'), text: metin(baslik), fontColor: renk(C.baslik), fontSize: lit('12D') } }],
  background: [{ properties: { show: lit('true'), color: renk(C.kart), transparency: lit('0D') } }],
  border: [{ properties: { show: lit('true'), color: renk(C.cizgi), radius: lit('16D') } }],
  visualHeader: [{ properties: { show: lit('true') } }],
});
const TABLO_STIL = {
  columnHeaders: [{ properties: { fontColor: renk('#FFFFFF'), backColor: renk(C.baslik), fontSize: lit('10D'), fontFamily: lit(`'''Segoe UI Semibold'', wf_segoe-ui_semibold, helvetica, arial, sans-serif'`) } }],
  values: [{ properties: { fontColorPrimary: renk(C.yazi), backColorPrimary: renk('#FFFFFF'), fontColorSecondary: renk(C.yazi), backColorSecondary: renk('#F8FAFC'), fontSize: lit('10D') } }],
  grid: [{ properties: { gridVertical: lit('false'), gridHorizontal: lit('true'), gridHorizontalColor: renk(C.cizgi), outlineColor: renk(C.cizgi), rowPadding: lit('4D') } }],
};
const tablo = (name, x, y, w, h, baslik, kolonlar, { toplam = false, filtreler } = {}) => kap(name, x, y, w, h, {
  visualType: 'tableEx',
  query: { queryState: { Values: { projections: kolonlar } } },
  objects: { ...TABLO_STIL, total: [{ properties: { totals: lit(toplam ? 'true' : 'false') } }] },
  visualContainerObjects: cerceve(baslik),
}, filtreler ? { filterConfig: { filters: filtreler } } : {});
// Yatay cubuk: tek seri, tek renk (ya da gecikme kovalarinda durum renkleri), degerler cubuk ucunda.
const cubuk = (name, x, y, w, h, baslik, kategori, deger, { renkler, filtreler } = {}) => kap(name, x, y, w, h, {
  visualType: 'clusteredBarChart',
  query: { queryState: { Category: { projections: [{ ...kategori, active: true }] }, Y: { projections: [deger] } } },
  objects: {
    dataPoint: [
      { properties: { fill: renk(C.vurgu) } },
      ...(renkler || []).map(([deger_, hex]) => ({
        properties: { fill: renk(hex) },
        selector: { data: [{ scopeId: { Comparison: { ComparisonKind: 0, Left: { Column: { Expression: { SourceRef: { Entity: kategori.field.Column.Expression.SourceRef.Entity } }, Property: kategori.field.Column.Property } }, Right: lit(`'${deger_}'`).expr } } }] },
      })),
    ],
    labels: [{ properties: { show: lit('true'), color: renk(C.yazi), fontSize: lit('10D') } }],
    valueAxis: [{ properties: { show: lit('false'), gridlineShow: lit('false') } }],
    categoryAxis: [{ properties: { fontSize: lit('10D'), labelColor: renk(C.yazi), showAxisTitle: lit('false') } }],
    legend: [{ properties: { show: lit('false') } }],
  },
  visualContainerObjects: cerceve(baslik),
}, filtreler ? { filterConfig: { filters: filtreler } } : {});
const dilimleyici = (name, x, y, w, h, proj, baslik) => kap(name, x, y, w, h, {
  visualType: 'slicer',
  query: { queryState: { Values: { projections: [{ ...proj, displayName: baslik, active: true }] } } },
  objects: {
    data: [{ properties: { mode: lit("'Dropdown'") } }],
    general: [{ properties: { selfFilterEnabled: lit('true') } }],   // arama kutusu
    header: [{ properties: { show: lit('true'), fontColor: renk(C.soluk), textSize: lit('10D') } }],
  },
  visualContainerObjects: kabukYok(),
});

const SAYFALAR = [
  ['Ozet', 'Özet'], ['SatinAlma', 'Satın Alma'], ['Satis', 'Satış'], ['Stok', 'Stok'], ['Uretim04', 'Yarı Mamul Üretim'],
];
// Ust bant: baslik, aciklama, son yenileme, sayfa gezinti dugmeleri (aktif sayfa mavi).
const ustBant = (aktif, baslik, aciklama) => {
  const v = [
    kap('shpUstBant', 0, 0, 1920, 96, {
      visualType: 'shape',
      objects: { shape: [{ properties: { tileShape: lit("'rectangle'") } }], fill: [{ properties: { fillColor: renk(C.bant), transparency: lit('0D') }, selector: { id: 'default' } }], outline: [{ properties: { show: lit('false') }, selector: { id: 'default' } }] },
      visualContainerObjects: kabukYok(),
    }),
    sekil('shpUstVurgu', 32, 22, 6, 52, C.vurgu, { kose: 3 }),
    yazi('txtSayfaBaslik', 52, 10, 760, 46, [[baslik, 22, '#FFFFFF', true]]),
    yazi('txtSayfaAciklama', 52, 50, 760, 36, [[aciklama, 11, C.acik]]),
    durumKart('crdSonYenileme', 820, 52, 260, 32, 'Yenileme', 'Y_SonYenileme', C.acik, 10),
  ];
  const w = 156, bosluk = 8, x0 = 1900 - SAYFALAR.length * (w + bosluk) + bosluk;
  SAYFALAR.forEach(([ad, etiket], i) => {
    const x = x0 + i * (w + bosluk);
    const secili = ad === aktif;
    v.push(kap(`shpNav${ad}`, x, 26, w, 44, {
      visualType: 'shape',
      objects: {
        shape: [{ properties: { tileShape: lit("'rectangleRounded'"), roundEdge: lit('10L') } }],
        fill: [{ properties: { fillColor: renk(secili ? C.vurgu : '#1A2747'), transparency: lit('0D') }, selector: { id: 'default' } }],
        outline: [{ properties: { show: lit('false') }, selector: { id: 'default' } }],
      },
      visualContainerObjects: kabukYok(),
    }));
    v.push(yazi(`txtNav${ad}`, x, 32, w, 34, [[etiket, 11, secili ? '#FFFFFF' : '#CBD5E1', secili]]));
    if (!secili) v.push(gezinti(`btnNav${ad}`, x, 26, w, 44, ad));
  });
  // Textbox paragraflari ortalanir
  for (const g of v) if (g.name.startsWith('txtNav')) g.visual.objects.general[0].properties.paragraphs[0].horizontalTextAlignment = 'center';
  return v;
};

const sayfa = (ad, gorunen, gorseller, ek = {}) => {
  const dir = path.join(rp, 'definition/pages', ad);
  yazJson(path.join(dir, 'page.json'), {
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.1.0/schema.json',
    name: ad, displayName: gorunen, displayOption: 'FitToPage', height: 1080, width: 1920, ...ek,
    objects: { background: [{ properties: { color: renk(C.zemin), transparency: lit('0D') } }], outspace: [{ properties: { color: renk(C.zemin), transparency: lit('0D') } }] },
  });
  const isimler = new Set();
  for (const g of gorseller) {
    if (isimler.has(g.name)) throw new Error(`${ad}: ayni gorsel adi ${g.name}`);
    isimler.add(g.name);
    yazJson(path.join(dir, 'visuals', g.name, 'visual.json'), g);
  }
};

// ---------- 1) Ozet
{
  z = 0;
  const v = ustBant('Ozet', 'Yönetici Paneli', 'Açık siparişler, stok ve yarı mamul üretimin özeti  ·  Kartlara tıklayın: ilgili sayfa açılır');
  const kartlar = [
    ['Satis', 'AcikSatis', 'S_AcikSatir', 'Açık satış satırı'],
    ['Satis', 'AcikSatis', 'S_AcikTutar', 'Sevk edilmeyen tutar (yerel PB)'],
    ['Satis', 'AcikSatis', 'S_GecikmisSatir', 'Gecikmiş satış satırı', '#D03B3B'],
    ['SatinAlma', 'AcikSatinAlma', 'A_AcikSatir', 'Açık satın alma satırı'],
    ['Uretim04', 'UretimEmri', 'U_AcikEmir', 'Açık üretim emri (04)'],
    ['Uretim04', 'UretimEmri', 'U_EksikBilesenliEmir', 'Bileşeni eksik emir', '#D03B3B'],
    ['Stok', 'Stok', 'K_KalemSayisi', 'Stokta kalem'],
    ['Uretim04', 'Stok', 'K_Depo04Kalem', '04 deposunda kalem'],
  ];
  const kw = 218, kb = 16;
  kartlar.forEach(([hedef, T, m, etiket, renk_], i) => {
    const x = 20 + i * (kw + kb + 2);
    v.push(kart(`crd${m}`, x, 116, kw, 150, T, m, etiket, renk_ ? { deger: renk_ } : {}));
    v.push(gezinti(`btn${m}`, x, 116, kw, 150, hedef));
  });
  v.push(cubuk('barSatisGecikme', 20, 290, 620, 360, 'Açık satış satırları — gecikme', kol('AcikSatis', 'GecikmeAraligi'), olc('AcikSatis', 'S_AcikSatir', 'Satır'), { renkler: GECIKME_RENK }));
  v.push(cubuk('barSatisMusteri', 656, 290, 620, 360, 'Sevk edilmeyen tutar — müşteri', kol('AcikSatis', 'MuhatapAdi'), olc('AcikSatis', 'S_AcikTutar', 'Tutar')));
  v.push(cubuk('barSatinAlmaGecikme', 1292, 290, 608, 360, 'Açık satın alma satırları — gecikme', kol('AcikSatinAlma', 'GecikmeAraligi'), olc('AcikSatinAlma', 'A_AcikSatir', 'Satır'), { renkler: GECIKME_RENK }));
  v.push(durumKart('crdSatinAlmaDurum', 1310, 600, 580, 40, 'AcikSatinAlma', 'A_Durum', C.soluk, 10));
  v.push(cubuk('barStokGrup', 20, 666, 620, 394, 'Stoktaki kalem sayısı — kalem grubu', kol('Stok', 'KalemGrubu'), olc('Stok', 'K_KalemSayisi', 'Kalem')));
  v.push(tablo('tblUretimOzet', 656, 666, 1244, 394, 'Açık üretim emirleri — 04 Yarı Mamul', [
    kol('UretimEmri', 'UretimNo', 'Üretim No'), kol('UretimEmri', 'Durum'), kol('UretimEmri', 'KalemKodu', 'Kalem'), kol('UretimEmri', 'KalemAdi', 'Kalem Adı'),
    kol('UretimEmri', 'PlanlananMiktar', 'Planlanan'), kol('UretimEmri', 'TamamlananMiktar', 'Tamamlanan'), kol('UretimEmri', 'BitisTarihi', 'Bitiş'),
    kol('UretimEmri', 'GecikmeGun', 'Gecikme (gün)')]));
  sayfa('Ozet', 'Özet', v);
}

// ---------- 2-3) Siparis sayfalari (ayni duzen)
const siparisSayfasi = (ad, gorunen, T, o, baslik, aciklama, muhatap) => {
  z = 0;
  const v = ustBant(ad, baslik, aciklama);
  v.push(sekil('shpFiltreKart', 20, 112, 1880, 96, C.kart, { cizgi: C.cizgi }));
  v.push(dilimleyici('slcMuhatap', 36, 120, 420, 80, kol(T, 'MuhatapAdi'), muhatap));
  v.push(dilimleyici('slcKalem', 472, 120, 420, 80, kol(T, 'KalemKodu'), 'Kalem'));
  v.push(dilimleyici('slcGecikme', 908, 120, 300, 80, kol(T, 'GecikmeAraligi'), 'Gecikme'));
  v.push(durumKart(`crd${o}Durum`, 1224, 140, 660, 44, T, `${o}_Durum`, C.soluk, 11));
  const kartlar = [[`${o}_AcikBelge`, 'Açık belge'], [`${o}_AcikSatir`, 'Açık satır'], [`${o}_AcikTutar`, 'Açık tutar (yerel PB)'],
    [`${o}_GecikmisSatir`, 'Gecikmiş satır', '#D03B3B'], [`${o}_GecikmisTutar`, 'Gecikmiş tutar (yerel PB)', '#D03B3B'], [`${o}_OrtGecikmeGun`, 'Ort. gecikme (gün)']];
  const kw = 300;
  kartlar.forEach(([m, e, r], i) => v.push(kart(`crd${m}`, 20 + i * (kw + 16), 224, kw, 130, T, m, e, r ? { deger: r, boyut: 26 } : { boyut: 26 })));
  v.push(tablo(`tbl${ad}`, 20, 370, 1500, 690, `Açık satırlar — teslim tarihine göre gecikme`, [
    kol(T, 'BelgeNo', 'Belge No'), kol(T, 'MuhatapKodu', 'Muhatap'), kol(T, 'MuhatapAdi', 'Muhatap Adı'), kol(T, 'BelgeTarihi', 'Belge Tarihi'),
    kol(T, 'KalemKodu', 'Kalem'), kol(T, 'KalemAdi', 'Kalem Adı'), kol(T, 'Miktar'), kol(T, 'AcikMiktar', 'Açık Miktar'), kol(T, 'Birim'),
    kol(T, 'BirimFiyat', 'Birim Fiyat'), kol(T, 'SatirParaBirimi', 'PB'), kol(T, 'IndirimYuzde', 'İnd. %'), kol(T, 'SatirToplami', 'Satır Toplamı'),
    kol(T, 'AcikTutar', 'Açık Tutar'), kol(T, 'TeslimTarihi', 'Teslim'), kol(T, 'GecikmeGun', 'Gecikme (gün)'), kol(T, 'GecikmeAraligi', 'Gecikme')]));
  v.push(cubuk(`bar${ad}Gecikme`, 1536, 370, 364, 690, 'Gecikme dağılımı (satır)', kol(T, 'GecikmeAraligi'), olc(T, `${o}_AcikSatir`, 'Satır'), { renkler: GECIKME_RENK }));
  sayfa(ad, gorunen, v);
};
siparisSayfasi('SatinAlma', 'Satın Alma Siparişleri', 'AcikSatinAlma', 'A', 'Açık Satın Alma Siparişleri',
  'SAP satın alma siparişleri (OPOR)  ·  açık satırlar ve teslim tarihine göre gecikme', 'Tedarikçi');
siparisSayfasi('Satis', 'Satış Siparişleri', 'AcikSatis', 'S', 'Açık Satış Siparişleri',
  'SAP satış siparişleri (ORDR)  ·  sevk edilmeyen bakiye ve teslim tarihine göre gecikme', 'Müşteri');

// ---------- 4) Stok
{
  z = 0;
  const T = 'Stok';
  const v = ustBant('Stok', 'Stok Durumu', 'Kalem × depo eldeki miktar  ·  HM stoğu için Kalem Grubu = Hammadde seçin');
  v.push(sekil('shpFiltreKart', 20, 112, 1880, 96, C.kart, { cizgi: C.cizgi }));
  v.push(dilimleyici('slcKalem', 36, 120, 560, 80, kol(T, 'Kalem'), 'Kalem (kod veya ad yazın)'));
  v.push(dilimleyici('slcGrup', 612, 120, 360, 80, kol(T, 'KalemGrubu'), 'Kalem Grubu'));
  v.push(dilimleyici('slcDepo', 988, 120, 360, 80, kol(T, 'Depo'), 'Depo'));
  [['K_KalemSayisi', 'Kalem'], ['K_DepoSayisi', 'Depo'], ['K_HmKalem', 'Hammadde kalemi'], ['K_EksiStok', 'Kullanılabilir < 0 (satır)', '#D03B3B']]
    .forEach(([m, e, r], i) => v.push(kart(`crd${m}`, 20 + i * 230, 224, 214, 130, T, m, e, r ? { deger: r, boyut: 26 } : { boyut: 26 })));
  v.push(tablo('tblStok', 20, 370, 1880, 690, 'Kalem × depo stok', [
    kol(T, 'KalemKodu', 'Kalem Kodu'), kol(T, 'KalemAdi', 'Kalem Adı'), kol(T, 'KalemGrubu', 'Kalem Grubu'), kol(T, 'DepoKodu', 'Depo Kodu'),
    kol(T, 'Depo', 'Depo Adı'), kol(T, 'Miktar'), kol(T, 'Rezerve'), kol(T, 'Sipariste', 'Siparişte'), kol(T, 'Kullanilabilir', 'Kullanılabilir'), kol(T, 'Birim')]));
  sayfa('Stok', 'Stok', v);
}

// ---------- 5) Yari mamul uretim (04)
{
  z = 0;
  const v = ustBant('Uretim04', 'Yarı Mamul Üretim — 04 Deposu', 'Açık üretim emirleri ve bileşenleri  ·  Emir satırına tıklayın: bileşenler o emre daralır');
  [['U_AcikEmir', 'Açık üretim emri'], ['U_GecikmisEmir', 'Bitiş tarihi geçmiş', '#D03B3B'], ['U_UretimiBitmisAcikEmir', 'Üretimi bitmiş, kapatılmamış'],
    ['U_EksikBilesenliEmir', 'Bileşeni eksik emir', '#D03B3B']]
    .forEach(([m, e, r], i) => v.push(kart(`crd${m}`, 20 + i * 230, 112, 214, 130, 'UretimEmri', m, e, r ? { deger: r, boyut: 26 } : { boyut: 26 })));
  v.push(kart('crdK_Depo04Kalem', 940, 112, 214, 130, 'Stok', 'K_Depo04Kalem', '04 deposunda kalem', { boyut: 26 }));
  v.push(durumKart('crdUretimDurum', 1170, 150, 720, 44, 'UretimEmri', 'U_Durum', C.soluk, 11));
  v.push(tablo('tblEmir', 20, 258, 1240, 380, 'Açık üretim emirleri (Planlandı / Serbest bırakıldı)', [
    kol('UretimEmri', 'UretimNo', 'Üretim No'), kol('UretimEmri', 'Durum'), kol('UretimEmri', 'Tur', 'Tür'), kol('UretimEmri', 'KalemKodu', 'Kalem'),
    kol('UretimEmri', 'KalemAdi', 'Kalem Adı'), kol('UretimEmri', 'PlanlananMiktar', 'Planlanan'), kol('UretimEmri', 'TamamlananMiktar', 'Tamamlanan'),
    kol('UretimEmri', 'Birim'), kol('UretimEmri', 'SiparisTarihi', 'Sipariş Tarihi'), kol('UretimEmri', 'BitisTarihi', 'Bitiş Tarihi'),
    kol('UretimEmri', 'GecikmeGun', 'Gecikme (gün)'), kol('UretimEmri', 'BagliBelgeTuru', 'Bağlı Belge'), kol('UretimEmri', 'BagliBelgeNo', 'Bağlı No'),
    kol('UretimEmri', 'MuhatapKodu', 'Muhatap')]));
  v.push(tablo('tblBilesen', 20, 654, 1240, 406, 'Bileşenler (Eksik = 1: kalan ihtiyaç kullanılabilir stoktan fazla)', [
    kol('UretimBilesen', 'BilesenTuru', 'Tür'), kol('UretimBilesen', 'KalemKodu', 'Kalem'), kol('UretimBilesen', 'KalemAdi', 'Kalem Adı'),
    kol('UretimBilesen', 'TemelMiktar', 'Temel Miktar'), kol('UretimBilesen', 'PlanlananMiktar', 'Planlanan'), kol('UretimBilesen', 'CikilanMiktar', 'Çıkılan'),
    kol('UretimBilesen', 'KalanMiktar', 'Kalan'), kol('UretimBilesen', 'Kullanilabilir', 'Kullanılabilir'), kol('UretimBilesen', 'Eksik'),
    kol('UretimBilesen', 'BirimKodu', 'Birim'), kol('UretimBilesen', 'BirimAdi', 'Birim Adı'), kol('UretimBilesen', 'DepoKodu', 'Depo'),
    kol('UretimBilesen', 'CikisYontemi', 'Çıkış Yöntemi')]));
  v.push(tablo('tblDepo04', 1276, 258, 624, 802, '04 Yarı Mamul deposu — stoktaki kalemler', [
    kol('Stok', 'KalemKodu', 'Kalem Kodu'), kol('Stok', 'KalemAdi', 'Kalem Adı'), kol('Stok', 'Miktar'), kol('Stok', 'Birim')],
  { toplam: false, filtreler: [filtre('depo04', 'Stok', 'DepoKodu', '04')] }));
  sayfa('Uretim04', 'Yarı Mamul Üretim (04)', v);
}

// ---------- rapor dosyalari
yazJson(path.join(rp, '.platform'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json',
  metadata: { type: 'Report', displayName: AD }, config: { version: '2.0', logicalId: G() },
});
yazJson(path.join(rp, 'definition.pbir'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definitionProperties/2.0.0/schema.json',
  version: '4.0', datasetReference: { byPath: { path: `../${AD}.SemanticModel` } },
});
yazJson(path.join(rp, 'definition/version.json'), { $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/versionMetadata/1.0.0/schema.json', version: '2.0.0' });
const rapor = JSON.parse(fs.readFileSync(path.join(esk, 'definition/report.json'), 'utf8'));
rapor.resourcePackages = rapor.resourcePackages.filter(r => r.type === 'SharedResources');
yazJson(path.join(rp, 'definition/report.json'), rapor);
const tema = 'StaticResources/SharedResources/BaseThemes/Fluent2-CY26SU10.json';
fs.mkdirSync(path.dirname(path.join(rp, tema)), { recursive: true });
fs.copyFileSync(path.join(esk, tema), path.join(rp, tema));
yazJson(path.join(rp, 'definition/pages/pages.json'), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/pagesMetadata/1.1.0/schema.json',
  pageOrder: SAYFALAR.map(s => s[0]), activePageName: 'Ozet',
});
yazJson(path.join(root, `${AD}.pbip`), {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/pbip/pbipProperties/1.0.0/schema.json',
  version: '1.0', artifacts: [{ report: { path: `${AD}.Report` } }], settings: { enableAutoRecovery: true },
});
console.log(`ok -> ${path.join(root, AD + '.pbip')}`);
