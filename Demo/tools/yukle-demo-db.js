// =====================================================================================
//  Ham SQLite (tmp/ham/*.sqlite) -> SQL Server (LocalDB) demo veritabani
//
//  Calistir (depo kokunden):
//    node Demo/tools/yukle-demo-db.js --kaynak tmp/ham/Firma1.sqlite --db DEMO_FIRMA1
//    node Demo/tools/yukle-demo-db.js --kaynak tmp/ham/Firma1-ek.sqlite --db DEMO_FIRMA1 --ekle
//  Secenekler:
//    --sunucu "(localdb)\MSSQLLocalDB"   hedef SQL Server (varsayilan LocalDB)
//    --tablo OACT,JDT1                   yalniz bu tablolar (deneme icin)
//    --ekle                              veritabanini silmeden ekle (ek dosyalar icin)
//
//  Ne yapar:
//    1. Veritabanini (yoksa) olusturur. --ekle yoksa ve varsa ONCE SILER.
//    2. Her tabloyu _sema'daki OZGUN tiplerle (nvarchar(n), numeric(p,s), datetime...) olusturur.
//       Boylece demo veritabani canli SAP B1 SQL Server'iyla ayni tiplerde olur.
//    3. Satirlari UTF-16 metin dosyasina yazar, bcp ile toplu yukler.
//    4. Satir sayisini _sayim ile karsilastirir; tutmazsa hata verir.
//
//  Maskeleme bu betigin isi DEGIL: yuklemeden sonra Demo/sql/maskele.sql calistirilir.
//  Gecici dosyalar tmp/bcp/ altinda olusur ve tablo yuklenince silinir (git'e girmez).
// =====================================================================================

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const Database = require('better-sqlite3');

// ---------------------------------------------------------------- argumanlar
function arg(ad, varsayilan) {
  const i = process.argv.indexOf('--' + ad);
  if (i === -1) return varsayilan;
  const v = process.argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
}
const kaynak = arg('kaynak');
const dbAdi = arg('db');
const sunucu = arg('sunucu', '(localdb)\\MSSQLLocalDB');
const ekle = arg('ekle', false) === true;
const tabloFiltre = arg('tablo') ? String(arg('tablo')).split(',') : null;

if (!kaynak || !dbAdi) {
  console.error('Kullanim: node Demo/tools/yukle-demo-db.js --kaynak <dosya.sqlite> --db <VERITABANI> [--ekle] [--tablo A,B]');
  process.exit(1);
}
if (!/^[A-Za-z0-9_]+$/.test(dbAdi)) throw new Error('Veritabani adi yalniz harf, rakam ve _ icerebilir: ' + dbAdi);

const depoKok = path.resolve(__dirname, '..', '..');
const geciciKlasor = path.join(depoKok, 'tmp', 'bcp');
fs.mkdirSync(geciciKlasor, { recursive: true });

// bcp alan/satir ayiraclari: veride gecmesi neredeyse imkansiz diziler.
// Yine de her deger kontrol edilir; gecerse yukleme durur (sessizce bozuk veri yuklenmez).
const ALAN = '|~|';
const SATIR = '|~~|\n';

