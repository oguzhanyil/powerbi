// Tek seferlik yama (2026-10-19): Desktop'in kaydettigi PBIP dosyalarini koruyarak
//  - UretimZinciri: OlcuKontrolNoLvl1..20 (gizli) kolonlari + OlcuKontrolNo olcusu (ISINSCOPE deseni)
//  - Matrix: "OlcuKontrolNo" degeri UretimNo'nun hemen arkasina
//  - PartiListesi[Parti] "Tumunu sec" degeri: _TUMU_ -> __TUMU__ (rpt.fn_PartiZinciri bunu bekliyor)
// Kullanim: node tools/patch-olcu-kontrol.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const root = path.resolve(__dirname, '..');
const sm = path.join(root, 'uretimtakipraporu.SemanticModel/definition');
const T = 'UretimZinciri';
const MAX = 20;

// 1) model: kolonlar + olcu
{
  const p = path.join(sm, `tables/${T}.tmdl`);
  let t = fs.readFileSync(p, 'utf8');
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  if (!t.includes('measure OlcuKontrolNo')) {
    const olcu = [
      '\tmeasure OlcuKontrolNo =',
      '\t\t\tSWITCH(TRUE(),',
      ...Array.from({ length: MAX }, (_, i) => MAX - i).map(k => `\t\t\t\tISINSCOPE(${T}[Lvl${k}]), MAX(${T}[OlcuKontrolNoLvl${k}]),`),
      '\t\t\t\tBLANK())',
      `\t\tlineageTag: ${randomUUID()}`, '', '',
    ].join(nl);
    if (!t.includes('\tmeasure Tip =')) throw new Error('UretimZinciri: "measure Tip" bulunamadi');
    t = t.replace('\tmeasure Tip =', olcu + '\tmeasure Tip =');
  }
  if (!t.includes('column OlcuKontrolNoLvl1' + nl)) {
    const kolonlar = Array.from({ length: MAX }, (_, i) => i + 1).map(k => [
      `\tcolumn OlcuKontrolNoLvl${k}`, '\t\tdataType: string', '\t\tisHidden', `\t\tlineageTag: ${randomUUID()}`,
      '\t\tsummarizeBy: none', `\t\tsourceColumn: OlcuKontrolNoLvl${k}`, '', '\t\tannotation SummarizationSetBy = User', '', ''].join(nl)).join('');
    const hedef = '\tcolumn TipLvl1' + nl;
    if (!t.includes(hedef)) throw new Error('UretimZinciri: "column TipLvl1" bulunamadi');
    t = t.replace(hedef, kolonlar + hedef);
  }
  fs.writeFileSync(p, t, 'utf8');
}

// 2) Parti "Tumunu sec" degeri
{
  const p = path.join(sm, 'tables/PartiListesi.tmdl');
  const t = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, t.replace('"selectAllValue": "_TUMU_"', '"selectAllValue": "__TUMU__"'), 'utf8');
}

// 3) Matrix: UretimNo'dan sonra OlcuKontrolNo
{
  const p = path.join(root, 'uretimtakipraporu.Report/definition/pages/5e7cc962024c6e9a60df/visuals/matrixZincir/visual.json');
  const v = JSON.parse(fs.readFileSync(p, 'utf8'));
  const proj = v.visual.query.queryState.Values.projections;
  if (!proj.some(x => x.queryRef === `${T}.OlcuKontrolNo`)) {
    const i = proj.findIndex(x => x.queryRef === `${T}.UretimNo`);
    proj.splice(i < 0 ? proj.length : i + 1, 0, {
      field: { Measure: { Expression: { SourceRef: { Entity: T } }, Property: 'OlcuKontrolNo' } },
      queryRef: `${T}.OlcuKontrolNo`, nativeQueryRef: 'OlcuKontrolNo',
    });
  }
  fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n', 'utf8');
}
console.log('ok');
