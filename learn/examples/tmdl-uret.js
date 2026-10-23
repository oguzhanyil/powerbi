// =====================================================================================
//  ORNEK: Veriden kod uretmek — tablo tanimlarindan TMDL metni
//  Ders : learn/programming/veri-ile-kod-uretmek.md
//  Calistir:  node learn/examples/tmdl-uret.js
//
//  Fikir: 20 kolonu elle 20 kez yazmak yerine kolonlari bir LISTE (veri) olarak tanimla,
//  TMDL metnini bir FONKSIYON uretsin. Yeni kolon = listeye bir satir. Bicim degisikligi = fonksiyonda tek satir.
//  Cikti ekrana yazilir; dosya yazilmaz.
// =====================================================================================

const { randomUUID } = require('crypto');   // { ... } = nesneden yalniz bir parcayi al (destructuring)

// ---------------------------------------------------------------- 1) VERI: ne istiyoruz?
// Her kolon: [ad, veri turu, secenekler]. Secenek yoksa {} varsayilir.
const SIPARIS_KOLON = [
  ['BelgeNo',     'int64',    { fmt: '0' }],
  ['MusteriAdi',  'string'],
  ['BelgeTarihi', 'dateTime', { fmt: 'dd.MM.yyyy' }],
  ['Tutar',       'double',   { fmt: '#,0.00' }],
  ['GecikmeGun',  'int64',    { fmt: '0' }],
  ['SatirId',     'int64',    { gizli: true }],
];

// Olculeri ureten fonksiyon: ayni olcu ailesi farkli tablolar icin (T = tablo adi, on = on ek).
const siparisOlculeri = (T, on) => [
  [`${on}_SatirSayisi`,     `COUNTROWS(${T}) + 0`,                                   '#,0'],
  [`${on}_ToplamTutar`,     `SUM(${T}[Tutar]) + 0`,                                  '#,0'],
  [`${on}_GecikmisSatir`,   `CALCULATE(COUNTROWS(${T}), ${T}[GecikmeGun] > 0) + 0`,  '#,0'],
];

const TABLOLAR = [
  { ad: 'AcikSatis',    kaynak: 'rapor.AcikSatis',    kolon: SIPARIS_KOLON, olcu: siparisOlculeri('AcikSatis', 'S') },
  { ad: 'AcikSatinAlma', kaynak: 'rapor.AcikSatinAlma', kolon: SIPARIS_KOLON, olcu: siparisOlculeri('AcikSatinAlma', 'A') },
];

// ---------------------------------------------------------------- 2) KOD: nasil yazilir?
// Bir tablo tanimini alir, TMDL metnini dondurur. Satirlari bir diziye ekleyip sonda birlestirir.
function tabloTmdl(t) {
  const s = [`table ${t.ad}`, `\tlineageTag: ${randomUUID()}`, ''];

  for (const [ad, ifade, fmt] of t.olcu) {              // [a, b, c] = dizinin elemanlarini isimlendir
    s.push(`\tmeasure ${ad} = ${ifade}`);
    if (fmt) s.push(`\t\tformatString: ${fmt}`);
    s.push(`\t\tlineageTag: ${randomUUID()}`, '');
  }

  for (const [ad, tur, o = {}] of t.kolon) {             // o = {}: ucuncu eleman yoksa bos nesne
    s.push(`\tcolumn ${ad}`, `\t\tdataType: ${tur}`);
    if (o.fmt) s.push(`\t\tformatString: ${o.fmt}`);
    if (o.gizli) s.push('\t\tisHidden');
    s.push(`\t\tlineageTag: ${randomUUID()}`, '\t\tsummarizeBy: none', `\t\tsourceColumn: ${ad}`, '');
  }

  s.push(
    `\tpartition ${t.ad} = m`,
    '\t\tmode: import',
    '\t\tsource =',
    '\t\t\t\tlet',
    `\t\t\t\t    Kaynak = Sql.Database(SqlServer, SqlDatabase, [Query = "SELECT * FROM ${t.kaynak}"])`,
    '\t\t\t\tin',
    '\t\t\t\t    Kaynak',
    '',
  );
  return s.join('\n');
}

// ---------------------------------------------------------------- 3) Calistir
for (const t of TABLOLAR) {
  const metin = tabloTmdl(t);
  console.log(`===== ${t.ad}.tmdl  (${metin.split('\n').length} satir, ${t.kolon.length} kolon, ${t.olcu.length} olcu)`);
  console.log(metin);
}
