// Yama (2026-10-27): Yonetici Paneli geri bildirimi - stok kullanilabilir, ozel uretim emirleri, bilesen stok alanlari.
//  SQL tarafi (sql/views/rpt.Yon_*.sql) ile birlikte gelir:
//   - Uretim sayfasi tum acik emirleri gosterir (Standart + Ozel, tum depolar): "Acik Uretim Siparisleri",
//     Tur ve Depo dilimleyicileri, emir tablosunda Depo.
//   - Bilesen tablosu: SAP uretim siparisi ekranindaki gibi Stokta / Rezerve / Sipariste + Kullanilabilir.
//   - Stok tablosunda "Miktar" basligi "Stokta" (SAP adi).
//   - (2026-10-27 ek) Bilesen tablosunda ilk kolon "Uretim No": ayni kalem farkli emirlerde kullanilinca
//     satirlar emir secilmeden yan yana gelir ve cift kayit gibi gorunuyordu.
// Kullanim: node tools/patch-yon-uretim-stok.js [rapor]   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
//   rapor: test/yoneticipanosu_TEST (varsayilan) ya da yoneticipanosu. Gelistirme akisi: once TEST, sonra
//   tools/Test-Kopya.ps1 -Islem CanliyaAktar.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const hedef = path.resolve(root, process.argv[2] || 'test/yoneticipanosu_TEST');
const ad = path.basename(hedef);
const sm = `${hedef}.SemanticModel/definition`;
const pages = `${hedef}.Report/definition/pages`;
if (!fs.existsSync(sm)) throw new Error(`Model bulunamadi: ${sm}`);
if (execSync('tasklist /FI "IMAGENAME eq PBIDesktop.exe"').toString().includes('PBIDesktop.exe')) throw new Error('Power BI Desktop acik. Kapatip tekrar calistirin.');

const lit = v => ({ expr: { Literal: { Value: v } } });
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8'); };
const gorsel = (sayfa, g) => path.join(pages, sayfa, 'visuals', g, 'visual.json');
const duzenle = (p, f) => { const v = readJson(p); f(v); writeJson(p, v); };
const kol = (T, p, adi) => ({ field: { Column: { Expression: { SourceRef: { Entity: T } }, Property: p } }, queryRef: `${T}.${p}`, nativeQueryRef: p, ...(adi ? { displayName: adi } : {}) });
const projeksiyonlar = v => v.visual.query.queryState.Values.projections;
// Tabloda kolon yoksa 'once' kolonundan once (yoksa sona) ekler.
const kolonEkle = (v, yeni, once) => {
  const l = projeksiyonlar(v);
  if (l.some(x => x.queryRef === yeni.queryRef)) return;
  const i = once ? l.findIndex(x => x.queryRef === once) : -1;
  l.splice(i < 0 ? l.length : i, 0, yeni);
};
const baslikDegistir = (v, metin) => { v.visual.visualContainerObjects.title[0].properties.text = lit(`'${metin.replace(/'/g, "''")}'`); };
const yaziDegistir = (v, metin) => { v.visual.objects.general[0].properties.paragraphs[0].textRuns[0].value = metin; };

// ---------- 1) Model
const tmdlKolonEkle = (tablo, kolonlar) => {
  const p = path.join(sm, 'tables', `${tablo}.tmdl`);
  let t = fs.readFileSync(p, 'utf8');
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  const ek = kolonlar.filter(([n]) => !new RegExp(`\\tcolumn ${n}\\r?\\n`).test(t)).map(([n, tip, fmt]) =>
    [`\tcolumn ${n}`, `\t\tdataType: ${tip}`, ...(fmt ? [`\t\tformatString: ${fmt}`] : []), `\t\tlineageTag: ${randomUUID()}`,
      '\t\tsummarizeBy: none', `\t\tsourceColumn: ${n}`, '', '\t\tannotation SummarizationSetBy = User', '', ''].join(nl));
  if (ek.length) {
    const i = t.indexOf(`\tpartition ${tablo}`);
    if (i < 0) throw new Error(`${tablo} partition bulunamadi`);
    t = t.slice(0, i) + ek.join('') + t.slice(i);
  }
  return [p, t];
};
{
  const [p, t] = tmdlKolonEkle('UretimBilesen', [['Stokta', 'double', '#,0.###'], ['Rezerve', 'double', '#,0.###'], ['Sipariste', 'double', '#,0.###'], ['UretimNo', 'int64', '0']]);
  fs.writeFileSync(p, t, 'utf8');
}
{
  let [p, t] = tmdlKolonEkle('UretimEmri', [['Depo', 'string']]);
  t = t.replace('"04 Yarı Mamul deposunda açık üretim emri yok."', '"Açık üretim emri yok."');
  fs.writeFileSync(p, t, 'utf8');
}

