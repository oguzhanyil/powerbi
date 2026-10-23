// =====================================================================================
//  ORNEK: Bildigin SQL sorgularinin JavaScript karsiligi
//  Ders : learn/programming/sql-bilenler-icin-programlama.md
//  Calistir:  node learn/examples/sql-den-js.js
//
//  SQL'de "ne istedigini" soylersin, veritabani "nasil" yapacagina karar verir (bildirimsel).
//  JavaScript'te "nasil" yapilacagini adim adim sen yazarsin (buyurgan). Ayni sonuca iki yoldan gidiyoruz.
// =====================================================================================

// Tablo = nesnelerden olusan dizi. Her nesne bir satir, her anahtar bir kolon.
const siparis = [
  { no: 1, musteri: 'M1', tutar: 120, gecikme: 0 },
  { no: 2, musteri: 'M2', tutar: 300, gecikme: 5 },
  { no: 3, musteri: 'M1', tutar: 80,  gecikme: 12 },
  { no: 4, musteri: 'M3', tutar: 50,  gecikme: null },   // NULL karsiligi: null
];
const musteri = [
  { kod: 'M1', ad: 'Alfa' },
  { kod: 'M2', ad: 'Beta' },
];

// SELECT no, tutar FROM siparis WHERE gecikme > 0
const gecikmis = siparis
  .filter(s => s.gecikme > 0)                   // WHERE  : satir sec (null > 0 -> false, SQL'deki gibi elenir)
  .map(s => ({ no: s.no, tutar: s.tutar }));    // SELECT : kolon sec / donustur
console.log('WHERE + SELECT:', gecikmis);

// SELECT no, CASE WHEN gecikme IS NULL THEN 'bilinmiyor' WHEN gecikme <= 0 THEN 'zamaninda' ELSE 'gecikmis' END
const durum = siparis.map(s => {
  let d;                                        // let: sonradan degeri atanacak degisken
  if (s.gecikme === null) d = 'bilinmiyor';     // IS NULL
  else if (s.gecikme <= 0) d = 'zamaninda';
  else d = 'gecikmis';
  return { no: s.no, durum: d };
});
console.log('CASE WHEN:', durum);

// SELECT musteri, SUM(tutar), COUNT(*) FROM siparis GROUP BY musteri
const grup = {};                                // { M1: { toplam, adet }, ... }
for (const s of siparis) {                      // her satir icin bir kez calisir
  if (!grup[s.musteri]) grup[s.musteri] = { toplam: 0, adet: 0 };   // grup yoksa ac
  grup[s.musteri].toplam += s.tutar;
  grup[s.musteri].adet += 1;
}
console.log('GROUP BY:', grup);

// SELECT s.no, m.ad FROM siparis s LEFT JOIN musteri m ON m.kod = s.musteri
const birlesik = siparis.map(s => {
  const m = musteri.find(x => x.kod === s.musteri);       // eslesen ilk satir; yoksa undefined
  return { no: s.no, ad: m ? m.ad : null };               // LEFT JOIN: eslesme yoksa NULL
});
console.log('LEFT JOIN:', birlesik);
