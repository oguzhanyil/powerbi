// Yama (2026-10-21): Parti Zinciri sayfasina Yil secimi.
//  - PartiListesi: Yil ("Güncel yıl" / "2025" / "2024" …, partinin SAP'de olusturuldugu yil), YilSira (gizli, siralama),
//    OlusturmaTarihi. Kalem ve Parti listeleri secilen yila gore daralir (ayni tablo).
//  - "Güncel yıl" sabit bir deger: slicer'da kayitli secim her yil kendiliginden yeni yili gosterir.
//  - pYil dinamik M parametresi (PartiListesi[Yil]'e bagli, coklu secim + Tumunu sec = __TUMU__) ->
//    rpt.fn_PartiZinciriYil(@Kalem, @Partiler, @Yil). Yil yalniz "parti secilmezse en yeni parti"yi etkiler;
//    Matrix'teki zincir suzulmez (atalar hangi yilda olusmus olursa olsun gorunur).
//  - Kalem / Parti secimi Yil listesini daraltmaz (aksi halde yil degistirilemez).
// Kullanim: node tools/patch-yil-secimi.js   (Power BI Desktop KAPALIYKEN). Tekrar calistirmak guvenli.
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const root = path.resolve(__dirname, '..');
const sm = path.join(root, 'uretimtakipraporu.SemanticModel/definition');
const page = path.join(root, 'uretimtakipraporu.Report/definition/pages/5e7cc962024c6e9a60df');
const GUNCEL = 'Güncel yıl';
const lit = v => ({ expr: { Literal: { Value: v } } });
const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, o) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8'); };
const nlOf = t => (t.includes('\r\n') ? '\r\n' : '\n');

// 1) PartiListesi: sorgu + kolonlar
{
  const p = path.join(sm, 'tables/PartiListesi.tmdl');
  let t = fs.readFileSync(p, 'utf8');
  const nl = nlOf(t);
  const tarih = 'COALESCE(OlusturmaTarihi, UretimTarihi)';
  const yeniSorgu = `[Query = "SELECT ItemCode + N' | ' + ISNULL(ItemName, N'') AS Kalem, ItemCode AS KalemKodu, ItemName AS KalemAdi, DistNumber AS Parti, Tip, ` +
    `CAST(${tarih} AS DATE) AS OlusturmaTarihi, ` +
    `CASE WHEN YEAR(${tarih}) = YEAR(GETDATE()) THEN N'${GUNCEL}' ELSE CAST(YEAR(${tarih}) AS NVARCHAR(4)) END AS Yil, ` +
    `-YEAR(${tarih}) AS YilSira FROM rpt.UretimParti WHERE Tip <> N'H'"]`;
  if (!t.includes('AS YilSira')) {
    const re = /\[Query = "SELECT ItemCode \+ N' \| ' [^\]]*?FROM rpt\.UretimParti WHERE Tip <> N'H'"\]/;
    if (!re.test(t)) throw new Error('PartiListesi sorgusu beklenen halde degil');
    t = t.replace(re, yeniSorgu);
  }
  const kolon = (n, satirlar) => [`\tcolumn ${n}`, ...satirlar, `\t\tlineageTag: ${randomUUID()}`, '\t\tsummarizeBy: none', `\t\tsourceColumn: ${n}`, '', '\t\tannotation SummarizationSetBy = User', '', ''].join(nl);
  const ekle = [];
  if (!t.includes('\tcolumn Yil' + nl)) ekle.push(kolon('Yil', ['\t\tdataType: string', '\t\tsortByColumn: YilSira']).replace(
    '\t\tannotation SummarizationSetBy = User',
    ['\t\textendedProperty ParameterMetadata =', '\t\t\t\t{', '\t\t\t\t  "version": 2,', '\t\t\t\t  "kind": 1,', '\t\t\t\t  "supportsMultipleValues": true,', '\t\t\t\t  "selectAllValue": "__TUMU__"', '\t\t\t\t}', '', '\t\tannotation SummarizationSetBy = User'].join(nl)));
  if (!t.includes('\tcolumn YilSira' + nl)) ekle.push(kolon('YilSira', ['\t\tdataType: int64', '\t\tisHidden']));
  if (!t.includes('\tcolumn OlusturmaTarihi' + nl)) ekle.push(kolon('OlusturmaTarihi', ['\t\tdataType: dateTime', '\t\tformatString: dd.MM.yyyy']));
  if (ekle.length) {
    const i = t.indexOf('\tpartition PartiListesi');
    if (i < 0) throw new Error('PartiListesi partition bulunamadi');
    t = t.slice(0, i) + ekle.join('') + t.slice(i);
  }
  fs.writeFileSync(p, t, 'utf8');
}

