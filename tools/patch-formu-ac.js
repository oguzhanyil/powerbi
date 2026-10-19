// Yama (2026-10-19): Parti Zinciri sayfasina "Formu Ac" dugmesi.
// Matrix'te bir satir secilince aktiflesir; basinca o satirin Olcu Kontrol Formu detay sayfasi
// (OlcuKontrolDetay) Detaya git ile acilir. Secim yokken pasif kalir ve ipucu gosterir.
// Detay sayfasinda Detaya git alani (UretimZinciri[Lvl1], Tum filtreleri koru) tanimli olmalidir.
// Kullanim: node tools/patch-formu-ac.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const p = path.join(root, 'uretimtakipraporu.Report/definition/pages/5e7cc962024c6e9a60df/visuals/btnFormuAc/visual.json');
const lit = v => ({ expr: { Literal: { Value: v } } });
const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });
const durum = (id, props) => ({ properties: props, selector: { id } });

const dugme = {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json',
  name: 'btnFormuAc',
  position: { x: 1320, y: 50, z: 2050, height: 60, width: 300, tabOrder: 2050 },
  visual: {
    visualType: 'actionButton',
    objects: {
      icon: [durum('default', { shapeType: lit("'blank'") })],
      text: [
        durum('default', { show: lit('true'), text: lit("'Ölçü Kontrol Formunu Aç  ▶'"), fontSize: lit('12D'), fontColor: renk('#FFFFFF') }),
        durum('disabled', { show: lit('true'), text: lit("'Ölçü Kontrol Formunu Aç  ▶'"), fontSize: lit('12D'), fontColor: renk('#94A3B8') }),
      ],
      fill: [
        durum('default', { show: lit('true'), fillColor: renk('#2563EB'), transparency: lit('0D') }),
        durum('hover', { show: lit('true'), fillColor: renk('#1D4ED8'), transparency: lit('0D') }),
        durum('disabled', { show: lit('true'), fillColor: renk('#E2E8F0'), transparency: lit('0D') }),
      ],
      outline: [durum('default', { show: lit('false') })],
    },
    visualContainerObjects: {
      visualLink: [{
        properties: {
          show: lit('true'),
          type: lit("'Drillthrough'"),
          drillthroughSection: lit("'OlcuKontrolDetay'"),
          disabledTooltip: lit("'Önce Matrix''te bir satır seçin'"),
          enabledTooltip: lit("'Seçili satırdaki partinin ölçü kontrol formunu aç'"),
        },
      }],
    },
    drillFilterOtherVisuals: true,
  },
  howCreated: 'InsertVisualButton',
};
fs.mkdirSync(path.dirname(p), { recursive: true });
fs.writeFileSync(p, JSON.stringify(dugme, null, 2) + '\n', 'utf8');
console.log('ok');
