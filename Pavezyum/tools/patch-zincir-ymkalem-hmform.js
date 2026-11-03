// Yama (2026-11-03): Parti Zinciri - "YM Kalem" filtresi ve Hammaddeler tablosundan olcu kontrol formuna gitme.
//  SQL tarafi (tools/Gen-FnPartiZinciri.ps1):
//   - rpt.fn_PartiZinciriYM: secilen urunun zincirindeki YM kalemleri (dal x YM) - "YM Kalem" listesinin kaynagi.
//   - rpt.fn_PartiZinciriKok: Matrix'in kaynagi; YM secilirse zincir o YM'nin partilerinden BASLAR (ust kalemler yok).
//   - rpt.fn_PartiZinciriYil yeni kolonlar TuketenUretimNo / TuketenOlcuKontrolNo: hammaddeyi tuketen uretim
//     emri ve o emrin olcu kontrol formu (hammadde formlari SAP partisine baglanamiyor).
//  Model:
//   - ZincirYM tablosu (DirectQuery, Kalem/Parti/Yil parametreleri; pYM'yi KULLANMAZ: liste secimle daralmaz).
//   - pYM dinamik M parametresi, ZincirYM[YMKalem]'e bagli (coklu secim + Tumunu sec = __TUMU__).
//     UretimZinciri sorgusu fn_PartiZinciriKok(..., pYM). Iliski YOK: filtre satir gizlemez, zinciri yeniden kurar.
//   - AktifFormNo: istek Hammaddeler tablosundan geliyorsa (TuketenOlcuKontrolNo filtreli) tuketen emrin formu.
//  Rapor:
//   - Filtre seridine "YM Kalem" dilimleyicisi (zincirdeki tum YM'ler, aramali, tek secim).
//   - Hammaddeler: Tuketen Uretim No, Olcu Kontrol No, Secili Parti (Lvl1 = detay sayfasinin drillthrough alani;
//     tabloda olmazsa tablodan "Detaya git" calismaz).
// Kullanim: node tools/patch-zincir-ymkalem-hmform.js [rapor]   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
//   rapor: test/uretimtakipraporu_TEST (varsayilan) ya da uretimtakipraporu.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { execSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const hedef = path.resolve(root, process.argv[2] || 'test/uretimtakipraporu_TEST');
const sm = `${hedef}.SemanticModel/definition`;
const sayfa = `${hedef}.Report/definition/pages/5e7cc962024c6e9a60df`;
const T = 'UretimZinciri';
const K = 'ZincirYM';
if (!fs.existsSync(sm)) throw new Error(`Model bulunamadi: ${sm}`);
if (execSync('tasklist /FI "IMAGENAME eq PBIDesktop.exe"').toString().includes('PBIDesktop.exe')) throw new Error('Power BI Desktop acik. Kapatip tekrar calistirin.');

const lit = v => ({ expr: { Literal: { Value: v } } });
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8'); };
const gorsel = g => path.join(sayfa, 'visuals', g, 'visual.json');
const duzenle = (g, f) => { const p = gorsel(g); const v = readJson(p); f(v); writeJson(p, v); };
const kol = (tablo, p, adi) => ({ field: { Column: { Expression: { SourceRef: { Entity: tablo } }, Property: p } }, queryRef: `${tablo}.${p}`, nativeQueryRef: p, ...(adi ? { displayName: adi } : {}) });

const tp = path.join(sm, 'tables', `${T}.tmdl`);
let t = fs.readFileSync(tp, 'utf8');
const nl = t.includes('\r\n') ? '\r\n' : '\n';
const kolonTmdl = (n, tip, gizli) => [`\tcolumn ${n}`, `\t\tdataType: ${tip}`, ...(gizli ? ['\t\tisHidden'] : []), `\t\tlineageTag: ${randomUUID()}`,
  '\t\tsummarizeBy: none', `\t\tsourceColumn: ${n}`, '', '\t\tannotation SummarizationSetBy = User', '', ''].join(nl);

