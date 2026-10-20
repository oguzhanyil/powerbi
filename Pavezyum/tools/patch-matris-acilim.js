// Yama (2026-10-20): Matrix kisa zincirlerde bos gorunuyordu.
// Sebep: satir ara toplamlari kapaliydi (patch-zincir-tasarim) ve Matrix Lvl1..Lvl6 acik kaydedilmisti;
// kademeli gorunumde ust seviyelerin degerleri yalniz ara toplamla gosterilir, en derin acik seviyede
// (Lvl6) olculer bos kalinca Power BI satiri gizliyordu -> 6 seviyeden kisa zincirlerde yalniz basliklar.
//  - Satir ara toplamlari acik (her seviye kendi degerini gosterir), sutun ara toplamlari kapali.
//  - Varsayilan acilim Lvl1 + Lvl2 (ilk acilista dev DirectQuery sorgulari gitmesin).
// Kullanim: node tools/patch-matris-acilim.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const p = path.resolve(__dirname, '..', 'uretimtakipraporu.Report/definition/pages/5e7cc962024c6e9a60df/visuals/matrixZincir/visual.json');
const lit = v => ({ expr: { Literal: { Value: v } } });

const v = JSON.parse(fs.readFileSync(p, 'utf8'));
v.visual.objects = v.visual.objects || {};
v.visual.objects.subTotals = [{ properties: { rowSubtotals: lit('true'), columnSubtotals: lit('false') } }];
for (const e of v.visual.expansionStates || []) {
  if (!(e.roles || []).includes('Rows')) continue;
  (e.levels || []).forEach((l, i) => {
    if (i === 0) delete l.isCollapsed;      // Lvl1 acik -> Lvl2 gorunur
    else l.isCollapsed = true;              // daha derini kullanici acar
  });
  if (e.root) e.root.children = [];         // tek tek acilmis dallari temizle
}
fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n', 'utf8');
console.log('ok');
