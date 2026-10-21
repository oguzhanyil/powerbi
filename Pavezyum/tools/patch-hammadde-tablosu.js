// Yama (2026-10-21): Parti Zinciri'ne "Hammaddeler" tablosu - hammaddelere zinciri acmadan ulasmak.
//  - UretimZinciri: Yaprak* kolonlari (rpt.fn_PartiZinciriYil'in dal ucu: kalem, parti, ad, tip).
//  - Sagda tablo: secilen partinin TUM hammadde partileri (YaprakTip = H), tedarikci, belge, tarih, dal sayisi.
//    Tek DirectQuery sorgusu; satira tiklayinca Matrix o hammaddeye giden yollara daralir (varsayilan etkilesim).
//  - Matrix'ten 4 Koken sutunu cikar (bilgi tabloda): ekran basina 4 agir, katlanamayan SQL sorgusu kalkar.
// Kullanim: node tools/patch-hammadde-tablosu.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const root = path.resolve(__dirname, '..');
const sm = path.join(root, 'uretimtakipraporu.SemanticModel/definition');
const page = path.join(root, 'uretimtakipraporu.Report/definition/pages/5e7cc962024c6e9a60df');
const T = 'UretimZinciri';
const lit = v => ({ expr: { Literal: { Value: v } } });
const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8'); };

// 1) model: Yaprak kolonlari
{
  const p = path.join(sm, `tables/${T}.tmdl`);
  let t = fs.readFileSync(p, 'utf8');
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  const kolonlar = ['YaprakItemCode', 'YaprakDistNumber', 'YaprakItemName', 'YaprakTip']
    .filter(n => !t.includes(`\tcolumn ${n}${nl}`))
    .map(n => [`\tcolumn ${n}`, '\t\tdataType: string', `\t\tlineageTag: ${randomUUID()}`, '\t\tsummarizeBy: none', `\t\tsourceColumn: ${n}`, '', '\t\tannotation SummarizationSetBy = User', '', ''].join(nl));
  if (kolonlar.length) {
    const i = t.indexOf(`\tpartition ${T}`);
    if (i < 0) throw new Error(`${T} partition bulunamadi`);
    t = t.slice(0, i) + kolonlar.join('') + t.slice(i);
    fs.writeFileSync(p, t, 'utf8');
  }
}

// 2) Matrix: Koken sutunlari cikar, genislik daralir
const pm = path.join(page, 'visuals/matrixZincir/visual.json');
const m = readJson(pm);
const KOKEN = ['KokenTedarikciListesi', 'KokenBelgeTuruListesi', 'KokenBelgeNoListesi', 'KokenTarihi'];
m.visual.query.queryState.Values.projections = m.visual.query.queryState.Values.projections
  .filter(x => !KOKEN.some(k => x.queryRef === `${T}.${k}`));
const SAG = 1900;                       // filtre kartinin sag kenari
const MATRIS_GEN = 1150;
m.position = { ...m.position, width: MATRIS_GEN };
writeJson(pm, m);

// 3) Hammaddeler tablosu
{
  const x = m.position.x + MATRIS_GEN + 16;
  const kol = (p, ad) => ({ field: { Column: { Expression: { SourceRef: { Entity: T } }, Property: p } }, queryRef: `${T}.${p}`, nativeQueryRef: p, displayName: ad });
  const olc = (p, ad) => ({ field: { Measure: { Expression: { SourceRef: { Entity: T } }, Property: p } }, queryRef: `${T}.${p}`, nativeQueryRef: p, displayName: ad });
  const tablo = {
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json',
    name: 'tblHammaddeler',
    position: { x, y: m.position.y, z: 1100, height: m.position.height, width: SAG - x, tabOrder: 1100 },
    visual: {
      visualType: 'tableEx',
      query: { queryState: { Values: { projections: [
        kol('YaprakItemCode', 'Hammadde'), kol('YaprakDistNumber', 'Parti'), kol('YaprakItemName', 'Ad'),
        kol('KokenTedarikci', 'Tedarikçi'), kol('KokenBelgeTuru', 'Belge Türü'), kol('KokenBelgeNo', 'Belge No'),
        kol('KokenTarih', 'Tarih'), olc('Z_Dal', 'Dal'),
      ] } } },
      objects: {
        columnHeaders: m.visual.objects.columnHeaders,
        values: [{ properties: { fontColorPrimary: renk('#334155'), backColorPrimary: renk('#FFFFFF'), fontColorSecondary: renk('#334155'), backColorSecondary: renk('#F8FAFC'), fontSize: lit('10D') } }],
        grid: m.visual.objects.grid,
        total: [{ properties: { totals: lit('false') } }],
      },
      visualContainerObjects: {
        title: [{ properties: { show: lit('true'), text: lit("'Hammaddeler — seçili partinin tüm hammadde girişleri'"), fontColor: renk('#1A2747'), fontSize: lit('12D') } }],
        background: [{ properties: { show: lit('true'), color: renk('#FFFFFF'), transparency: lit('0D') } }],
        border: [{ properties: { show: lit('true'), color: renk('#E2E8F0'), radius: lit('16D') } }],
        visualHeader: [{ properties: { show: lit('true') } }],
      },
      drillFilterOtherVisuals: true,
    },
    filterConfig: { filters: [{
      name: 'hammaddeSadece',
      field: { Column: { Expression: { SourceRef: { Entity: T } }, Property: 'YaprakTip' } },
      type: 'Categorical',
      filter: {
        Version: 2, From: [{ Name: 'u', Entity: T, Type: 0 }],
        Where: [{ Condition: { In: { Expressions: [{ Column: { Expression: { SourceRef: { Source: 'u' } }, Property: 'YaprakTip' } }], Values: [[{ Literal: { Value: "'H'" } }]] } } }],
      },
    }] },
  };
  const pt = path.join(page, 'visuals/tblHammaddeler/visual.json');
  if (!fs.existsSync(pt)) writeJson(pt, tablo);
}
console.log('ok');