// ---------- 1) UretimZinciri: Tuketen kolonlari + AktifFormNo
{
  const ek = ['TuketenUretimNo', 'TuketenOlcuKontrolNo'].filter(n => !new RegExp(`\\tcolumn ${n}\\r?\\n`).test(t)).map(n => kolonTmdl(n, 'string'));
  if (ek.length) {
    const i = t.indexOf(`\tpartition ${T}`);
    if (i < 0) throw new Error(`${T} partition bulunamadi`);
    t = t.slice(0, i) + ek.join('') + t.slice(i);
  }
  if (!t.includes(`ISFILTERED(${T}[TuketenOlcuKontrolNo])`)) {
    const bas = t.indexOf('\tmeasure AktifFormNo =');
    const sw = t.indexOf('VAR t = SWITCH(s,', bas);
    const son = sw < 0 ? -1 : t.indexOf('BLANK())', sw);
    if (bas < 0 || sw < 0 || son < 0) throw new Error('AktifFormNo beklenen bicimde degil');
    t = t.slice(0, son) + 'BLANK()))' + t.slice(son + 'BLANK())'.length);
    t = t.slice(0, sw) + `VAR t = IF(ISFILTERED(${T}[TuketenOlcuKontrolNo]), MAX(${T}[TuketenOlcuKontrolNo]), SWITCH(s,` + t.slice(sw + 'VAR t = SWITCH(s,'.length);
  }
  fs.writeFileSync(tp, t, 'utf8');
}

// ---------- 2) ZincirYM tablosu: UretimZinciri'nin M sorgusu, fonksiyon adi farkli
{
  const p = path.join(sm, 'tables', `${K}.tmdl`);
  if (!fs.existsSync(p)) {
    const bas = t.indexOf(`\tpartition ${T} = m`);
    const son = t.indexOf(`\tannotation PBI_ResultType`, bas);
    if (bas < 0 || son < 0) throw new Error(`${T} partition metni bulunamadi`);
    let part = t.slice(bas, son).replace(`partition ${T} = m`, `partition ${K} = m`);
    if (!part.includes('rpt.fn_PartiZinciriYil(')) throw new Error('M sorgusunda fn_PartiZinciriYil yok');
    part = part.replace('rpt.fn_PartiZinciriYil(', 'rpt.fn_PartiZinciriYM(');
    // YMKalem: pYM parametresinin degerleri bu kolondan (Kalem/Parti/Yil'deki baglamanin aynisi).
    const ymKolon = kolonTmdl('YMKalem', 'string').replace('\t\tannotation SummarizationSetBy = User',
      ['\t\textendedProperty ParameterMetadata =', '\t\t\t\t{', '\t\t\t\t  "version": 2,', '\t\t\t\t  "kind": 1,', '\t\t\t\t  "supportsMultipleValues": true,',
        '\t\t\t\t  "selectAllValue": "__TUMU__"', '\t\t\t\t}', '', '\t\tannotation SummarizationSetBy = User'].join(nl));
    fs.writeFileSync(p, [`table ${K}`, `\tlineageTag: ${randomUUID()}`, '', kolonTmdl('SatirID', 'int64', true) + ymKolon + part + `\tannotation PBI_ResultType = Table`, ''].join(nl), 'utf8');
  }
  // UretimZinciri: fn_PartiZinciriKok + pYM (ZincirYM olusturulduktan SONRA: onun sorgusu Yil fonksiyonunda kalir).
  if (!t.includes('rpt.fn_PartiZinciriKok(')) {
    const eski = `Sorgu = "SELECT * FROM rpt.fn_PartiZinciriYil(N'" & Esc(KalemKodu) & "', N'" & Esc(Partiler) & "', " & YilSql & ")",`;
    if (!t.includes(eski)) throw new Error('UretimZinciri M sorgusu beklenen halde degil');
    const g = '\t\t\t\t    ';
    t = t.replace(eski, [
      '// YM Kalem secimi: "__TUMU__" (temizlendi) ya da secilen "KOD | AD"; YM secilirse zincir o YM\'den baslar.',
      `${g}YMMetin = if Value.Is(pYM, type list) then (if List.IsEmpty(pYM) then "__TUMU__" else Text.From(pYM{0})) else pYM,`,
      `${g}Sorgu = "SELECT * FROM rpt.fn_PartiZinciriKok(N'" & Esc(KalemKodu) & "', N'" & Esc(Partiler) & "', " & YilSql & ", N'" & Esc(YMMetin) & "')",`,
    ].join(nl));
    fs.writeFileSync(tp, t, 'utf8');
  }
  const ep = path.join(sm, 'expressions.tmdl');
  let e = fs.readFileSync(ep, 'utf8');
  if (!e.includes('expression pYM')) {
    e = e.trimEnd() + nl + nl + ['expression pYM = "__TUMU__" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]',
      `\tlineageTag: ${randomUUID()}`, `\tparameterValuesColumn: ${K}.YMKalem`, '', '\tannotation PBI_ResultType = Text', '', ''].join(nl);
    fs.writeFileSync(ep, e, 'utf8');
  }
  const mp = path.join(sm, 'model.tmdl');
  let m = fs.readFileSync(mp, 'utf8');
  if (!m.includes(`ref table ${K}`)) m = m.replace(`ref table ${T}`, `ref table ${T}${nl}ref table ${K}`);
  m = m.replace(/annotation PBI_QueryOrder = \[(.*)\]/, (s, ic) => {
    const l = JSON.parse(`[${ic}]`);
    if (!l.includes('pYM')) l.splice(l.indexOf('pYil') + 1 || l.length, 0, 'pYM');
    if (!l.includes(K)) l.splice(l.indexOf(T) + 1, 0, K);
    return `annotation PBI_QueryOrder = ${JSON.stringify(l)}`;
  });
  fs.writeFileSync(mp, m, 'utf8');
}

