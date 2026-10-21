// Yama (2026-10-19): Parti Zinciri sayfasinin modern tasarimi.
//  - Lacivert ust bant (baslik, aciklama, Ana Sayfa), beyaz filtre karti (Kalem, Parti, Temizle, Detaya git),
//    canli ozet seridi (tek gorsel = secim basina tek SQL sorgusu; Matrix'te satir secilince o dala daralir),
//    Matrix bicimi (koyu baslik, zebra satir, Tip renkli, Olcu Kontrol No vurgulu, toplam satiri kapali).
//  - "Detaya git" dugmesi katmanli: mavi sekil + yazi + ustte seffaf Detaya git dugmesi
//    (dugme metni Desktop'ta gorunmuyordu; yazi artik ayri bir metin kutusu).
// Desktop'in kaydettigi gorseller korunur; yalniz konum ve bicim (objects / visualContainerObjects) birlestirilir.
// Kullanim: node tools/patch-zincir-tasarim.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const root = path.resolve(__dirname, '..');
const sm = path.join(root, 'uretimtakipraporu.SemanticModel/definition');
const page = path.join(root, 'uretimtakipraporu.Report/definition/pages/5e7cc962024c6e9a60df');
const vis = n => path.join(page, 'visuals', n, 'visual.json');
const T = 'UretimZinciri';
const SCHEMA = 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json';

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8'); };
const lit = v => ({ expr: { Literal: { Value: v } } });
const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });
const konum = (x, y, w, h, z) => ({ x, y, z, height: h, width: w, tabOrder: z });
const C = { zemin: '#F4F6FA', bant: '#0B1220', kart: '#FFFFFF', cizgi: '#E2E8F0', yazi: '#0F172A', gri: '#64748B', acikGri: '#94A3B8', mavi: '#2563EB', koyuMavi: '#1D4ED8', baslik: '#1A2747' };
const FONT = "'Segoe UI', wf_segoe-ui_normal, helvetica, arial, sans-serif";
const FONT_KALIN = "'Segoe UI Semibold', wf_segoe-ui_semibold, helvetica, arial, sans-serif";

const kap = ({ zemin = null, yaricap = 0, golge = false, cerceve = false } = {}) => ({
  title: [{ properties: { show: lit('false') } }],
  background: [{ properties: zemin ? { show: lit('true'), color: renk(zemin), transparency: lit('0D') } : { show: lit('false') } }],
  border: [{ properties: (yaricap || cerceve) ? { show: lit('true'), color: renk(C.cizgi), radius: lit(`${yaricap}D`) } : { show: lit('false') } }],
  dropShadow: [{ properties: { show: lit(golge ? 'true' : 'false') } }],
  visualHeader: [{ properties: { show: lit('false') } }],
});
const metin = (name, pos, satirlar) => ({
  $schema: SCHEMA, name, position: pos,
  visual: {
    visualType: 'textbox',
    objects: { general: [{ properties: { paragraphs: satirlar.map(s => ({ textRuns: s.map(r => ({ value: r.t, textStyle: { fontFamily: r.kalin ? FONT_KALIN : FONT, fontSize: `${r.boyut}pt`, color: r.renk, ...(r.kalin ? { fontWeight: 'bold' } : {}) } })) })) } }] },
    visualContainerObjects: kap(), drillFilterOtherVisuals: true,
  },
});
const sekil = (name, pos, dolgu, yaricap, cizgi = false) => ({
  $schema: SCHEMA, name, position: pos,
  visual: {
    visualType: 'shape',
    objects: {
      shape: [{ properties: { tileShape: lit(yaricap ? "'rectangleRounded'" : "'rectangle'"), ...(yaricap ? { roundEdge: lit(`${yaricap}L`) } : {}) } }],
      fill: [{ properties: { fillColor: renk(dolgu), transparency: lit('0D') }, selector: { id: 'default' } }],
      outline: [{ properties: cizgi ? { show: lit('true'), lineColor: renk(C.cizgi), weight: lit('1D') } : { show: lit('false') }, selector: { id: 'default' } }],
    },
    visualContainerObjects: kap(), drillFilterOtherVisuals: true,
  },
});
// Desktop'in kaydettigi gorseli koruyarak konum/bicim birlestir
function guncelle(name, pos, { objects = {}, vco = {} } = {}) {
  const p = vis(name);
  const v = readJson(p);
  v.position = { ...v.position, ...pos };
  v.visual.objects = { ...(v.visual.objects || {}), ...objects };
  v.visual.visualContainerObjects = { ...(v.visual.visualContainerObjects || {}), ...vco };
  writeJson(p, v);
}

