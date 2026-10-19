// Yama (2026-10-19): "Olcu Kontrol Formu" detay sayfasi (Detaya git / drillthrough hedefi).
// Ipucu fare cekilince kapanir; bu sayfa Matrix'te satira sag tik -> Detaya git ile acilir ve kalici kalir.
// Ipucu sayfasindaki olculeri (OlcuForm F_*, OlcuFormSatir S_*) kullanir; ek olarak aciklama ve
// kabul/tamir/hata miktarlari. Hangi formun gosterilecegi yine UretimZinciri[AktifFormNo]'dan gelir:
// Detaya git "Tum filtreleri koru" ile Lvl1..LvlN filtrelerini tasir.
// NOT: Detaya git alani (UretimZinciri[Lvl1]) Desktop'ta bir kez eklenir (README'ye bakin).
// Kullanim: node tools/patch-olcu-detay.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const root = path.resolve(__dirname, '..');
const sm = path.join(root, 'uretimtakipraporu.SemanticModel/definition');
const def = path.join(root, 'uretimtakipraporu.Report/definition');
const SAYFA = 'OlcuKontrolDetay';
const SCHEMA = 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json';

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8'); };
const lit = v => ({ expr: { Literal: { Value: v } } });
const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });

// 1) OlcuForm: detayda ek alanlar
{
  const p = path.join(sm, 'tables/OlcuForm.tmdl');
  let t = fs.readFileSync(p, 'utf8');
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  const ekle = [
    ['F_KabulMiktari', 'KabulMiktari', '#,0.##'], ['F_TamirMiktari', 'TamirMiktari', '#,0.##'],
    ['F_HataMiktari', 'HataMiktari', '#,0.##'], ['F_Aciklama', 'Aciklama', null], ['F_Onay', 'Onay', null],
  ].filter(([n]) => !t.includes(`measure ${n} =`));
  if (ekle.length) {
    const blok = ekle.map(([n, c, fmt]) => [
      `\tmeasure ${n} =`, '\t\t\tVAR f = [AktifFormNo]',
      `\t\t\tRETURN IF(NOT ISBLANK(f), CALCULATE(MAX(OlcuForm[${c}]), OlcuForm[FormNo] = f))`,
      ...(fmt ? [`\t\tformatString: ${fmt}`] : []), `\t\tlineageTag: ${randomUUID()}`, '', ''].join(nl)).join('');
    const i = t.search(/\r?\n\tcolumn /);
    if (i < 0) throw new Error('OlcuForm: kolon bulunamadi');
    const j = t.indexOf('\tcolumn ', i);
    t = t.slice(0, j) + blok + t.slice(j);
    fs.writeFileSync(p, t, 'utf8');
  }
}

