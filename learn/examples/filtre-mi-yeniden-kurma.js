// Ders: learn/power-bi/filtre-mi-yeniden-kurma.md
// Calistir: node learn/examples/filtre-mi-yeniden-kurma.js
//
// Uydurma uretim agaci: urun U, iki ara mamul (A, B) ve hammaddeler. Her dal (yol) bir satir.
// Soru: "A secilince tablo A'dan baslasin". Filtre bunu yapamaz; agaci A'dan yeniden kurmak gerekir.

const girdiler = {           // kalem -> dogrudan girdileri (bir alt seviye)
  U: ['A', 'B'],
  A: ['B', 'H1'],            // A, B'yi de kullaniyor: B iki yerde gecer
  B: ['H2'],
  H1: [], H2: [],
};

// Kokten yapraga kadar her yolu bir satir olarak uret (Lvl1, Lvl2, ...).
function yollar(kok, onEk = []) {
  const yol = [...onEk, kok];
  if (!girdiler[kok].length) return [yol];
  return girdiler[kok].flatMap(g => yollar(g, yol));
}

const yaz = (baslik, satirlar) => {
  console.log(`\n${baslik}`);
  for (const s of satirlar) console.log('  ' + s.map((k, i) => `Lvl${i + 1}=${k}`).join('  '));
};

const urunZinciri = yollar('U');
yaz('1) Urunun zinciri (kok U):', urunZinciri);

// FILTRE: "yolunda A gecen satirlar" (kopru tablo + iliski boyle calisir). Satir azalir, kok degismez.
yaz('2) FILTRE "A gecen dallar": Lvl1 hala U, A ikinci seviyede kalir', urunZinciri.filter(y => y.includes('A')));

// YENIDEN KURMA: zinciri A'dan kur (parametre ile SQL fonksiyonu boyle calisir). Kok A olur, ust kalemler yok.
yaz('3) YENIDEN KURMA (kok A): Lvl1 = A, U gorunmez', yollar('A'));
