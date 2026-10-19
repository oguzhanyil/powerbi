// Tek seferlik yama (2026-10-19): Desktop'in kaydettigi PBIP dosyalarini koruyarak
//  - Kalem / Parti slicer'larina arama kutusu (selfFilterEnabled) ve tek secim (selection.singleSelect)
//  - Parti slicer'i Kalem slicer'ini filtrelemesin (page.json visualInteractions NoFilter)
//  - Kalem slicer'inda "KOD | AD" gosterimi (PartiListesi[Kalem]); M tarafi kodu ayirip fonksiyona gonderir
//  - Slicer'lardaki eski kayitli secimler temizlenir (Kalem degerleri degistigi icin)
// Kullanim: node tools/patch-slicer-arama.js   (Power BI Desktop KAPALIYKEN)
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const page = path.join(root, 'uretimtakipraporu.Report/definition/pages/5e7cc962024c6e9a60df');
const sm = path.join(root, 'uretimtakipraporu.SemanticModel/definition');

const readJson = p => JSON.parse(fs.readFileSync(p, 'utf8'));
const writeJson = (p, o) => fs.writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf8');
const lit = v => ({ expr: { Literal: { Value: v } } });

// 1) slicer'lar
for (const name of ['slicerKalem', 'slicerParti']) {
  const p = path.join(page, 'visuals', name, 'visual.json');
  const v = readJson(p);
  const o = v.visual.objects = v.visual.objects || {};
  o.selection = [{ properties: { singleSelect: lit('true') } }];
  const general = (o.general && o.general[0]) || { properties: {} };
  delete general.properties.filter;              // eski kayitli secim
  general.properties.selfFilterEnabled = lit('true');
  o.general = [general];
  writeJson(p, v);
}

// 2) Parti slicer'i -> Kalem slicer'i: filtre yok
{
  const p = path.join(page, 'page.json');
  const pg = readJson(p);
  const others = (pg.visualInteractions || []).filter(x => !(x.source === 'slicerParti' && x.target === 'slicerKalem'));
  pg.visualInteractions = [...others, { source: 'slicerParti', target: 'slicerKalem', type: 'NoFilter' }];
  writeJson(p, pg);
}

// 3) PartiListesi: Kalem = "KOD | AD", ayrica KalemKodu
{
  const p = path.join(sm, 'tables/PartiListesi.tmdl');
  let t = fs.readFileSync(p, 'utf8');
  const eski = `SELECT ItemCode AS Kalem, ItemName AS KalemAdi, DistNumber AS Parti, Tip FROM rpt.UretimParti WHERE Tip <> N'H'`;
  const yeni = `SELECT ItemCode + N' | ' + ISNULL(ItemName, N'') AS Kalem, ItemCode AS KalemKodu, ItemName AS KalemAdi, DistNumber AS Parti, Tip FROM rpt.UretimParti WHERE Tip <> N'H'`;
  if (t.includes(eski)) t = t.replace(eski, yeni);
  else if (!t.includes(yeni)) throw new Error('PartiListesi sorgusu beklenen halde degil');
  if (!t.includes('column KalemKodu')) {
    const nl = t.includes('\r\n') ? '\r\n' : '\n';
    const blok = ['\tcolumn KalemKodu', '\t\tdataType: string', '\t\tlineageTag: ' + require('crypto').randomUUID(),
      '\t\tsummarizeBy: none', '\t\tsourceColumn: KalemKodu', '', '\t\tannotation SummarizationSetBy = User', '', ''].join(nl);
    t = t.replace('\tcolumn KalemAdi', blok + '\tcolumn KalemAdi');
  }
  fs.writeFileSync(p, t, 'utf8');
}

// 4) UretimZinciri M: pKalem "KOD | AD" gelir, fonksiyona sadece KOD gider
{
  const p = path.join(sm, 'tables/UretimZinciri.tmdl');
  let t = fs.readFileSync(p, 'utf8');
  if (!t.includes('KalemKodu =')) {
    const nl = t.includes('\r\n') ? '\r\n' : '\n';
    const satir = '\t\t\t\t    Esc = (t as text) as text => Text.Replace(t, "\'", "\'\'"),';
    if (!t.includes(satir)) throw new Error('UretimZinciri M sorgusu beklenen halde degil');
    t = t.replace(satir, satir + nl +
      '\t\t\t\t    // Kalem slicer\'i "KOD | AD" gosterir; fonksiyona sadece KOD gider.' + nl +
      '\t\t\t\t    KalemKodu = Text.Trim(if Text.Contains(pKalem, " | ") then Text.BeforeDelimiter(pKalem, " | ") else pKalem),');
    t = t.replace(`Esc(pKalem)`, `Esc(KalemKodu)`);
  }
  fs.writeFileSync(p, t, 'utf8');
}
console.log('ok');
