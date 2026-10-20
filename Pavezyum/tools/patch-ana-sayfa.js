// Yama (2026-10-19): "Ana Sayfa" karsilama sayfasi.
//  - Koyu, modern kapak: baslik, alt baslik, "Uretim Tarihce Raporu" modul karti (SVG ikon),
//    karta tiklayinca Parti Zinciri sayfasi acilir; uzerine gelince kart aydinlanir.
//  - Canli gostergeler (PartiListesi olculeri): Kalem, Mamul partisi, Yari mamul partisi.
//  - "Nasil kullanilir" paneli; Parti Zinciri sayfasina "<- Ana Sayfa" dugmesi.
//  - Rapor Ana Sayfa ile acilir.
// Kullanim: node tools/patch-ana-sayfa.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const root = path.resolve(__dirname, '..');
const rep = path.join(root, 'uretimtakipraporu.Report');
const def = path.join(rep, 'definition');
const sm = path.join(root, 'uretimtakipraporu.SemanticModel/definition');
const ANA = 'AnaSayfa';
const ZINCIR = '5e7cc962024c6e9a60df';
const IKON = 'UretimTarihceIkon.svg';
const SCHEMA = 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json';

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8'); };
const lit = v => ({ expr: { Literal: { Value: v } } });
const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });

// Renk paleti
const C = {
  zemin: '#0B1220', panel: '#121C33', kart: '#1A2747', cizgi: '#2A3A5E',
  beyaz: '#FFFFFF', gri: '#94A3B8', acik: '#CBD5E1', vurgu: '#60A5FA', vurgu2: '#A78BFA',
};
const FONT = "'Segoe UI', wf_segoe-ui_normal, helvetica, arial, sans-serif";
const FONT_KALIN = "'Segoe UI Semibold', wf_segoe-ui_semibold, helvetica, arial, sans-serif";

// --- gorsel yardimcilari ---
const kapsayici = ({ zemin = null, yaricap = 0, golge = false } = {}) => ({
  title: [{ properties: { show: lit('false') } }],
  background: [{ properties: zemin ? { show: lit('true'), color: renk(zemin), transparency: lit('0D') } : { show: lit('false') } }],
  border: [{ properties: yaricap ? { show: lit('true'), color: renk(C.cizgi), radius: lit(`${yaricap}D`) } : { show: lit('false') } }],
  dropShadow: [{ properties: { show: lit(golge ? 'true' : 'false') } }],
  visualHeader: [{ properties: { show: lit('false') } }],
});
const sayfaya = sayfa => ({ visualLink: [{ properties: { show: lit('true'), type: lit("'PageNavigation'"), navigationSection: lit(`'${sayfa}'`) } }] });
const konum = (x, y, w, h, z) => ({ x, y, z, height: h, width: w, tabOrder: z });

function metin(name, pos, satirlar, ekstra = {}) {
  // satirlar: [[{ t, boyut, renk, kalin }], ...] -> paragraflar
  const paragraphs = satirlar.map(s => ({
    textRuns: s.map(r => ({ value: r.t, textStyle: { fontFamily: r.kalin ? FONT_KALIN : FONT, fontSize: `${r.boyut}pt`, color: r.renk, ...(r.kalin ? { fontWeight: 'bold' } : {}) } })),
  }));
  return {
    $schema: SCHEMA, name, position: pos,
    visual: { visualType: 'textbox', objects: { general: [{ properties: { paragraphs } }] }, visualContainerObjects: { ...kapsayici(), ...(ekstra.vco || {}) }, drillFilterOtherVisuals: true },
  };
}
function sekil(name, pos, dolgu, yaricap) {
  return {
    $schema: SCHEMA, name, position: pos,
    visual: {
      visualType: 'shape',
      objects: {
        shape: [{ properties: { tileShape: lit("'rectangleRounded'"), roundEdge: lit(`${yaricap}L`) } }],
        fill: [{ properties: { fillColor: renk(dolgu), transparency: lit('0D') }, selector: { id: 'default' } }],
        outline: [{ properties: { show: lit('true'), lineColor: renk(C.cizgi), weight: lit('1D'), transparency: lit('0D') }, selector: { id: 'default' } }],
      },
      visualContainerObjects: kapsayici(),
      drillFilterOtherVisuals: true,
    },
  };
}
function gosterge(name, pos, olcu, etiket) {
  return {
    $schema: SCHEMA, name, position: pos,
    visual: {
      visualType: 'card',
      query: { queryState: { Values: { projections: [{ field: { Measure: { Expression: { SourceRef: { Entity: 'PartiListesi' } }, Property: olcu } }, queryRef: `PartiListesi.${olcu}`, nativeQueryRef: olcu, displayName: etiket }] } } },
      objects: {
        labels: [{ properties: { color: renk(C.beyaz), fontSize: lit('30D') } }],
        categoryLabels: [{ properties: { show: lit('true'), color: renk(C.gri), fontSize: lit('11D') } }],
      },
      visualContainerObjects: kapsayici({ zemin: C.panel, yaricap: 16, golge: true }),
      drillFilterOtherVisuals: true,
    },
  };
}

