// Yama (2026-10-19): Matrix'te bir satirin uzerine gelince o partinin Olcu Kontrol Formu (rapor sayfasi ipucu).
//  - OlcuForm / OlcuFormSatir (Import): rpt.OlcuKontrolFormu / rpt.OlcuKontrolSatir
//  - UretimZinciri: _IpucuSeviye, AktifFormNo -> ipucu sayfasinda hangi Lvl satirinin uzerinde olundugu
//    ISFILTERED ile bulunur (ipucu sayfasinda ISINSCOPE calismaz), o seviyenin OlcuKontrolNoLvl'u alinir.
//  - F_* (baslik) ve S_* (olcum satiri) olculeri secili formu gosterir; tablo yalniz o formun satirlarini
//    gosterir (diger Sira'larda tum olculer bos kalir, Power BI bos satirlari gizler).
//  - "Olcu Kontrol Ipucu" sayfasi (Tooltip, gizli) + Matrix'te visualTooltip.
// Kullanim: node tools/patch-olcu-ipucu.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const root = path.resolve(__dirname, '..');
const sm = path.join(root, 'uretimtakipraporu.SemanticModel/definition');
const def = path.join(root, 'uretimtakipraporu.Report/definition');
const SAYFA = 'OlcuKontrolIpucu';
const ZINCIR = '5e7cc962024c6e9a60df';
const MAXLVL = 20;
const SCHEMA = 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json';

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8'); };
const lit = v => ({ expr: { Literal: { Value: v } } });
const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });
const NL = '\n';

// ---------- TMDL yardimcilari ----------
const kolon = (n, t, fmt) => [`\tcolumn ${n}`, `\t\tdataType: ${t}`, ...(fmt ? [`\t\tformatString: ${fmt}`] : []),
  `\t\tlineageTag: ${randomUUID()}`, '\t\tsummarizeBy: none', `\t\tsourceColumn: ${n}`, '', '\t\tannotation SummarizationSetBy = User', '', ''].join(NL);
const olcu = (n, ifade, { fmt, gizli } = {}) => {
  const satirlar = ifade.split('\n');
  const govde = satirlar.length === 1 ? [`\tmeasure ${n} = ${ifade}`]
    : [`\tmeasure ${n} =`, ...satirlar.map(s => `\t\t\t${s}`)];
  return [...govde, ...(fmt ? [`\t\tformatString: ${fmt}`] : []), ...(gizli ? ['\t\tisHidden'] : []), `\t\tlineageTag: ${randomUUID()}`, '', ''].join(NL);
};
const tablo = (ad, sorgu, olculer, kolonlar) => [
  `table ${ad}`, `\tlineageTag: ${randomUUID()}`, '', '',
].join(NL) + olculer.join('') + kolonlar.join('') + [
  `\tpartition ${ad} = m`, '\t\tmode: import', '\t\tsource =', '\t\t\t\tlet',
  `\t\t\t\t    Kaynak = Sql.Database(SqlServer, SqlDatabase, [Query = "${sorgu}"])`,
  '\t\t\t\tin', '\t\t\t\t    Kaynak', '', '\tannotation PBI_ResultType = Table', '',
].join(NL);

// secili forma gore deger: VAR f = [AktifFormNo] ... CALCULATE(MAX(T[c]), T[FormNo] = f)
const secili = (t, c) => `VAR f = [AktifFormNo]\nRETURN IF(NOT ISBLANK(f), CALCULATE(MAX(${t}[${c}]), ${t}[FormNo] = f))`;