// 2) pYil parametresi
{
  const p = path.join(sm, 'expressions.tmdl');
  let t = fs.readFileSync(p, 'utf8');
  const nl = nlOf(t);
  if (!t.includes('expression pYil')) {
    t = t.trimEnd() + nl + nl + [
      `expression pYil = "${GUNCEL}" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]`,
      `\tlineageTag: ${randomUUID()}`, '\tparameterValuesColumn: PartiListesi.Yil', '', '\tannotation PBI_ResultType = Text', '', ''].join(nl);
    fs.writeFileSync(p, t, 'utf8');
  }
  const mp = path.join(sm, 'model.tmdl');
  let m = fs.readFileSync(mp, 'utf8');
  m = m.replace(/annotation PBI_QueryOrder = \[(.*)\]/, (s, ic) => {
    const l = JSON.parse(`[${ic}]`);
    if (!l.includes('pYil')) l.splice(l.indexOf('pPartiler') + 1 || l.length, 0, 'pYil');
    return `annotation PBI_QueryOrder = ${JSON.stringify(l)}`;
  });
  fs.writeFileSync(mp, m, 'utf8');
}

// 3) UretimZinciri: yil parametreli fonksiyon
{
  const p = path.join(sm, 'tables/UretimZinciri.tmdl');
  let t = fs.readFileSync(p, 'utf8');
  const nl = nlOf(t);
  if (!t.includes('fn_PartiZinciriYil')) {
    const eski = `Sorgu = "SELECT * FROM rpt.fn_PartiZinciri(N'" & Esc(KalemKodu) & "', N'" & Esc(Partiler) & "')",`;
    if (!t.includes(eski)) throw new Error('UretimZinciri M sorgusu beklenen halde degil');
    const g = '\t\t\t\t    ';
    t = t.replace(eski, [
      `// Yil slicer'i: "${GUNCEL}" -> bu yil, "__TUMU__" (temizlendi) -> tum yillar (NULL), "2025" -> 2025.`,
      `${g}YilMetin = if Value.Is(pYil, type list) then (if List.IsEmpty(pYil) then "__TUMU__" else Text.From(pYil{0})) else pYil,`,
      `${g}YilSql = if YilMetin = "__TUMU__" or YilMetin = "" then "NULL" else if YilMetin = "${GUNCEL}" then Text.From(Date.Year(DateTime.LocalNow())) else Text.From(Number.From(YilMetin)),`,
      `${g}Sorgu = "SELECT * FROM rpt.fn_PartiZinciriYil(N'" & Esc(KalemKodu) & "', N'" & Esc(Partiler) & "', " & YilSql & ")",`,
    ].join(nl));
  }
  fs.writeFileSync(p, t, 'utf8');
}

// 4) Yil slicer'i + yerlesim + etkilesimler
{
  const pk = path.join(page, 'visuals/slicerKalem/visual.json');
  const yeniYer = { slicerKalem: { x: 236, width: 430 }, slicerParti: { x: 682, width: 430 } };
  for (const [n, pos] of Object.entries(yeniYer)) {
    const p = path.join(page, 'visuals', n, 'visual.json');
    const v = readJson(p);
    v.position = { ...v.position, ...pos };
    writeJson(p, v);
  }
  const kalem = readJson(pk);
  const yilProj = { field: { Column: { Expression: { SourceRef: { Entity: 'PartiListesi' } }, Property: 'Yil' } }, queryRef: 'PartiListesi.Yil', nativeQueryRef: 'Yil', displayName: 'Yıl', active: true };
  const yil = {
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json',
    name: 'slicerYil',
    position: { x: 40, y: kalem.position.y, z: 205, height: kalem.position.height, width: 180, tabOrder: 195 },
    visual: {
      visualType: 'slicer',
      query: { queryState: { Values: { projections: [yilProj] } } },
      objects: {
        data: [{ properties: { mode: lit("'Dropdown'") } }],
        selection: [{ properties: { singleSelect: lit('true') } }],
        general: [{ properties: { filter: { filter: {
          Version: 2, From: [{ Name: 'p', Entity: 'PartiListesi', Type: 0 }],
          Where: [{ Condition: { In: { Expressions: [{ Column: { Expression: { SourceRef: { Source: 'p' } }, Property: 'Yil' } }], Values: [[{ Literal: { Value: `'${GUNCEL}'` } }]] } } }],
        } } } }],
      },
      visualContainerObjects: kalem.visual.visualContainerObjects || {},
      drillFilterOtherVisuals: true,
    },
  };
  const py = path.join(page, 'visuals/slicerYil/visual.json');
  if (!fs.existsSync(py)) writeJson(py, yil);

  const pp = path.join(page, 'page.json');
  const pg = readJson(pp);
  const ia = pg.visualInteractions || [];
  for (const src of ['slicerKalem', 'slicerParti']) {
    if (!ia.some(x => x.source === src && x.target === 'slicerYil')) ia.push({ source: src, target: 'slicerYil', type: 'NoFilter' });
  }
  pg.visualInteractions = ia;
  writeJson(pp, pg);
}
console.log('ok');