// 1) ikon -> RegisteredResources
{
  const hedef = path.join(rep, 'StaticResources/RegisteredResources', IKON);
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'assets', IKON), hedef);
  const rp = path.join(def, 'report.json');
  const r = readJson(rp);
  r.resourcePackages = r.resourcePackages || [];
  let pk = r.resourcePackages.find(p => p.name === 'RegisteredResources');
  if (!pk) { pk = { name: 'RegisteredResources', type: 'RegisteredResources', items: [] }; r.resourcePackages.push(pk); }
  if (!pk.items.some(i => i.name === IKON)) pk.items.push({ name: IKON, path: IKON, type: 'Image' });
  writeJson(rp, r);
}

// 2) PartiListesi olculeri (gostergeler)
{
  const p = path.join(sm, 'tables/PartiListesi.tmdl');
  let t = fs.readFileSync(p, 'utf8');
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  const olculer = [
    ['KalemSayisi', 'DISTINCTCOUNT(PartiListesi[KalemKodu])'],
    ['MamulParti', 'CALCULATE(COUNTROWS(PartiListesi), PartiListesi[Tip] = "M")'],
    ['YariMamulParti', 'CALCULATE(COUNTROWS(PartiListesi), PartiListesi[Tip] = "YM")'],
  ].filter(([n]) => !t.includes(`measure ${n} =`));
  if (olculer.length) {
    const blok = olculer.map(([n, e]) => [`\tmeasure ${n} = ${e}`, '\t\tformatString: #,0', `\t\tlineageTag: ${randomUUID()}`, '', ''].join(nl)).join('');
    if (!t.includes('\tcolumn Kalem' + nl)) throw new Error('PartiListesi: "column Kalem" bulunamadi');
    t = t.replace('\tcolumn Kalem' + nl, blok + '\tcolumn Kalem' + nl);
    fs.writeFileSync(p, t, 'utf8');
  }
}

