// =====================================================================================
//  ORNEK: Yama betigi — dosyayi oku, degistir, yaz (ve tekrar calistirilabilir yap)
//  Dersler: learn/programming/node-json-oku-degistir-yaz.md, learn/concepts/idempotency.md
//  Calistir:  node learn/examples/json-yama.js
//
//  learn/examples/veri/ altindaki ornek dosyalari ISLETIM SISTEMININ GECICI KLASORUNE kopyalar
//  ve yamayi KOPYA uzerinde IKI KEZ calistirir. Depodaki dosyalar degismez.
//    1) visual.json (rapor gorseli): karta golge ac, baslik ekle            -> JSON yamasi
//    2) Satis.tmdl  (model)        : yoksa "IadeTutar" olcusunu ekle        -> metin yamasi
//  Ikinci calistirmada "degisiklik yok" gorulmeli: buna idempotent (tekrar calistirilabilir) denir.
// =====================================================================================

const fs = require('fs');            // dosya okuma/yazma
const path = require('path');        // klasor yollarini isletim sistemine uygun birlestirme
const os = require('os');            // os.tmpdir(): gecici klasor

// ---------------------------------------------------------------- 1) Hazirlik: kopya al
const kaynak = path.join(__dirname, 'veri');
const calisma = fs.mkdtempSync(path.join(os.tmpdir(), 'json-yama-'));   // her calistirmada yeni bos klasor
for (const ad of ['ornek-visual.json', 'Satis.tmdl']) {
  fs.copyFileSync(path.join(kaynak, ad), path.join(calisma, ad));
}
console.log('Calisma klasoru:', calisma);

// ---------------------------------------------------------------- 2) Yardimci fonksiyonlar
const jsonOku = p => JSON.parse(fs.readFileSync(p, 'utf8'));              // metin -> nesne
const jsonYaz = (p, o) => fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8'); // nesne -> metin
// PBIR'de sabit degerler bu kabukla yazilir: { expr: { Literal: { Value: "..." } } }
const lit = deger => ({ expr: { Literal: { Value: deger } } });

// ---------------------------------------------------------------- 3) JSON yamasi
function gorselYamasi(dosya) {
  const once = fs.readFileSync(dosya, 'utf8');      // karsilastirmak icin ham metni sakla
  const v = jsonOku(dosya);

  // Yol uzerindeki nesne yoksa olustur: "a = a || {}" -> a varsa kendisi, yoksa bos nesne.
  v.visual.visualContainerObjects = v.visual.visualContainerObjects || {};
  const vco = v.visual.visualContainerObjects;

  // Ayari EKLEMEK yerine ISTENEN DEGERE ESITLE. Kac kez calisirsa calissin sonuc ayni olur.
  vco.dropShadow = [{ properties: { show: lit('true') } }];
  vco.title = [{ properties: { show: lit('true'), text: lit("'Toplam satis'") } }];
  //                                                        ^ metin degeri tek tirnak icinde: "'...'"

  jsonYaz(dosya, v);
  return fs.readFileSync(dosya, 'utf8') !== once;   // true = dosya degisti
}

// ---------------------------------------------------------------- 4) Metin (TMDL) yamasi
function modelYamasi(dosya) {
  let t = fs.readFileSync(dosya, 'utf8');
  const nl = t.includes('\r\n') ? '\r\n' : '\n';     // dosyanin satir sonu neyse onu kullan

  // KORUMA 1: zaten varsa hicbir sey yapma (idempotency).
  if (t.includes('measure IadeTutar =')) return false;

  // KORUMA 2: dosya bekledigimiz hâlde degilse sessizce yanlis yere yazma; DUR ve haber ver.
  const capa = '\tcolumn Tutar';
  if (!t.includes(capa)) throw new Error('Satis.tmdl beklenen halde degil: "column Tutar" bulunamadi');

  const blok = [
    '\tmeasure IadeTutar = CALCULATE(SUM(Satis[Tutar]), Satis[Tur] = "iade")',
    '\t\tformatString: #,0',
    '\t\tlineageTag: ' + require('crypto').randomUUID(),   // her yeni nesneye benzersiz kimlik
    '', '',
  ].join(nl);
  t = t.replace(capa, blok + capa);                   // olcuyu kolonlarin ONUNE ekle
  fs.writeFileSync(dosya, t, 'utf8');
  return true;
}

// ---------------------------------------------------------------- 5) Iki kez calistir
for (const tur of [1, 2]) {
  const g = gorselYamasi(path.join(calisma, 'ornek-visual.json'));
  const m = modelYamasi(path.join(calisma, 'Satis.tmdl'));
  console.log(`${tur}. calistirma -> visual.json: ${g ? 'DEGISTI' : 'degisiklik yok'}, Satis.tmdl: ${m ? 'DEGISTI' : 'degisiklik yok'}`);
}

console.log('\n--- Satis.tmdl son hali');
console.log(fs.readFileSync(path.join(calisma, 'Satis.tmdl'), 'utf8'));
console.log('--- visual.json: visualContainerObjects');
console.log(JSON.stringify(jsonOku(path.join(calisma, 'ornek-visual.json')).visual.visualContainerObjects, null, 2));

fs.rmSync(calisma, { recursive: true, force: true });  // gecici klasoru temizle