// ---------- 1) tablolar ----------
const FORM_KOLON = [
  ['FormNo', 'int64'], ['Kalem', 'string'], ['KalemAdi', 'string'], ['Parti', 'string'], ['BelgeTuru', 'string'],
  ['BelgeNo', 'string'], ['DuzenlemeTarihi', 'dateTime', 'dd.MM.yyyy'], ['Durum', 'string'], ['GirisTuru', 'string'],
  ['Karar', 'string'], ['KararNedeni', 'string'], ['Onay', 'string'], ['KontrolSeviye', 'string'], ['KNS', 'string'],
  ['NumuneSayisi', 'int64'], ['KabulSayisi', 'double', '#,0.##'], ['RedSayisi', 'double', '#,0.##'],
  ['KabulMiktari', 'double', '#,0.##'], ['TamirMiktari', 'double', '#,0.##'], ['HataMiktari', 'double', '#,0.##'],
  ['Olusturan', 'string'], ['UretimSefi', 'string'], ['TeslimEden', 'string'], ['Tedarikci', 'string'], ['Aciklama', 'string'],
];
const SATIR_KOLON = [
  ['FormNo', 'int64'], ['Sira', 'int64'], ['KontrolAlani', 'string'], ['MakineTakimi', 'string'],
  ['NominalDeger', 'double', '#,0.00##'], ['ToleransArti', 'double', '#,0.00##'], ['ToleransEksi', 'double', '#,0.00##'],
  ['Birim', 'string'], ['Olcu1', 'double', '#,0.00##'], ['KR1', 'string'], ['Olcu2', 'double', '#,0.00##'], ['KR2', 'string'],
  ['Olcu3', 'double', '#,0.00##'], ['KR3', 'string'], ['KNS', 'string'],
];
// [olcu adi, kolon, gorunen ad, format]
const F_OLCU = [
  ['F_Kalem', 'Kalem', 'Ürün Kodu'], ['F_KalemAdi', 'KalemAdi', 'Ürün Tanımı'], ['F_Parti', 'Parti', 'Parti'],
  ['F_BelgeNo', 'BelgeNo', 'Belge No (OWOR)'], ['F_GirisTuru', 'GirisTuru', 'Giriş Türü'], ['F_Durum', 'Durum', 'Durum'],
  ['F_Karar', 'Karar', 'Karar'], ['F_KararNedeni', 'KararNedeni', 'Karar Nedeni'], ['F_KontrolSeviye', 'KontrolSeviye', 'Kontrol Seviye'],
  ['F_KNS', 'KNS', 'KNS'], ['F_NumuneSayisi', 'NumuneSayisi', 'Numune Sayısı', '#,0'], ['F_KabulSayisi', 'KabulSayisi', 'Kabul Sayısı', '#,0.##'],
  ['F_RedSayisi', 'RedSayisi', 'Red Sayısı', '#,0.##'], ['F_Olusturan', 'Olusturan', 'Oluşturan'], ['F_UretimSefi', 'UretimSefi', 'Üretim Şefi'],
  ['F_TeslimEden', 'TeslimEden', 'Teslim Eden'], ['F_DuzenlemeTarihi', 'DuzenlemeTarihi', 'Düzenleme Tarihi', 'dd.MM.yyyy'],
];
const S_OLCU = [
  ['S_KontrolAlani', 'KontrolAlani', 'Kont. Alanı'], ['S_MakineTakimi', 'MakineTakimi', 'Makine Takımı'],
  ['S_Nominal', 'NominalDeger', 'Nom. Değeri', '#,0.00##'], ['S_ToleransArti', 'ToleransArti', 'Tolerans(+)', '#,0.00##'],
  ['S_ToleransEksi', 'ToleransEksi', 'Tolerans(-)', '#,0.00##'], ['S_Birim', 'Birim', 'Birim'],
  ['S_Olcu1', 'Olcu1', 'Ölçü 1', '#,0.00##'], ['S_KR1', 'KR1', 'K/R'], ['S_Olcu2', 'Olcu2', 'Ölçü 2', '#,0.00##'], ['S_KR2', 'KR2', 'K/R 2'],
  ['S_Olcu3', 'Olcu3', 'Ölçü 3', '#,0.00##'], ['S_KR3', 'KR3', 'K/R 3'],
];
{
  const formOlcu = [
    olcu('F_Baslik', 'VAR f = [AktifFormNo]\nRETURN IF(ISBLANK(f), "Bu satırdaki parti için ölçü kontrol formu yok", "Ölçü Kontrol Formu  ·  Rapor No " & FORMAT(f, "0"))'),
    ...F_OLCU.map(([n, c, , fmt]) => olcu(n, secili('OlcuForm', c), { fmt })),
  ];
  fs.writeFileSync(path.join(sm, 'tables/OlcuForm.tmdl'), tablo('OlcuForm',
    'SELECT * FROM rpt.OlcuKontrolFormu', formOlcu, FORM_KOLON.map(([n, t, f]) => kolon(n, t, f))), 'utf8');
  const satirOlcu = S_OLCU.map(([n, c, , fmt]) => olcu(n, secili('OlcuFormSatir', c), { fmt }));
  fs.writeFileSync(path.join(sm, 'tables/OlcuFormSatir.tmdl'), tablo('OlcuFormSatir',
    'SELECT * FROM rpt.OlcuKontrolSatir', satirOlcu, SATIR_KOLON.map(([n, t, f]) => kolon(n, t, f))), 'utf8');
}

