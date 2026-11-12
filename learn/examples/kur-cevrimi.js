// =====================================================================================
//  ORNEK: Gunluk kur tablosu (bosluk doldurma), kur yonu ve iki cevrim yontemi
//  Ders : learn/power-bi/kur-cevrimi.md
//  Calistir (depo kokunden): node learn/examples/kur-cevrimi.js
//  Uydurma veri. Hicbir dosyaya yazmaz.
// =====================================================================================

// --- 1) Kaynaktaki kurlar: her gun yok (hafta sonu, tatil). Deger: 1 USD kac TL.
const kaynakKurlar = [
  { tarih: '2025-01-03', kur: 35.20 },   // cuma
  { tarih: '2025-01-06', kur: 35.50 },   // pazartesi (4-5 Ocak hafta sonu: kayit yok)
  { tarih: '2025-10-30', kur: 41.90 },
];

// Tarih metnine gun eklemek (UTC ile: saat dilimi kaymasin)
const gunEkle = (t, n) => { const d = new Date(t + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// --- 2) Bosluksuz gunluk tablo: ilk kurdan bitise kadar her gun; bos gun bir onceki gunun kuruyla doldurulur
//        (Power Query'deki Table.FillDown'in yaptigi is).
function gunlukKur(kurlar, bitis) {
  const harita = new Map(kurlar.map(k => [k.tarih, k.kur]));
  const sonuc = new Map();
  let son = null;
  for (let t = kurlar[0].tarih; t <= bitis; t = gunEkle(t, 1)) {
    if (harita.has(t)) son = harita.get(t);   // o gun kur var: guncelle
    sonuc.set(t, son);                        // yoksa son bilinen kur tasinir
  }
  return sonuc;
}
const kur = gunlukKur(kaynakKurlar, '2025-12-31');
console.log('Hafta sonu 2025-01-04 kuru (cumadan tasindi):', kur.get('2025-01-04'));
console.log('Ileri tarih 2025-12-15 kuru (son kur tasindi):', kur.get('2025-12-15'));

// --- 3) Kur yonu: bazi sistemler kuru ters tutar (1 TL kac USD). Cevrimden once tek bicime getir.
const tersKotasyon = 1 / 35.20;                          // kaynakta 0,0284...
console.log('Ters kotasyondan "1 USD = x TL":', (1 / tersKotasyon).toFixed(2));

// --- 4) Bir musterinin hareketleri (TL, borc +). Avans once alinmis, fatura sonra kesilmis.
const hareketler = [
  { tarih: '2025-01-04', aciklama: 'Avans tahsilati', tl: -70400 },   // cumartesi: cumanin kuru
  { tarih: '2025-10-30', aciklama: 'Satis faturasi', tl: 83800 },
];

// Yontem A — islem gunu kuru (tarihsel): her satir KENDI gununun kuruyla cevrilir, sonra toplanir.
const usdTarihsel = hareketler.reduce((t, h) => t + h.tl / kur.get(h.tarih), 0);
// Yontem B — rapor tarihi kuru (degerleme): once TL bakiye, sonra rapor gununun TEK kuruyla cevrilir.
const tlBakiye = hareketler.reduce((t, h) => t + h.tl, 0);
const raporTarihi = '2025-10-31';
const usdDegerleme = tlBakiye / kur.get(raporTarihi);

console.log('\nTL bakiye                 :', tlBakiye.toLocaleString('tr-TR'));
for (const h of hareketler) console.log(`  ${h.tarih} ${h.aciklama.padEnd(16)} ${String(h.tl).padStart(7)} TL / ${kur.get(h.tarih)} = ${(h.tl / kur.get(h.tarih)).toFixed(2)} USD`);
console.log('USD, islem gunu kuru (A)  :', usdTarihsel.toFixed(2));
console.log('USD, rapor tarihi kuru (B):', usdDegerleme.toFixed(2));
console.log('Fark = kur farki          :', (usdDegerleme - usdTarihsel).toFixed(2));

// --- 5) Performans: satir satir degil GUN gun cevirmek. Ayni gunun satirlari once toplanir.
const cokSatir = Array.from({ length: 10000 }, (_, i) => ({ tarih: i % 2 ? '2025-01-03' : '2025-01-06', tl: 100 }));
const gunToplam = new Map();
for (const s of cokSatir) gunToplam.set(s.tarih, (gunToplam.get(s.tarih) || 0) + s.tl);
const satirSatir = cokSatir.reduce((t, s) => t + s.tl / kur.get(s.tarih), 0);
const gunGun = [...gunToplam].reduce((t, [g, tl]) => t + tl / kur.get(g), 0);
console.log(`\n10.000 satir: satir satir ${cokSatir.length} bolme, gun gun ${gunToplam.size} bolme; sonuc ayni mi?`,
  Math.abs(satirSatir - gunGun) < 1e-6);