// 2) detay sayfasi
{
  const dir = path.join(def, 'pages', SAYFA);
  fs.rmSync(path.join(dir, 'visuals'), { recursive: true, force: true });
  const pj = path.join(dir, 'page.json');
  // Detaya git alani: UretimZinciri[Lvl1]. Bicim Desktop 2.159'un kaydettigi halden alindi;
  // "Tum filtreleri koru" acikken ayrica bir alan yazilmiyor (varsayilan). Desktop'ta farkli
  // tanimlandiysa (eski filterConfig/pageBinding) o korunur.
  const eski = fs.existsSync(pj) ? readJson(pj) : {};
  const lvl1 = { Column: { Expression: { SourceRef: { Entity: 'UretimZinciri' } }, Property: 'Lvl1' } };
  const detayaGit = {
    filterConfig: { filters: [{ name: 'detayaGitLvl1', field: lvl1, type: 'Categorical', howCreated: 'Drillthrough' }] },
    pageBinding: {
      name: 'OlcuKontrolDetayBaglanti', type: 'Drillthrough',
      parameters: [{ name: 'detayaGitLvl1Param', boundFilter: 'detayaGitLvl1', asAggregation: false, qnaSingleSelectRequired: false, fieldExpr: lvl1 }],
    },
  };
  writeJson(pj, {
    ...detayaGit,
    ...eski,
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.1.0/schema.json',
    name: SAYFA, displayName: 'Ölçü Kontrol Formu', displayOption: 'FitToPage', height: 1080, width: 1920,
    visibility: 'HiddenInViewMode',
    objects: { background: [{ properties: { color: renk('#F4F6FA'), transparency: lit('0D') } }] },
  });
  const kap = (zemin, yaricap) => ({
    title: [{ properties: { show: lit('false') } }],
    background: [{ properties: zemin ? { show: lit('true'), color: renk(zemin), transparency: lit('0D') } : { show: lit('false') } }],
    border: [{ properties: yaricap ? { show: lit('true'), color: renk('#E2E8F0'), radius: lit(`${yaricap}D`) } : { show: lit('false') } }],
    visualHeader: [{ properties: { show: lit('false') } }],
  });
  const mProj = (tab, n, ad) => ({ field: { Measure: { Expression: { SourceRef: { Entity: tab } }, Property: n } }, queryRef: `${tab}.${n}`, nativeQueryRef: n, displayName: ad });
  const g = (name, pos, visual, ekstra = {}) => writeJson(path.join(dir, 'visuals', name, 'visual.json'),
    { $schema: SCHEMA, name, position: pos, visual: { ...visual, drillFilterOtherVisuals: true }, ...ekstra });

  g('crdBaslik', { x: 0, y: 0, z: 0, width: 1920, height: 90, tabOrder: 0 }, {
    visualType: 'card',
    query: { queryState: { Values: { projections: [mProj('OlcuForm', 'F_Baslik', 'Ölçü Kontrol Formu')] } } },
    objects: { labels: [{ properties: { color: renk('#FFFFFF'), fontSize: lit('22D') } }], categoryLabels: [{ properties: { show: lit('false') } }] },
    visualContainerObjects: kap('#1A2747'),
  });
  g('btnGeri', { x: 1700, y: 20, z: 50, width: 190, height: 50, tabOrder: 50 }, {
    visualType: 'actionButton',
    objects: {
      icon: [{ properties: { shapeType: lit("'back'") }, selector: { id: 'default' } }],
      text: [{ properties: { show: lit('true'), text: lit("'Zincire dön'"), fontColor: renk('#FFFFFF'), fontSize: lit('12D') }, selector: { id: 'default' } }],
      fill: [{ properties: { show: lit('true'), fillColor: renk('#FFFFFF'), transparency: lit('85D') }, selector: { id: 'default' } }],
      outline: [{ properties: { show: lit('false') }, selector: { id: 'default' } }],
    },
    visualContainerObjects: { visualLink: [{ properties: { show: lit('true'), type: lit("'Back'") } }] },
  }, { howCreated: 'InsertVisualButton' });
  const bilgi = [
    ['F_Kalem', 'Ürün Kodu'], ['F_KalemAdi', 'Ürün Tanımı'], ['F_Parti', 'Parti'], ['F_BelgeNo', 'Belge No (OWOR)'],
    ['F_GirisTuru', 'Giriş Türü'], ['F_Durum', 'Durum'], ['F_Onay', 'Onay'], ['F_DuzenlemeTarihi', 'Düzenleme Tarihi'],
    ['F_KontrolSeviye', 'Kontrol Seviye'], ['F_KNS', 'KNS'], ['F_NumuneSayisi', 'Numune Sayısı'],
    ['F_Olusturan', 'Oluşturan'], ['F_UretimSefi', 'Üretim Şefi'], ['F_TeslimEden', 'Teslim Eden'],
  ];
  g('mrcFormBilgi', { x: 30, y: 110, z: 100, width: 1860, height: 210, tabOrder: 100 }, {
    visualType: 'multiRowCard',
    query: { queryState: { Values: { projections: bilgi.map(([n, ad]) => mProj('OlcuForm', n, ad)) } } },
    visualContainerObjects: kap('#FFFFFF', 12),
  });
  const karar = [
    ['F_Karar', 'Karar'], ['F_KararNedeni', 'Karar Nedeni'], ['F_KabulSayisi', 'Kabul Sayısı'], ['F_RedSayisi', 'Red Sayısı'],
    ['F_KabulMiktari', 'Kabul Miktarı'], ['F_TamirMiktari', 'Tamir'], ['F_HataMiktari', 'Hata Miktarı'], ['F_Aciklama', 'Açıklama'],
  ];
  g('mrcKarar', { x: 30, y: 335, z: 150, width: 1860, height: 150, tabOrder: 150 }, {
    visualType: 'multiRowCard',
    query: { queryState: { Values: { projections: karar.map(([n, ad]) => mProj('OlcuForm', n, ad)) } } },
    visualContainerObjects: kap('#FFFFFF', 12),
  });
  const satir = [
    ['S_KontrolAlani', 'Kont. Alanı'], ['S_MakineTakimi', 'Makine Takımı'], ['S_Nominal', 'Nom. Değeri'],
    ['S_ToleransArti', 'Tolerans(+)'], ['S_ToleransEksi', 'Tolerans(-)'], ['S_Birim', 'Birim'],
    ['S_Olcu1', 'Ölçü 1'], ['S_KR1', 'K/R'], ['S_Olcu2', 'Ölçü 2'], ['S_KR2', 'K/R'], ['S_Olcu3', 'Ölçü 3'], ['S_KR3', 'K/R'],
  ];
  g('tblOlcumler', { x: 30, y: 500, z: 200, width: 1860, height: 550, tabOrder: 200 }, {
    visualType: 'tableEx',
    query: { queryState: { Values: { projections: [
      { field: { Column: { Expression: { SourceRef: { Entity: 'OlcuFormSatir' } }, Property: 'Sira' } }, queryRef: 'OlcuFormSatir.Sira', nativeQueryRef: 'Sira', displayName: '#' },
      ...satir.map(([n, ad]) => mProj('OlcuFormSatir', n, ad)),
    ] } } },
    visualContainerObjects: kap('#FFFFFF', 12),
  });
}

// 3) sayfa listesi
{
  const p = path.join(def, 'pages/pages.json');
  const pg = readJson(p);
  if (!pg.pageOrder.includes(SAYFA)) pg.pageOrder.push(SAYFA);
  pg.activePageName = 'AnaSayfa';
  writeJson(p, pg);
}
console.log('ok');