// ---------- 2) UretimZinciri: aktif form ----------
{
  const p = path.join(sm, 'tables/UretimZinciri.tmdl');
  let t = fs.readFileSync(p, 'utf8');
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  const azalan = Array.from({ length: MAXLVL }, (_, i) => MAXLVL - i);
  const yeni = [];
  if (!t.includes('measure _IpucuSeviye')) {
    yeni.push(olcu('_IpucuSeviye',
      'SWITCH(TRUE(),\n' + azalan.map(k => `\tISFILTERED(UretimZinciri[Lvl${k}]), ${k},`).join('\n') + '\n\tBLANK())', { gizli: true }));
  }
  if (!t.includes('measure AktifFormNo')) {
    yeni.push(olcu('AktifFormNo', [
      'VAR s = [_IpucuSeviye]',
      'VAR t = SWITCH(s,',
      ...Array.from({ length: MAXLVL }, (_, i) => `\t${i + 1}, MAX(UretimZinciri[OlcuKontrolNoLvl${i + 1}]),`),
      '\tBLANK())',
      'VAR ilk = IF(CONTAINSSTRING(t, ","), LEFT(t, SEARCH(",", t) - 1), t)',
      'RETURN IF(NOT ISBLANK(t) && TRIM(ilk) <> "", VALUE(TRIM(ilk)))',
    ].join('\n'), { gizli: true, fmt: '0' }));
  }
  if (yeni.length) {
    const hedef = '\tmeasure KalemAdi =';
    if (!t.includes(hedef)) throw new Error('UretimZinciri: "measure KalemAdi" bulunamadi');
    t = t.replace(hedef, yeni.join('').split('\n').join(nl) + hedef);
    fs.writeFileSync(p, t, 'utf8');
  }
}

// ---------- 3) model.tmdl: tablo referanslari ----------
{
  const p = path.join(sm, 'model.tmdl');
  let t = fs.readFileSync(p, 'utf8');
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  for (const ad of ['OlcuForm', 'OlcuFormSatir']) {
    if (!t.includes(`ref table ${ad}${nl}`) && !t.trimEnd().endsWith(`ref table ${ad}`)) {
      t = t.replace(/(ref table [^\r\n]+)(?![\s\S]*ref table )/, `$1${nl}ref table ${ad}`);
    }
  }
  t = t.replace(/annotation PBI_QueryOrder = \[(.*)\]/, (m, ic) => {
    const liste = JSON.parse(`[${ic}]`);
    for (const ad of ['OlcuForm', 'OlcuFormSatir']) if (!liste.includes(ad)) liste.push(ad);
    return `annotation PBI_QueryOrder = ${JSON.stringify(liste)}`;
  });
  fs.writeFileSync(p, t, 'utf8');
}

