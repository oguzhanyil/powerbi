// Tek seferlik yama (2026-10-19): Parti Zinciri sayfasina "Secimleri temizle" dugmesi ekler.
// Dugme Power BI'in yerlesik "Tum slicer'lari temizle" (ClearAllSlicers) eylemini kullanir;
// Kalem degisince eski Parti seciminin kalmasi sorununu kullanici tek tikla cozer.
// Kullanim: node tools/patch-temizle-dugmesi.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'uretimtakipraporu.Report/definition/pages/5e7cc962024c6e9a60df/visuals/btnTemizle');
const lit = v => ({ expr: { Literal: { Value: v } } });
const varsayilan = props => [{ properties: props, selector: { id: 'default' } }];

const dugme = {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json',
  name: 'btnTemizle',
  position: { x: 1060, y: 50, z: 2000, height: 60, width: 240, tabOrder: 2000 },
  visual: {
    visualType: 'actionButton',
    objects: {
      icon: varsayilan({ shapeType: lit("'blank'") }),
      text: varsayilan({
        show: lit('true'),
        text: lit("'Seçimleri temizle'"),
        fontSize: lit('12D'),
        horizontalAlignment: lit("'center'"),
      }),
      fill: varsayilan({ show: lit('true') }),
      outline: varsayilan({ show: lit('true') }),
    },
    visualContainerObjects: {
      visualLink: [{ properties: { show: lit('true'), type: lit("'ClearAllSlicers'") } }],
    },
    drillFilterOtherVisuals: true,
  },
  howCreated: 'InsertVisualButton',
};

fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'visual.json'), JSON.stringify(dugme, null, 2) + '\n', 'utf8');
console.log('ok');
