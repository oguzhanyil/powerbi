// Yama (2026-10-21): Matrix'in gorsel basligi (ust cubuk) acik.
// patch-zincir-tasarim basligi kapatmisti; Desktop'ta duzenleme modunda drill dugmeleri yine gorunuyordu
// ama uygulamada (okuma modunda) "bir sonraki seviyeye genislet" (cift ok) gibi dugmeler kayboluyordu.
// Kullanim: node tools/patch-matris-baslik.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const p = path.resolve(__dirname, '..', 'uretimtakipraporu.Report/definition/pages/5e7cc962024c6e9a60df/visuals/matrixZincir/visual.json');
const lit = v => ({ expr: { Literal: { Value: v } } });
const v = JSON.parse(fs.readFileSync(p, 'utf8'));
v.visual.visualContainerObjects = v.visual.visualContainerObjects || {};
v.visual.visualContainerObjects.visualHeader = [{ properties: { show: lit('true') } }];
fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n', 'utf8');
console.log('ok');