// ---------- 1) olculer ----------
{
  const p = path.join(sm, `tables/${T}.tmdl`);
  let t = fs.readFileSync(p, 'utf8');
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  const olculer = [
    ['Z_SeciliParti', `MAX(${T}[SecilenDistNumber])`, null, false],
    ['Z_Derinlik', `MAX(${T}[Derinlik])`, '0', false],
    ['Z_Dal', `COUNTROWS(${T}) + 0`, '#,0', false],
    ['Z_HammaddeDali', `CALCULATE(COUNTROWS(${T}), NOT ISBLANK(${T}[KokenBelgeTuru])) + 0`, '#,0', false],
    ['Z_Tedarikci', `CALCULATE(DISTINCTCOUNT(${T}[KokenTedarikci]), NOT ISBLANK(${T}[KokenTedarikci])) + 0`, '#,0', false],
    ['Z_Tekrar', `CALCULATE(COUNTROWS(${T}), ${T}[Tekrar] = TRUE()) + 0`, '#,0', false],
    // Matrix'te Tip sutununun yazi rengi (kosullu bicim: alan degeri)
    ['TipRenk', `SWITCH([Tip], "H", "#059669", "YM", "#2563EB", "M", "#7C3AED", "#334155")`, null, true],
  ].filter(([n]) => !t.includes(`measure ${n} =`));
  if (olculer.length) {
    const blok = olculer.map(([n, e, fmt, gizli]) => [`\tmeasure ${n} = ${e}`, ...(fmt ? [`\t\tformatString: ${fmt}`] : []), ...(gizli ? ['\t\tisHidden'] : []), `\t\tlineageTag: ${randomUUID()}`, '', ''].join(nl)).join('');
    const hedef = '\tmeasure KalemAdi =';
    if (!t.includes(hedef)) throw new Error(`${T}: "measure KalemAdi" bulunamadi`);
    t = t.replace(hedef, blok + hedef);
    fs.writeFileSync(p, t, 'utf8');
  }
}

// ---------- 2) sayfa zemini ----------
{
  const p = path.join(page, 'page.json');
  const pg = readJson(p);
  pg.objects = { ...(pg.objects || {}), background: [{ properties: { color: renk(C.zemin), transparency: lit('0D') } }], outspace: [{ properties: { color: renk(C.zemin), transparency: lit('0D') } }] };
  writeJson(p, pg);
}

// ---------- 3) ust bant ----------
writeJson(vis('shpUstBant'), sekil('shpUstBant', konum(0, 0, 1920, 96, 10), C.bant, 0));
writeJson(vis('shpUstVurgu'), sekil('shpUstVurgu', konum(32, 22, 6, 52, 15), C.mavi, 3));
writeJson(vis('txtSayfaBaslik'), metin('txtSayfaBaslik', konum(52, 10, 1200, 46, 20), [[{ t: 'Parti Zinciri', boyut: 22, renk: '#FFFFFF', kalin: true }]]));
writeJson(vis('txtSayfaAciklama'), metin('txtSayfaAciklama', konum(52, 50, 1500, 36, 25), [[
  { t: 'Hammaddeden nihai ürüne üretim zinciri   ·   ', boyut: 11, renk: C.acikGri },
  { t: 'Üzerine gelin: ', boyut: 11, renk: '#FFFFFF', kalin: true }, { t: 'ölçü kontrol özeti   ·   ', boyut: 11, renk: C.acikGri },
  { t: 'Satır seçip Detaya git: ', boyut: 11, renk: '#FFFFFF', kalin: true }, { t: 'tam form', boyut: 11, renk: C.acikGri },
]]));
guncelle('btnAnaSayfa', konum(1700, 24, 190, 48, 30), {
  objects: { fill: [{ properties: { show: lit('true'), fillColor: renk('#FFFFFF'), transparency: lit('0D') }, selector: { id: 'default' } }],
             outline: [{ properties: { show: lit('false') }, selector: { id: 'default' } }] },
  vco: { border: [{ properties: { show: lit('true'), color: renk('#FFFFFF'), radius: lit('10D') } }] },
});

// ---------- 4) filtre karti ----------
writeJson(vis('shpFiltreKart'), sekil('shpFiltreKart', konum(20, 112, 1880, 132, 100), C.kart, 16, true));
// Yil slicer'i (patch-yil-secimi) x 40-220'de; Kalem ve Parti onun sagina.
guncelle('slicerKalem', konum(236, 122, 430, 112, 200), { vco: kap() });
guncelle('slicerParti', konum(682, 122, 430, 112, 210), { vco: kap() });
guncelle('btnTemizle', konum(1124, 152, 230, 60, 220), {
  objects: { fill: [{ properties: { show: lit('true'), fillColor: renk('#F1F5F9'), transparency: lit('0D') }, selector: { id: 'default' } },
                    { properties: { show: lit('true'), fillColor: renk(C.cizgi), transparency: lit('0D') }, selector: { id: 'hover' } }],
             outline: [{ properties: { show: lit('false') }, selector: { id: 'default' } }] },
  vco: { border: [{ properties: { show: lit('true'), color: renk(C.cizgi), radius: lit('10D') } }] },
});
// Detaya git: sekil + yazi + seffaf dugme
writeJson(vis('shpFormuAc'), sekil('shpFormuAc', konum(1374, 146, 506, 72, 230), C.mavi, 12));
writeJson(vis('txtFormuAc'), metin('txtFormuAc', konum(1394, 150, 470, 66, 235), [
  [{ t: '▸  Detaya git: ', boyut: 14, renk: '#FFFFFF', kalin: true }, { t: 'Ölçü Kontrol Formu', boyut: 14, renk: '#FFFFFF' }],
  [{ t: 'Matrix\'te satırı seçin, sonra buraya tıklayın', boyut: 9, renk: '#DBEAFE' }],
]));
{
  const p = vis('btnFormuAc');
  const v = readJson(p);
  v.position = { ...v.position, ...konum(1374, 146, 506, 72, 240) };
  const durum = (id, props) => ({ properties: props, selector: { id } });
  v.visual.objects = {
    icon: [durum('default', { shapeType: lit("'blank'") })],
    text: [durum('default', { show: lit('false') })],
    fill: [
      durum('default', { show: lit('true'), fillColor: renk('#FFFFFF'), transparency: lit('100D') }),
      durum('hover', { show: lit('true'), fillColor: renk('#FFFFFF'), transparency: lit('85D') }),
      durum('press', { show: lit('true'), fillColor: renk('#000000'), transparency: lit('85D') }),
      durum('disabled', { show: lit('true'), fillColor: renk('#FFFFFF'), transparency: lit('100D') }),
    ],
    outline: [durum('default', { show: lit('false') })],
  };
  v.visual.visualContainerObjects = { ...(v.visual.visualContainerObjects || {}), ...kap() , visualLink: v.visual.visualContainerObjects.visualLink };
  writeJson(p, v);
}

