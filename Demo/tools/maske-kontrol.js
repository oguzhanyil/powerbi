// =====================================================================================
//  Maskeleme sizinti kontrolu: ham SQLite'taki gercek adlar demo veritabaninda kaldi mi?
//
//  Calistir (depo kokunden, maskele.sql'den SONRA):
//    node Demo/tools/maske-kontrol.js --kaynak tmp/ham/Firma1.sqlite --db DEMO_FIRMA1 --ek tmp/ham/Firma1.2.sqlite
//    (--ek istege bagli, virgulle birden fazla dosya: satis calisani ve proje adlari oradan okunur)
//
//  Iki kontrol:
//    1. Esitlik: maskelenen kolonda (ornek OCRD.CardName) ham degerle ayni kalan satir sayisi.
//    2. Arama:   gercek muhatap/personel/sirket adlarinin, belge ve kart tablolarinin TUM metin
//                kolonlarinda (birlestirilmis) gecip gecmedigi.
//  Ekrana yalniz SAYI basar, ad basmaz. Gercek adlari iceren gecici SQL dosyasi tmp/ altinda
//  olusur ve is bitince silinir. Bulgu varsa cikis kodu 1 olur.
// =====================================================================================

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const Database = require('better-sqlite3');

function arg(ad, v) { const i = process.argv.indexOf('--' + ad); return i === -1 ? v : process.argv[i + 1]; }
const kaynak = arg('kaynak');
const dbAdi = arg('db');
const sunucu = arg('sunucu', '(localdb)\\MSSQLLocalDB');
if (!kaynak || !dbAdi) { console.error('Kullanim: --kaynak <dosya.sqlite> --db <VERITABANI>'); process.exit(1); }

const depoKok = path.resolve(__dirname, '..', '..');
const lite = new Database(path.resolve(depoKok, kaynak), { readonly: true, fileMustExist: true });
const tabloVar = t => !!lite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);

// ---------------------------------------------------------------- ham adlar
// En az 5 karakter: kisa degerler (ornek "ABC") rastgele metinlerde de gecer, yanlis alarm verir.
const orj = [];
const ekle = (tur, satirlar) => { for (const r of satirlar) if (r.v && String(r.v).trim().length >= 5) orj.push([tur, String(r.v).trim()]); };
ekle('muhatap', lite.prepare('SELECT DISTINCT CardName v FROM OCRD').all());
ekle('personel', lite.prepare("SELECT DISTINCT firstName || ' ' || lastName v FROM OHEM").all());
ekle('sirket', lite.prepare('SELECT CompnyName v FROM OADM').all());
if (tabloVar('OSLP')) ekle('satisci', lite.prepare('SELECT DISTINCT SlpName v FROM OSLP').all());
// Ek dosyalar (ornek Firma1.2.sqlite): satis calisani ve proje adlari
for (const ekDosya of (arg('ek') ? String(arg('ek')).split(',') : [])) {
  const ek = new Database(path.resolve(depoKok, ekDosya), { readonly: true, fileMustExist: true });
  const ekVar = t => !!ek.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);
  if (ekVar('OSLP')) ekle('satisci', ek.prepare('SELECT DISTINCT SlpName v FROM OSLP').all());
  if (ekVar('OPRJ')) ekle('proje', ek.prepare('SELECT DISTINCT PrjName v FROM OPRJ').all());
  ek.close();
}
// Esitlik kontrolu icin (aramada kullanilmaz: "KASA" gibi genel adlar sahte adlarda da gecer)
const altHesap = lite.prepare('SELECT AcctCode k, AcctName v FROM OACT WHERE length(AcctCode) > 3 AND Levels > 2').all();
const depo = lite.prepare('SELECT WhsCode k, WhsName v FROM OWHS').all();
lite.close();

