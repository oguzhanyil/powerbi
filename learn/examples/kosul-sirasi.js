// =====================================================================================
//  ORNEK: Kosul sirasi — "ilk eslesen kazanir"
//  Ders : learn/programming/kosul-sirasi-ilk-eslesen-kazanir.md
//  Calistir:  node learn/examples/kosul-sirasi.js
//
//  Uydurma satis satirlarini rapor basliklarina ayirir. Ayni kurallar iki farkli SIRAYLA yazilir:
//    1) Yanlis sira : genel kural ozel kurallardan once -> ozel kurallar hic calismaz ("olu dal")
//    2) Dogru sira  : ozelden genele
//  Sonra kurallari bir LISTE (veri) olarak yazip her kuralin kac satiri yakaladigini sayar;
//  hic satir yakalamayan kural = olu dal adayi.
// =====================================================================================

// ---------------------------------------------------------------- 1) Uydurma veri
// Her satir bir nesne: { alan: deger, ... }
const satirlar = [
  { urun: 'U1', grup: 'YAG', marka: 'GUNES',  sahip: 'KENDI', pazar: 'IHRACAT', tutar: 100 },
  { urun: 'U2', grup: 'YAG', marka: 'YILDIZ', sahip: 'KENDI', pazar: 'IHRACAT', tutar: 250 },
  { urun: 'U3', grup: 'YAG', marka: 'DENIZ',  sahip: 'KENDI', pazar: 'IHRACAT', tutar: 80 },
  { urun: 'U4', grup: 'YAG', marka: 'DENIZ',  sahip: 'FASON', pazar: 'IHRACAT', tutar: 40 },
  { urun: 'U5', grup: 'YAG', marka: 'GUNES',  sahip: 'KENDI', pazar: 'YURTICI', tutar: 60 },
  { urun: 'U6', grup: 'UN',  marka: 'GUNES',  sahip: 'KENDI', pazar: 'YURTICI', tutar: 30 },
];

// ---------------------------------------------------------------- 2) Yanlis sira
// if / else if zinciri yukaridan asagi okunur. Ilk dogru kosulun blogu calisir, gerisine BAKILMAZ.
function baslikYanlis(s) {
  if (s.grup === 'YAG' && s.sahip === 'KENDI' && s.pazar === 'IHRACAT') {
    return 'Ihracat - kendi markalar (genel)';          // GENEL kural: YILDIZ'i da yakalar
  } else if (s.grup === 'YAG' && s.marka === 'YILDIZ' && s.pazar === 'IHRACAT') {
    return 'Ihracat - YILDIZ';                          // OZEL kural: buraya hic gelinmez
  } else if (s.grup === 'YAG' && s.sahip === 'FASON' && s.pazar === 'IHRACAT') {
    return 'Ihracat - fason';
  } else if (s.grup === 'YAG' && s.pazar === 'YURTICI') {
    return 'Yurt ici yag';
  } else {
    return 'TANIMSIZ';                                  // hicbir kurala uymayan satir
  }
}

// ---------------------------------------------------------------- 3) Dogru sira
// Ayni kurallar; tek fark OZEL kuralin GENEL kuraldan once yazilmasi.
function baslikDogru(s) {
  if (s.grup === 'YAG' && s.marka === 'YILDIZ' && s.pazar === 'IHRACAT') {
    return 'Ihracat - YILDIZ';
  } else if (s.grup === 'YAG' && s.sahip === 'KENDI' && s.pazar === 'IHRACAT') {
    return 'Ihracat - kendi markalar (genel)';
  } else if (s.grup === 'YAG' && s.sahip === 'FASON' && s.pazar === 'IHRACAT') {
    return 'Ihracat - fason';
  } else if (s.grup === 'YAG' && s.pazar === 'YURTICI') {
    return 'Yurt ici yag';
  } else {
    return 'TANIMSIZ';
  }
}

console.log('--- Satir satir karsilastirma');
// console.table: dizi icindeki nesneleri tablo olarak yazar.
console.table(satirlar.map(s => ({
  urun: s.urun,
  marka: s.marka,
  yanlisSira: baslikYanlis(s),
  dogruSira: baslikDogru(s),
})));

// ---------------------------------------------------------------- 4) Kurallar veri olarak
// Kurallari koda gommek yerine bir listeye yazinca onlari SAYABILIR, RAPORLAYABILIR, TEST EDEBILIRIZ.
// kosul: satiri alip true/false donduren kucuk bir fonksiyon (ok fonksiyonu: s => ...).
const kurallarYanlisSira = [
  { ad: 'Ihracat - kendi markalar (genel)', kosul: s => s.grup === 'YAG' && s.sahip === 'KENDI' && s.pazar === 'IHRACAT' },
  { ad: 'Ihracat - YILDIZ',                 kosul: s => s.grup === 'YAG' && s.marka === 'YILDIZ' && s.pazar === 'IHRACAT' },
  { ad: 'Ihracat - fason',                  kosul: s => s.grup === 'YAG' && s.sahip === 'FASON' && s.pazar === 'IHRACAT' },
  { ad: 'Yurt ici yag',                     kosul: s => s.grup === 'YAG' && s.pazar === 'YURTICI' },
];

// Ilk eslesen kurali bul. Array.find tam olarak "ilk eslesen kazanir" demektir.
function baslikBul(kurallar, satir) {
  const kural = kurallar.find(k => k.kosul(satir));
  return kural ? kural.ad : 'TANIMSIZ';
}

// Her kural kac satir yakaladi?
function kuralSayimi(kurallar, veri) {
  const sayac = {};                                   // { 'kural adi': adet }
  for (const k of kurallar) sayac[k.ad] = 0;          // once hepsini 0 yap
  sayac['TANIMSIZ'] = 0;
  for (const s of veri) sayac[baslikBul(kurallar, s)] += 1;
  return sayac;
}

console.log('--- Kural basina yakalanan satir (yanlis sira)');
const sayim = kuralSayimi(kurallarYanlisSira, satirlar);
console.table(sayim);

// 0 satir yakalayan kural: ya veride hic yok ya da ondan onceki bir kural onu "golgeliyor".
const olu = Object.keys(sayim).filter(ad => ad !== 'TANIMSIZ' && sayim[ad] === 0);
console.log('Olu dal adaylari:', olu.length ? olu.join(', ') : 'yok');