// 3) Ana Sayfa
{
  const sayfa = path.join(def, 'pages', ANA);
  fs.rmSync(path.join(sayfa, 'visuals'), { recursive: true, force: true });
  writeJson(path.join(sayfa, 'page.json'), {
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.1.0/schema.json',
    name: ANA, displayName: 'Ana Sayfa', displayOption: 'FitToPage', height: 1080, width: 1920,
    objects: {
      background: [{ properties: { color: renk(C.zemin), transparency: lit('0D') } }],
      outspace: [{ properties: { color: renk(C.zemin), transparency: lit('0D') } }],
    },
  });
  const v = [];
  // ust serit ve baslik
  v.push(sekil('shpUstSerit', konum(120, 96, 8, 120, 100), C.vurgu, 4));
  v.push(metin('txtBaslik', konum(148, 80, 1400, 90, 200), [[{ t: 'Üretim Tarihçe Raporu', boyut: 40, renk: C.beyaz, kalin: true }]]));
  v.push(metin('txtAltBaslik', konum(148, 160, 1400, 60, 210), [[{ t: 'Parti ve seri numaralarının hammaddeden nihai ürüne uzanan üretim zinciri', boyut: 16, renk: C.gri }]]));

  // modul karti (tiklanabilir)
  v.push(sekil('shpModulKart', konum(120, 270, 780, 330, 300), C.kart, 24));
  v.push({
    $schema: SCHEMA, name: 'imgModulIkon', position: konum(160, 335, 200, 200, 310),
    visual: {
      visualType: 'image',
      objects: {
        general: [{ properties: { imageUrl: { expr: { ResourcePackageItem: { PackageName: 'RegisteredResources', PackageType: 1, ItemName: IKON } } } } }],
        imageScaling: [{ properties: { imageScalingType: lit("'Fit'") } }],
      },
      visualContainerObjects: { ...kapsayici(), ...sayfaya(ZINCIR) },
      drillFilterOtherVisuals: true,
    },
  });
  v.push(metin('txtModulBaslik', konum(400, 330, 470, 60, 320), [[{ t: 'Üretim Tarihçe Raporu', boyut: 24, renk: C.beyaz, kalin: true }]]));
  v.push(metin('txtModulAciklama', konum(400, 395, 470, 130, 330), [
    [{ t: 'Bir kalem ya da parti seçin; hammaddeden nihai ürüne tüm üretim zincirini, üretim siparişlerini, ölçü kontrol formlarını ve tedarikçi bilgisini tek ekranda inceleyin.', boyut: 13, renk: C.acik }],
  ]));
  v.push(metin('txtModulAc', konum(400, 530, 470, 44, 340), [[{ t: 'Raporu aç  →', boyut: 14, renk: C.vurgu, kalin: true }]]));
  // ust katman: gorunmez dugme -> tiklama + hover efekti
  v.push({
    $schema: SCHEMA, name: 'btnModulAc', position: konum(120, 270, 780, 330, 900),
    visual: {
      visualType: 'actionButton',
      objects: {
        icon: [{ properties: { shapeType: lit("'blank'") }, selector: { id: 'default' } }],
        text: [{ properties: { show: lit('false') }, selector: { id: 'default' } }],
        fill: [
          { properties: { show: lit('true'), fillColor: renk(C.beyaz), transparency: lit('100D') }, selector: { id: 'default' } },
          { properties: { show: lit('true'), fillColor: renk(C.beyaz), transparency: lit('90D') }, selector: { id: 'hover' } },
          { properties: { show: lit('true'), fillColor: renk(C.vurgu), transparency: lit('80D') }, selector: { id: 'selected' } },
        ],
        outline: [
          { properties: { show: lit('false') }, selector: { id: 'default' } },
          { properties: { show: lit('true'), lineColor: renk(C.vurgu), weight: lit('2D'), transparency: lit('0D') }, selector: { id: 'hover' } },
        ],
      },
      visualContainerObjects: { ...kapsayici(), ...sayfaya(ZINCIR) },
      drillFilterOtherVisuals: true,
    },
    howCreated: 'InsertVisualButton',
  });

  // canli gostergeler
  v.push(gosterge('crdKalem', konum(120, 630, 245, 150, 400), 'KalemSayisi', 'Kalem'));
  v.push(gosterge('crdMamul', konum(387, 630, 246, 150, 410), 'MamulParti', 'Mamul partisi'));
  v.push(gosterge('crdYariMamul', konum(655, 630, 245, 150, 420), 'YariMamulParti', 'Yarı mamul partisi'));

  // nasil kullanilir
  v.push(sekil('shpRehber', konum(960, 270, 840, 510, 500), C.panel, 24));
  const adim = (no, baslik, aciklama) => [[{ t: `${no}  `, boyut: 20, renk: C.vurgu2, kalin: true }, { t: baslik, boyut: 15, renk: C.beyaz, kalin: true }], [{ t: aciklama, boyut: 12, renk: C.gri }], [{ t: ' ', boyut: 8, renk: C.gri }]];
  v.push(metin('txtRehber', konum(1000, 300, 770, 460, 510), [
    [{ t: 'Nasıl kullanılır', boyut: 18, renk: C.beyaz, kalin: true }], [{ t: ' ', boyut: 8, renk: C.gri }],
    ...adim('1', 'Kalem seçin', 'Kalem kutusunda kod ya da ad yazarak arayın.'),
    ...adim('2', 'Parti seçin (isteğe bağlı)', 'Seçmezseniz kalemin en yeni partisi gösterilir.'),
    ...adim('3', 'Zinciri açın', 'Matrix\'te ▶ ile hammaddeye doğru inin; ↻ aynı partinin zincirde tekrar geçtiğini gösterir.'),
    ...adim('4', 'Yeni arama', '"Seçimleri temizle" ile iki seçimi birlikte sıfırlayın.'),
  ]));

  // alt bilgi
  v.push(metin('txtAltBilgi', konum(120, 1000, 1680, 40, 600), [[{ t: 'Kaynak: SAP Business One · PAV-CANLI', boyut: 10, renk: C.gri }]]));

  for (const g of v) writeJson(path.join(sayfa, 'visuals', g.name, 'visual.json'), g);
}

// 4) Parti Zinciri sayfasina "<- Ana Sayfa"
writeJson(path.join(def, 'pages', ZINCIR, 'visuals/btnAnaSayfa/visual.json'), {
  $schema: SCHEMA, name: 'btnAnaSayfa', position: konum(1660, 50, 240, 60, 2100),
  visual: {
    visualType: 'actionButton',
    objects: {
      icon: [{ properties: { shapeType: lit("'back'") }, selector: { id: 'default' } }],
      text: [{ properties: { show: lit('true'), text: lit("'Ana Sayfa'"), fontSize: lit('12D') }, selector: { id: 'default' } }],
      fill: [{ properties: { show: lit('true') }, selector: { id: 'default' } }],
      outline: [{ properties: { show: lit('true') }, selector: { id: 'default' } }],
    },
    visualContainerObjects: sayfaya(ANA),
    drillFilterOtherVisuals: true,
  },
  howCreated: 'InsertVisualButton',
});

// 5) sayfa sirasi: rapor Ana Sayfa ile acilsin
{
  const p = path.join(def, 'pages/pages.json');
  const pg = readJson(p);
  pg.pageOrder = [ANA, ...pg.pageOrder.filter(x => x !== ANA)];
  pg.activePageName = ANA;
  writeJson(p, pg);
}
console.log('ok');