// ---------------------------------------------------------------- gecici SQL
const q = s => "N'" + String(s).replace(/'/g, "''") + "'";
const parcala = (dizi, n) => Array.from({ length: Math.ceil(dizi.length / n) }, (_, i) => dizi.slice(i * n, i * n + n));
let sql = 'SET NOCOUNT ON;\nCREATE TABLE #Orj (tur nvarchar(20), deger nvarchar(400));\n';
for (const p of parcala(orj, 900)) sql += 'INSERT INTO #Orj VALUES ' + p.map(([t, v]) => `(${q(t)},${q(v)})`).join(',') + ';\n';
sql += 'CREATE TABLE #Kod (tur nvarchar(20), kod nvarchar(50), deger nvarchar(400));\n';
for (const p of parcala([...altHesap.map(r => ['hesap', r.k, r.v]), ...depo.map(r => ['depo', r.k, r.v])], 900))
  sql += 'INSERT INTO #Kod VALUES ' + p.map(([t, k, v]) => `(${q(t)},${q(k)},${q(v)})`).join(',') + ';\n';

// 1. Esitlik
sql += `
SELECT 'esitlik', 'OCRD.CardName', COUNT(*) FROM dbo.OCRD c WHERE c.CardName IN (SELECT deger FROM #Orj WHERE tur='muhatap')
UNION ALL SELECT 'esitlik', 'OHEM ad soyad', COUNT(*) FROM dbo.OHEM h WHERE h.firstName + ' ' + h.lastName IN (SELECT deger FROM #Orj WHERE tur='personel')
UNION ALL SELECT 'esitlik', 'OADM.CompnyName', COUNT(*) FROM dbo.OADM a WHERE a.CompnyName IN (SELECT deger FROM #Orj WHERE tur='sirket')
UNION ALL SELECT 'esitlik', 'OACT alt hesap adi', COUNT(*) FROM dbo.OACT a JOIN #Kod k ON k.tur='hesap' AND k.kod=a.AcctCode AND k.deger=a.AcctName
UNION ALL SELECT 'esitlik', 'OWHS.WhsName', COUNT(*) FROM dbo.OWHS w JOIN #Kod k ON k.tur='depo' AND k.kod=w.WhsCode AND k.deger=w.WhsName;
`;

// 2. Arama: her tablonun tum metin kolonlari birlestirilir, gercek adlar icinde aranir
const aramaTablolari = ['OCRD', 'OADM', 'OHEM', 'OWHS', 'OACT', 'OJDT', 'OINV', 'ORIN', 'ORDR', 'OPOR', 'OPDN', 'OPCH', 'OIGN', 'OIGE', 'OWOR', 'OSLP', 'OPRJ', 'ORCT', 'OVPM', 'OCHH'];
for (const t of aramaTablolari) {
  sql += `
IF OBJECT_ID('dbo.${t}') IS NOT NULL
BEGIN
  -- Hiz icin: nvarchar(4000) (max tipleri yavastir) ve ikili harmanlama (BIN2: dil kurallari
  -- uygulanmaz, bayt bayt karsilastirir). Ham deger birebir kopyalanmissa yine bulunur.
  DECLARE @k_${t} nvarchar(max) = (SELECT STRING_AGG(CAST('CAST(' + QUOTENAME(COLUMN_NAME) + ' AS nvarchar(4000))' AS nvarchar(max)), ',')
    FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='${t}' AND DATA_TYPE IN ('nvarchar','varchar','ntext','text','nchar','char')
      AND (CHARACTER_MAXIMUM_LENGTH >= 5 OR CHARACTER_MAXIMUM_LENGTH = -1 OR DATA_TYPE IN ('ntext','text')));
  DECLARE @s_${t} nvarchar(max) = N'SELECT ''arama'', ''${t}'', COUNT(*) FROM (SELECT CAST(CONCAT_WS(N''|'', ' + @k_${t} + N') AS nvarchar(4000)) COLLATE Latin1_General_BIN2 AS metin FROM dbo.${t}) x
    WHERE x.metin <> N'''' AND EXISTS (SELECT 1 FROM #Orj o WHERE CHARINDEX(o.deger COLLATE Latin1_General_BIN2, x.metin) > 0);';
  EXEC sp_executesql @s_${t};
END`;
}

const dosya = path.join(depoKok, 'tmp', `maske-kontrol-${process.pid}.sql`);
fs.mkdirSync(path.dirname(dosya), { recursive: true });
fs.writeFileSync(dosya, sql, 'utf8');
let r;
try {
  r = spawnSync('sqlcmd', ['-S', sunucu, '-E', '-b', '-d', dbAdi, '-h', '-1', '-W', '-s', '|', '-f', '65001', '-i', dosya], { encoding: 'utf8', maxBuffer: 1 << 26 });
} finally {
  fs.unlinkSync(dosya);   // gercek adlari iceren dosya her durumda silinir
}
if (r.status !== 0) { console.error('sqlcmd hatasi:\n' + r.stdout + r.stderr); process.exit(2); }

// ---------------------------------------------------------------- rapor
console.log(`Kontrol edilen gercek ad: ${orj.length} (muhatap/personel/sirket/satisci/proje), alt hesap: ${altHesap.length}, depo: ${depo.length}\n`);
let bulgu = 0;
for (const satir of r.stdout.trim().split(/\r?\n/).filter(Boolean)) {
  const [tur, yer, n] = satir.split('|');
  const sayi = Number(n);
  bulgu += sayi;
  console.log(`${sayi === 0 ? 'temiz ' : 'BULGU '} ${tur.padEnd(8)} ${yer.padEnd(22)} ${sayi}`);
}
console.log(bulgu === 0 ? '\nSonuc: sizinti yok.' : `\nSonuc: ${bulgu} satirda gercek ad bulundu. Hangi kolonda oldugunu bulmak icin tabloyu inceleyin.`);
process.exit(bulgu === 0 ? 0 : 1);
