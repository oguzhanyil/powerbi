// Yama (2026-11-04): Parti Zinciri Matrix siralamasi - ayni ust altinda once acilabilir partiler, sonra hammadde,
// en sonda tekrar edenler (↻). Kullanici istegi: alti acilabilen satir kirilimin en ustunde olsun.
//  SQL: rpt.fn_PartiZinciriYil SiraLvl1..20 kolonlari (grup no 0/1/2 + etiket; tools/Gen-FnPartiZinciri.ps1).
//  Model: UretimZinciri'ne gizli SiraLvl<k> kolonlari; Lvl<k> "sortByColumn: SiraLvl<k>".
//   sortByColumn 1:1 ister: ayni etiket hep ayni anahtari alir (etiket = parti, ↻ isareti de etikette).
// Kullanim: node tools/patch-zincir-tekrar-sirasi.js [rapor]   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
//   rapor: test/uretimtakipraporu_TEST (varsayilan) ya da uretimtakipraporu.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const hedef = path.resolve(root, process.argv[2] || 'test/uretimtakipraporu_TEST');
const p = `${hedef}.SemanticModel/definition/tables/UretimZinciri.tmdl`;
if (!fs.existsSync(p)) throw new Error(`Bulunamadi: ${p}`);
if (execSync('tasklist /FI "IMAGENAME eq PBIDesktop.exe"').toString().includes('PBIDesktop.exe')) throw new Error('Power BI Desktop acik. Kapatip tekrar calistirin.');

let t = fs.readFileSync(p, 'utf8');
const nl = t.includes('\r\n') ? '\r\n' : '\n';
const L = Array.from({ length: 20 }, (_, i) => i + 1);

// 1) SiraLvl<k> kolonlari (gizli)
const ek = L.filter(k => !new RegExp(`\\tcolumn SiraLvl${k}\\r?\\n`).test(t)).map(k =>
  [`\tcolumn SiraLvl${k}`, '\t\tdataType: string', '\t\tisHidden', `\t\tlineageTag: ${randomUUID()}`, '\t\tsummarizeBy: none',
    `\t\tsourceColumn: SiraLvl${k}`, '', '\t\tannotation SummarizationSetBy = User', '', ''].join(nl));
if (ek.length) {
  const i = t.indexOf('\tpartition UretimZinciri');
  if (i < 0) throw new Error('UretimZinciri partition bulunamadi');
  t = t.slice(0, i) + ek.join('') + t.slice(i);
}

// 2) Lvl<k> -> sortByColumn: SiraLvl<k>  (kolon blogunda sourceColumn satirinin arkasina)
for (const k of L) {
  const re = new RegExp(`(\\tcolumn Lvl${k}\\r?\\n(?:\\t\\t[^\\r\\n]*\\r?\\n)*?\\t\\tsourceColumn: Lvl${k}\\r?\\n)(?!\\t\\tsortByColumn)`);
  if (!new RegExp(`\\tcolumn Lvl${k}\\r?\\n`).test(t)) throw new Error(`Lvl${k} kolonu bulunamadi`);
  t = t.replace(re, `$1\t\tsortByColumn: SiraLvl${k}${nl}`);
}
fs.writeFileSync(p, t, 'utf8');
console.log(`ok -> ${path.basename(hedef)}`);
