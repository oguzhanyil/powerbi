// Yama (2026-11-04): Parti Zinciri - Kalem / Parti / Yil listesi yalniz Tip = M partiler.
//  Tip zincirdeki konumdan gelir (rpt.UretimParti.Tip): M = uretilmis, hicbir uretimde tuketilmemis (zincirin tepesi).
//  Yari mamuller (Tip = YM) urun secildikten sonra "YM Kalem" filtresinden secilir (rpt.fn_PartiZinciriYM).
//  Kullanici karari: M / YM ayrimi kalem kodu ya da SAP kalem grubu ile degil bu tiple yapilir.
// Kullanim: node tools/patch-kalem-tip-m.js [rapor]   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
//   rapor: test/uretimtakipraporu_TEST (varsayilan) ya da uretimtakipraporu.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const hedef = path.resolve(root, process.argv[2] || 'test/uretimtakipraporu_TEST');
const p = `${hedef}.SemanticModel/definition/tables/PartiListesi.tmdl`;
if (!fs.existsSync(p)) throw new Error(`Bulunamadi: ${p}`);
if (execSync('tasklist /FI "IMAGENAME eq PBIDesktop.exe"').toString().includes('PBIDesktop.exe')) throw new Error('Power BI Desktop acik. Kapatip tekrar calistirin.');

let t = fs.readFileSync(p, 'utf8');
if (!t.includes(`FROM rpt.UretimParti WHERE Tip = N'M'"`)) {
  const eski = `FROM rpt.UretimParti WHERE Tip <> N'H'"`;
  if (!t.includes(eski)) throw new Error('PartiListesi sorgusu beklenen halde degil');
  t = t.replace(eski, `FROM rpt.UretimParti WHERE Tip = N'M'"`);
  fs.writeFileSync(p, t, 'utf8');
}
console.log(`ok -> ${path.basename(hedef)}`);