// ---------------------------------------------------------------- yardimcilar
function sqlcmd(sorgu, veritabani) {
  const r = spawnSync('sqlcmd', ['-S', sunucu, '-E', '-b', '-h', '-1', '-W', '-d', veritabani || 'master', '-Q', 'SET NOCOUNT ON; ' + sorgu], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('sqlcmd hatasi:\n' + (r.stdout || '') + (r.stderr || '') + '\nSorgu: ' + sorgu.slice(0, 500));
  return r.stdout.trim();
}

// _sema satirindan SQL Server kolon tanimi
function kolonTipi(k) {
  const t = k.veri_tipi.toLowerCase();
  switch (t) {
    case 'nvarchar': case 'varchar': case 'nchar': case 'char':
      return `${t}(${k.uzunluk > 0 ? k.uzunluk : 'max'})`;
    case 'numeric': case 'decimal':
      return `${t}(${k.kesinlik || 19},${k.olcek == null ? 6 : k.olcek})`;
    case 'int': case 'smallint': case 'bigint': case 'tinyint':
    case 'datetime': case 'date': case 'datetime2': case 'ntext': case 'text': case 'float': case 'real':
      return t;
    default:
      throw new Error(`Desteklenmeyen tip: ${k.tablo}.${k.kolon} ${k.veri_tipi}`);
  }
}

// Degeri bcp metin bicimine cevir. NULL -> bos alan (bcp -k ile NULL olarak yuklenir).
function bicimle(v, tablo, kolon) {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'string' ? v : String(v);
  if (s.includes('|~')) throw new Error(`Ayirac dizisi veride geciyor: ${tablo}.${kolon}`);
  return s;
}

// ---------------------------------------------------------------- ana akis
const kaynakYol = path.resolve(depoKok, kaynak);
const lite = new Database(kaynakYol, { readonly: true, fileMustExist: true });

const sema = lite.prepare('SELECT tablo, kolon, sira, veri_tipi, uzunluk, kesinlik, olcek, bos_olabilir FROM _sema ORDER BY tablo, sira').all();
const sayim = Object.fromEntries(lite.prepare('SELECT tablo, sqlite_satir FROM _sayim').all().map(r => [r.tablo, r.sqlite_satir]));
const tablolar = lite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_%' ESCAPE '\\' ORDER BY name").all()
  .map(r => r.name)
  .filter(t => !tabloFiltre || tabloFiltre.includes(t));

// 1. Veritabani
const varMi = sqlcmd(`SELECT COUNT(*) FROM sys.databases WHERE name = '${dbAdi}'`) === '1';
if (varMi && !ekle) {
  console.log(`Veritabani ${dbAdi} var, --ekle verilmedigi icin siliniyor...`);
  sqlcmd(`ALTER DATABASE [${dbAdi}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${dbAdi}];`);
}
if (!varMi || !ekle) {
  // SAP B1 SQL Server kurulumlarinda yaygin harmanlama. Turkish_CI_AS kullanilmaz:
  // orada 'I' ile 'i' ayni harf degildir ve "TRANSID" ile "TransId" farkli tanimlayici olur.
  sqlcmd(`CREATE DATABASE [${dbAdi}] COLLATE SQL_Latin1_General_CP1_CI_AS; ALTER DATABASE [${dbAdi}] SET RECOVERY SIMPLE;`);
  console.log(`Veritabani ${dbAdi} olusturuldu.`);
}

// 2-4. Tablolar
const basla = Date.now();
for (const tablo of tablolar) {
  const kolonlar = sema.filter(k => k.tablo === tablo);
  const liteKolonlar = lite.prepare(`SELECT name FROM pragma_table_info('${tablo.replace(/'/g, "''")}')`).all().map(r => r.name);
  if (kolonlar.length === 0) throw new Error(`${tablo} icin _sema kaydi yok`);
  if (kolonlar.length !== liteKolonlar.length) throw new Error(`${tablo}: _sema ${kolonlar.length} kolon, SQLite ${liteKolonlar.length} kolon`);

  const ddl = kolonlar.map(k => `[${k.kolon}] ${kolonTipi(k)} ${k.bos_olabilir === 'NO' ? 'NOT NULL' : 'NULL'}`).join(',\n  ');
  sqlcmd(`IF OBJECT_ID('dbo.[${tablo}]') IS NOT NULL DROP TABLE dbo.[${tablo}]; CREATE TABLE dbo.[${tablo}] (\n  ${ddl}\n);`, dbAdi);

  // Satirlari UTF-16LE dosyaya yaz (bcp -w bu bicimi bekler). ~4 MB'lik parcalarla.
  const dosya = path.join(geciciKlasor, `${dbAdi}.${tablo}.dat`);
  const fd = fs.openSync(dosya, 'w');
  const secim = 'SELECT ' + kolonlar.map(k => `"${k.kolon}"`).join(', ') + ` FROM "${tablo}"`;
  let parca = [];
  let parcaUzunluk = 0;
  let satir = 0;
  for (const r of lite.prepare(secim).raw().iterate()) {
    const metin = r.map((v, i) => bicimle(v, tablo, kolonlar[i].kolon)).join(ALAN) + SATIR;
    parca.push(metin);
    parcaUzunluk += metin.length;
    satir++;
    if (parcaUzunluk > 2_000_000) {
      fs.writeSync(fd, Buffer.from(parca.join(''), 'utf16le'));
      parca = []; parcaUzunluk = 0;
    }
  }
  if (parca.length) fs.writeSync(fd, Buffer.from(parca.join(''), 'utf16le'));
  fs.closeSync(fd);

  if (satir > 0) {
    const b = spawnSync('bcp', [`dbo.[${tablo}]`, 'in', dosya, '-S', sunucu, '-T', '-d', dbAdi,
      '-w', '-t', ALAN, '-r', SATIR, '-k', '-b', '50000', '-h', 'TABLOCK', '-m', '1'], { encoding: 'utf8' });
    if (b.status !== 0 || /Error|Hata/i.test(b.stdout)) {
      throw new Error(`bcp hatasi (${tablo}). Dosya incelemek icin birakildi: ${dosya}\n${b.stdout}\n${b.stderr}`);
    }
  }
  fs.unlinkSync(dosya);

  const yuklenen = Number(sqlcmd(`SELECT COUNT_BIG(*) FROM dbo.[${tablo}]`, dbAdi));
  const beklenen = sayim[tablo] ?? satir;
  const durum = yuklenen === beklenen ? 'tamam' : 'FARKLI';
  console.log(`${tablo.padEnd(8)} ${String(yuklenen).padStart(9)} satir  ${durum}  (${((Date.now() - basla) / 1000).toFixed(0)} sn)`);
  if (yuklenen !== beklenen) throw new Error(`${tablo}: beklenen ${beklenen}, yuklenen ${yuklenen}`);
}

lite.close();
console.log(`\nBitti: ${tablolar.length} tablo, ${((Date.now() - basla) / 1000).toFixed(0)} sn. Siradaki adim: Demo/sql/maskele.sql`);
