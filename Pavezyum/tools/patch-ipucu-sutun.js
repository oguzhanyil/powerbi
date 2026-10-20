// Yama (2026-10-19): Olcu Kontrol ipucu yalnizca Matrix'in OlcuKontrolNo sutununda.
// Power BI rapor sayfasi ipucunu sutuna baglamayi resmi olarak desteklemiyor; topluluk yontemi:
//  - Gorselin genel ipucu: varsayilan ipucu, arka plan %100 saydam + beyaz yazi (beyaz Matrix uzerinde gorunmez)
//  - Yalniz OlcuKontrolNo serisi (selector.metadata): rapor sayfasi ipucu (Olcu Kontrol Ipucu)
// Desktop'ta tutarsa Matrix'in diger hucrelerinde ipucu cikmaz. Tutmazsa geri almak icin:
//   git log -- tools/patch-ipucu-sutun.js  (onceki commit'e donulur) ya da patch-olcu-ipucu.js tekrar calistirilir.
// Kullanim: node tools/patch-ipucu-sutun.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const p = path.resolve(__dirname, '..', 'uretimtakipraporu.Report/definition/pages/5e7cc962024c6e9a60df/visuals/matrixZincir/visual.json');
const lit = v => ({ expr: { Literal: { Value: v } } });
const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });

const v = JSON.parse(fs.readFileSync(p, 'utf8'));
v.visual.visualContainerObjects = v.visual.visualContainerObjects || {};
v.visual.visualContainerObjects.visualTooltip = [
  {
    properties: {
      show: lit('true'), type: lit("'Default'"),
      transparency: lit('100D'), titleFontColor: renk('#FFFFFF'), valueFontColor: renk('#FFFFFF'),
    },
  },
  {
    properties: {
      show: lit('true'), type: lit("'Canvas'"), section: lit("'OlcuKontrolIpucu'"), transparency: lit('0D'),
    },
    selector: { metadata: 'UretimZinciri.OlcuKontrolNo' },
  },
];
fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n', 'utf8');
console.log('ok');
