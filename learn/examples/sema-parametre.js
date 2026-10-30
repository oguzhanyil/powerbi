// =====================================================================================
//  ORNEK: Parametreyi SQL metnine guvenle koymak — izinli liste + yer tutucu
//  Ders : learn/power-bi/power-query-parametre.md
//  Calistir:  node learn/examples/sema-parametre.js
//
//  Power Query'deki yontemin JavaScript karsiligi. Veritabanina BAGLANMAZ; uretilen SQL metnini yazar.
//  1) SQL metninde sema adi yerine {SEMA} yer tutucusu
//  2) Parametre once izinli listede mi diye kontrol edilir
//  3) Gecerliyse yer tutucu cift tirnakli sema adiyla degistirilir
// =====================================================================================

const SQL = 'SELECT T0."DocDate", T1."LineTotal" FROM {SEMA}.OINV T0 JOIN {SEMA}.INV1 T1 ON T0."DocEntry" = T1."DocEntry"';
const IZINLI = ['FIRMA_A', 'FIRMA_B'];

function sorguUret(sirket) {
  if (!IZINLI.includes(sirket)) throw new Error(`Gecersiz sirket: ${sirket}`);   // izinli liste
  const sema = `"${sirket}"`;                                                     // HANA: sema adi cift tirnakta
  return SQL.split('{SEMA}').join(sema);                                          // tum yer tutucular
}

// Yalnizca birlestirme yapan (KONTROLSUZ) surum: ayni isi yapar ama her metni kabul eder.
function sorguUretKontrolsuz(sirket) {
  return SQL.split('{SEMA}').join(`"${sirket}"`);
}

for (const deneme of ['FIRMA_A', 'FIRMA_B', 'FIRMA_C', 'FIRMA_A".OINV; DROP TABLE x; --']) {
  console.log(`\n>> Sirket = ${deneme}`);
  try {
    console.log('kontrollu  :', sorguUret(deneme));
  } catch (e) {
    console.log('kontrollu  : HATA ->', e.message);
  }
  console.log('kontrolsuz :', sorguUretKontrolsuz(deneme));
}