// ---------- 4) ipucu sayfasi ----------
{
  const dir = path.join(def, 'pages', SAYFA);
  fs.rmSync(path.join(dir, 'visuals'), { recursive: true, force: true });
  writeJson(path.join(dir, 'page.json'), {
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.1.0/schema.json',
    name: SAYFA, displayName: 'Ölçü Kontrol İpucu', displayOption: 'FitToPage', height: 600, width: 960,
    type: 'Tooltip', pageBinding: { name: 'OlcuKontrolIpucuBaglanti', type: 'Tooltip' }, visibility: 'HiddenInViewMode',
    objects: { background: [{ properties: { color: renk('#FFFFFF'), transparency: lit('0D') } }] },
  });
  const kap = (zemin) => ({
    title: [{ properties: { show: lit('false') } }],
    background: [{ properties: zemin ? { show: lit('true'), color: renk(zemin), transparency: lit('0D') } : { show: lit('false') } }],
    border: [{ properties: { show: lit('false') } }],
    visualHeader: [{ properties: { show: lit('false') } }],
  });
  const mProj = (tab, n, ad) => ({ field: { Measure: { Expression: { SourceRef: { Entity: tab } }, Property: n } }, queryRef: `${tab}.${n}`, nativeQueryRef: n, displayName: ad });
  const g = (name, pos, visual) => writeJson(path.join(dir, 'visuals', name, 'visual.json'), { $schema: SCHEMA, name, position: pos, visual: { ...visual, drillFilterOtherVisuals: true } });

  g('crdBaslik', { x: 0, y: 0, z: 0, width: 960, height: 64, tabOrder: 0 }, {
    visualType: 'card',
    query: { queryState: { Values: { projections: [mProj('OlcuForm', 'F_Baslik', 'Ölçü Kontrol Formu')] } } },
    objects: {
      labels: [{ properties: { color: renk('#FFFFFF'), fontSize: lit('16D') } }],
      categoryLabels: [{ properties: { show: lit('false') } }],
    },
    visualContainerObjects: kap('#1A2747'),
  });
  g('mrcFormBilgi', { x: 12, y: 72, z: 100, width: 936, height: 230, tabOrder: 100 }, {
    visualType: 'multiRowCard',
    query: { queryState: { Values: { projections: F_OLCU.map(([n, , ad]) => mProj('OlcuForm', n, ad)) } } },
    visualContainerObjects: kap(null),
  });
  g('tblOlcumler', { x: 12, y: 310, z: 200, width: 936, height: 280, tabOrder: 200 }, {
    visualType: 'tableEx',
    query: { queryState: { Values: { projections: [
      { field: { Column: { Expression: { SourceRef: { Entity: 'OlcuFormSatir' } }, Property: 'Sira' } }, queryRef: 'OlcuFormSatir.Sira', nativeQueryRef: 'Sira', displayName: '#' },
      ...S_OLCU.map(([n, , ad]) => mProj('OlcuFormSatir', n, ad)),
    ] } } },
    visualContainerObjects: kap(null),
  });
}

// ---------- 5) Matrix -> ipucu sayfasi ----------
{
  const p = path.join(def, 'pages', ZINCIR, 'visuals/matrixZincir/visual.json');
  const v = readJson(p);
  v.visual.visualContainerObjects = v.visual.visualContainerObjects || {};
  v.visual.visualContainerObjects.visualTooltip = [{ properties: { show: lit('true'), type: lit("'Canvas'"), section: lit(`'${SAYFA}'`) } }];
  writeJson(p, v);
}

// ---------- 6) sayfa listesi ----------
{
  const p = path.join(def, 'pages/pages.json');
  const pg = readJson(p);
  if (!pg.pageOrder.includes(SAYFA)) pg.pageOrder.push(SAYFA);
  pg.activePageName = 'AnaSayfa';
  writeJson(p, pg);
}
console.log('ok');