// ---------- 3) Filtre seridi + YM Kalem dilimleyicisi
const yer = { slicerYil: [40, 170], slicerKalem: [226, 330], slicerParti: [572, 220] };
for (const [g, [x, w]] of Object.entries(yer)) duzenle(g, v => { v.position = { ...v.position, x, width: w }; });
duzenle('btnTemizle', v => { v.position = { ...v.position, x: 1154, width: 200 }; });
if (!fs.existsSync(gorsel('slicerYMKalem'))) {
  const v = readJson(gorsel('slicerParti'));
  v.name = 'slicerYMKalem';
  v.position = { ...v.position, x: 808, width: 330, z: v.position.z + 5, tabOrder: v.position.tabOrder + 5 };
  v.visual.query = { queryState: { Values: { projections: [{ ...kol(K, 'YMKalem', 'YM Kalem'), active: true }] } } };
  // Parti dilimleyicisinden kalan kayitli secim / tek secim zorunlulugu alinmaz; tek secim (kok tek YM).
  v.visual.objects = {
    selection: [{ properties: { singleSelect: lit('true') } }],
    data: [{ properties: { mode: lit("'Dropdown'") } }],
    general: [{ properties: { selfFilterEnabled: lit('true') } }],
  };
  delete v.filterConfig;
  writeJson(gorsel('slicerYMKalem'), v);
}

// ---------- 4) Hammaddeler tablosu
duzenle('tblHammaddeler', v => {
  const l = v.visual.query.queryState.Values.projections;
  const ekle = (yeni, once) => {
    if (l.some(x => x.queryRef === yeni.queryRef)) return;
    const i = once ? l.findIndex(x => x.queryRef === once) : -1;
    l.splice(i < 0 ? l.length : i, 0, yeni);
  };
  ekle(kol(T, 'TuketenUretimNo', 'Tüketen Üretim No'), `${T}.Z_Dal`);
  ekle(kol(T, 'TuketenOlcuKontrolNo', 'Ölçü Kontrol No'), `${T}.Z_Dal`);
  ekle(kol(T, 'Lvl1', 'Seçili Parti'));
  v.visual.visualContainerObjects.title[0].properties.text = lit("'Hammaddeler — satır seçip Detaya git: tüketen üretim emrinin ölçü kontrol formu'");
});

// ---------- 5) Detaya git dugmesi ipuclari
duzenle('btnFormuAc', v => {
  const p = v.visual.visualContainerObjects.visualLink[0].properties;
  p.disabledTooltip = lit("'Önce Matrix''te ya da Hammaddeler tablosunda bir satır seçin'");
  p.enabledTooltip = lit("'Seçili satırın ölçü kontrol formunu aç (Hammaddeler: tüketen üretim emrinin formu)'");
});
console.log(`ok -> ${path.basename(hedef)}`);