// ---------- 5) canli ozet seridi ----------
{
  const proj = (n, ad) => ({ field: { Measure: { Expression: { SourceRef: { Entity: T } }, Property: n } }, queryRef: `${T}.${n}`, nativeQueryRef: n, displayName: ad });
  writeJson(vis('mrcOzet'), {
    $schema: SCHEMA, name: 'mrcOzet', position: konum(20, 258, 1880, 92, 300),
    visual: {
      visualType: 'multiRowCard',
      query: { queryState: { Values: { projections: [
        proj('Z_SeciliParti', 'Seçili parti'), proj('Z_Derinlik', 'Zincir derinliği'), proj('Z_Dal', 'Dal sayısı'),
        proj('Z_HammaddeDali', 'Hammadde dalı'), proj('Z_Tedarikci', 'Tedarikçi'), proj('Z_Tekrar', 'Tekrar eden (↻)'),
      ] } } },
      objects: {
        dataLabels: [{ properties: { color: renk(C.yazi), fontSize: lit('16D') } }],
        categoryLabels: [{ properties: { color: renk(C.gri), fontSize: lit('10D') } }],
        card: [{ properties: { barShow: lit('true'), barColor: renk(C.mavi), barWeight: lit('4D'), outlineWeight: lit('0D') } }],
      },
      visualContainerObjects: kap({ zemin: C.kart, yaricap: 16, golge: false }),
      drillFilterOtherVisuals: true,
    },
  });
}

// ---------- 6) Matrix ----------
{
  const mRef = n => ({ expr: { Measure: { Expression: { SourceRef: { Entity: T } }, Property: n } } });
  guncelle('matrixZincir', konum(20, 364, 1880, 700, 1000), {
    objects: {
      columnHeaders: [{ properties: { fontColor: renk('#FFFFFF'), backColor: renk(C.baslik), fontSize: lit('10D'), fontFamily: lit(`'${FONT_KALIN.replace(/'/g, "''")}'`) } }],
      rowHeaders: [{ properties: { fontColor: renk(C.yazi), backColor: renk('#FFFFFF'), fontSize: lit('10D') } }],
      values: [
        { properties: { fontColorPrimary: renk('#334155'), backColorPrimary: renk('#FFFFFF'), fontColorSecondary: renk('#334155'), backColorSecondary: renk('#F8FAFC'), fontSize: lit('10D') } },
        { properties: { fontColor: { solid: { color: mRef('TipRenk') } } }, selector: { data: [{ dataViewWildcard: { matchingOption: 1 } }], metadata: `${T}.Tip` } },
        { properties: { fontColor: renk(C.mavi) }, selector: { metadata: `${T}.OlcuKontrolNo` } },
      ],
      grid: [{ properties: { gridVertical: lit('false'), gridHorizontal: lit('true'), gridHorizontalColor: renk(C.cizgi), outlineColor: renk(C.cizgi), rowPadding: lit('4D') } }],
      // Satir ara toplamlari ACIK kalmali: kapaliyken kademeli gorunumde ust seviyelerin degerleri
      // gizleniyor ve kisa zincirlerde Matrix bos gorunuyordu (bkz. patch-matris-acilim).
      subTotals: [{ properties: { rowSubtotals: lit('true'), columnSubtotals: lit('false') } }],
    },
    // Baslik cubugu ACIK: uygulamada drill dugmeleri (cift ok vb.) ancak boyle gorunur (bkz. patch-matris-baslik).
    vco: { ...kap({ zemin: C.kart, yaricap: 16, golge: false }), visualHeader: [{ properties: { show: lit('true') } }],
           visualTooltip: readJson(vis('matrixZincir')).visual.visualContainerObjects.visualTooltip },
  });
}
console.log('ok');
