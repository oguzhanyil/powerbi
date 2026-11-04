// TEST'ten CANLI'ya aktarimdan SONRA calistirilir: canli raporun "durumunu" git'teki son halinden geri yukler.
//  Durum = kullanicinin Desktop'ta test ederken kaydettigi ama canliya tasinmamasi gereken seyler:
//   - dilimleyicilerin kayitli secimi (general.filter): test veritabanindaki kalem adlari canlida yok,
//     YM secimi kayitli kalirsa rapor bir YM'den baslayarak acilir;
//   - Matrix'in acik satirlari (visual.expansionStates);
//   - acilis sayfasi (pages.json activePageName).
//  Gorselin tasarimi / alanlari TEST'ten gelir; yalniz bu alanlar canlinin onceki halinden alinir.
//  Git'te olmayan (yeni) gorselde secim temizlenir.
// Kullanim: node tools/canli-durum-koru.js <rapor>   ornek: node tools/canli-durum-koru.js uretimtakipraporu
//   Once canli rapor git'te temiz olmali (Test-Kopya.ps1 bunu zaten kontrol eder), sonra aktarma, sonra bu betik.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const rapor = process.argv[2];
if (!rapor) throw new Error('Kullanim: node tools/canli-durum-koru.js <rapor>');
const pages = path.join(root, `${rapor}.Report/definition/pages`);
const gitYolu = p => path.relative(path.resolve(root, '..'), p).split(path.sep).join('/');
const gitOku = p => { try { return JSON.parse(execSync(`git show HEAD:"${gitYolu(p)}"`, { cwd: root, stdio: ['pipe', 'pipe', 'ignore'] }).toString()); } catch { return null; } };
const oku = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const yaz = (p, o) => fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8');
const secim = o => ((o.visual.objects || {}).general || []).map(g => g.properties || {}).find(p => p.filter);

for (const s of fs.readdirSync(pages)) {
  const vd = path.join(pages, s, 'visuals');
  if (!fs.existsSync(vd)) continue;
  for (const g of fs.readdirSync(vd)) {
    const p = path.join(vd, g, 'visual.json');
    if (!fs.existsSync(p)) continue;
    const v = oku(p);
    const tur = v.visual && v.visual.visualType;
    if (tur !== 'slicer' && tur !== 'pivotTable') continue;
    const eski = gitOku(p);
    let degisti = false;
    if (tur === 'slicer') {
      const yeniS = secim(v), eskiS = eski && secim(eski);
      if (JSON.stringify(yeniS && yeniS.filter) !== JSON.stringify(eskiS && eskiS.filter)) {
        if (yeniS) delete yeniS.filter;
        if (eskiS) {
          v.visual.objects.general = v.visual.objects.general || [{ properties: {} }];
          v.visual.objects.general[0].properties.filter = eskiS.filter;
        }
        degisti = true;
      }
    } else {
      const e = eski && eski.visual.expansionStates;
      if (JSON.stringify(v.visual.expansionStates) !== JSON.stringify(e)) {
        if (e) v.visual.expansionStates = e; else delete v.visual.expansionStates;
        degisti = true;
      }
    }
    if (degisti) { yaz(p, v); console.log(`geri alindi: ${s}/${g} (${tur === 'slicer' ? 'kayitli secim' : 'acik satirlar'})`); }
  }
}
const pp = path.join(pages, 'pages.json');
const pg = oku(pp), eskiPg = gitOku(pp);
if (eskiPg && pg.activePageName !== eskiPg.activePageName) { pg.activePageName = eskiPg.activePageName; yaz(pp, pg); console.log(`acilis sayfasi: ${pg.activePageName}`); }
console.log('ok');