// ---------- 2) Gezinti dugmesi metni (her sayfada)
for (const s of fs.readdirSync(pages).filter(s => fs.existsSync(path.join(pages, s, 'page.json')))) {
  const p = gorsel(s, 'txtNavUretim04');
  if (fs.existsSync(p)) duzenle(p, v => yaziDegistir(v, 'Üretim Siparişleri'));
}

// ---------- 3) Uretim sayfasi
{
  duzenle(path.join(pages, 'Uretim04/page.json'), v => { v.displayName = 'Açık Üretim Siparişleri'; });
  duzenle(gorsel('Uretim04', 'txtSayfaBaslik'), v => yaziDegistir(v, 'Açık Üretim Siparişleri'));
  duzenle(gorsel('Uretim04', 'txtSayfaAciklama'), v => yaziDegistir(v, 'Tüm depolar, Standart ve Özel emirler  ·  Emir satırına tıklayın: bileşenler o emre daralır'));
  duzenle(gorsel('Uretim04', 'tblEmir'), v => {
    kolonEkle(v, kol('UretimEmri', 'Depo'), 'UretimEmri.PlanlananMiktar');
    baslikDegistir(v, 'Açık üretim emirleri (Planlandı / Onaylandı)');   // SAP "Serbest birakildi" raporda "Onaylandi"
  });
  // 04 deposu listesi kalem koduna gore sirali (canlida Desktop'ta yapilan siralama; TEST'ten aktarimda kaybolmasin)
  duzenle(gorsel('Uretim04', 'tblDepo04'), v => {
    if (!v.visual.query.sortDefinition) v.visual.query.sortDefinition = { sort: [{ field: kol('Stok', 'KalemKodu').field, direction: 'Ascending' }] };
  });
  duzenle(gorsel('Uretim04', 'tblBilesen'), v => {
    kolonEkle(v, kol('UretimBilesen', 'UretimNo', 'Üretim No'), projeksiyonlar(v)[0].queryRef);   // ilk kolon
    kolonEkle(v, kol('UretimBilesen', 'Stokta'), 'UretimBilesen.Kullanilabilir');
    kolonEkle(v, kol('UretimBilesen', 'Rezerve'), 'UretimBilesen.Kullanilabilir');
    kolonEkle(v, kol('UretimBilesen', 'Sipariste', 'Siparişte'), 'UretimBilesen.Kullanilabilir');
    baslikDegistir(v, 'Bileşenler — stok bileşenin deposundan · Kullanılabilir = Stokta − Rezerve + Siparişte · Eksik = 1: kalan ihtiyaç, başka emirlere rezerve edilmemiş stoktan fazla');
  });
  // Tur / Depo dilimleyicileri: durum mesajinin yerine; mesaj altlarina.
  const ornek = readJson(gorsel('Satis', 'slcGecikme'));
  const dilim = (name, x, w, p, adi, z) => {
    const v = JSON.parse(JSON.stringify(ornek));
    v.name = name;
    v.position = { x, y: 112, z, height: 76, width: w, tabOrder: z };
    v.visual.query.queryState.Values.projections = [{ ...kol('UretimEmri', p, adi), active: true }];
    return v;
  };
  if (!fs.existsSync(gorsel('Uretim04', 'slcTur'))) writeJson(gorsel('Uretim04', 'slcTur'), dilim('slcTur', 1170, 352, 'Tur', 'Tür', 252));
  if (!fs.existsSync(gorsel('Uretim04', 'slcDepo'))) writeJson(gorsel('Uretim04', 'slcDepo'), dilim('slcDepo', 1538, 352, 'Depo', 'Depo', 254));
  duzenle(gorsel('Uretim04', 'crdUretimDurum'), v => { v.position = { ...v.position, y: 196, height: 40 }; });
}

// ---------- 4) Ozet ve Stok sayfasi
duzenle(gorsel('Ozet', 'crdU_AcikEmir'), v => { projeksiyonlar(v)[0].displayName = 'Açık üretim emri'; });
duzenle(gorsel('Ozet', 'tblUretimOzet'), v => {
  baslikDegistir(v, 'Açık üretim emirleri');
  kolonEkle(v, kol('UretimEmri', 'Tur', 'Tür'), 'UretimEmri.KalemKodu');
  kolonEkle(v, kol('UretimEmri', 'Depo'), 'UretimEmri.PlanlananMiktar');
});
duzenle(gorsel('Stok', 'tblStok'), v => {
  const m = projeksiyonlar(v).find(x => x.queryRef === 'Stok.Miktar');
  if (m) m.displayName = 'Stokta';
});
console.log(`ok -> ${ad}`);
