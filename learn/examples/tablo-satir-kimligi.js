// Ders: learn/power-bi/tablo-satir-kimligi.md
// Calistir: node learn/examples/tablo-satir-kimligi.js
//
// Power BI tablo gorseli, ozetlenmeyen kolonlarda SQL'deki GROUP BY gibi davranir:
// GORUNEN kolonlarin her farkli birlesimi icin TEK satir cizer. Bu dosya o davranisi taklit eder.
// Uydurma veri: iki uretim emri ayni bileseni kullaniyor.

const bilesenler = [
  { emirNo: 501, kalem: 'B-10', ad: 'Toz boya', planlanan: 2.5 },
  { emirNo: 502, kalem: 'B-10', ad: 'Toz boya', planlanan: 2.5 },   // ayni kalem, ayni miktar, BASKA emir
  { emirNo: 502, kalem: 'B-20', ad: 'Iscilik',  planlanan: 5 },
  { emirNo: 503, kalem: 'B-20', ad: 'Iscilik',  planlanan: 20 },
];

// Tablo gorselinin yaptigi: secilen kolonlara gore grupla, her grup bir satir.
function tabloGorseli(satirlar, kolonlar) {
  const gruplar = new Map();                       // anahtar -> satir (tekrar edenler tek kalir)
  for (const s of satirlar) {
    const anahtar = kolonlar.map(k => s[k]).join(' | ');
    if (!gruplar.has(anahtar)) gruplar.set(anahtar, Object.fromEntries(kolonlar.map(k => [k, s[k]])));
  }
  return [...gruplar.values()];
}

console.log('Kaynakta', bilesenler.length, 'satir var.\n');

console.log('1) Emir No YOK  -> B-20 iki kez gorunur (miktarlar farkli), "cift kayit" sanilir:');
console.table(tabloGorseli(bilesenler, ['kalem', 'ad', 'planlanan']));

console.log('2) Ayni durum, ama B-10 satirlari BIREBIR ayni -> tek satira BIRLESIR (bir kayit gorunmez olur):');
console.log('   Gorunen satir sayisi:', tabloGorseli(bilesenler, ['kalem', 'ad', 'planlanan']).length, '/ kaynak:', bilesenler.length);

console.log('\n3) Emir No EKLENINCE -> her satir ayirt edilir, kayip ve karisiklik yok:');
console.table(tabloGorseli(bilesenler, ['emirNo', 'kalem', 'ad', 'planlanan']));
