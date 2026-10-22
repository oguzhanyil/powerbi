// =====================================================================================
//  EGITIM ORNEGI: Kod ile basit bir Power BI raporu (OrnekStok.pbip)
//  Anlatim: docs/howdo/05-egitim-kodla-rapor.md
//
//  Ne yapar?  Bu dosya bir "tarif"tir. Calistirinca egitim/ klasorune bir Power BI projesi yazar:
//     OrnekStok.pbip                -> Power BI Desktop'ta acilacak dosya
//     OrnekStok.SemanticModel/      -> veri modeli (tablo, kolon, olcu)       - TMDL metin dosyalari
//     OrnekStok.Report/             -> rapor sayfasi ve gorseller             - JSON metin dosyalari
//
//  Nasil calistirilir?  Komut satirinda (Pavezyum klasorundeyken):   node egitim/ornek-rapor.js
//  Kural: Power BI Desktop'ta bu rapor ACIKKEN calistirmayin (Desktop kapanirken kendi halini yazar).
//
//  Satir basindaki "//" isaretleri ACIKLAMADIR; bilgisayar okumaz, sadece insan icindir.
// =====================================================================================


// ---------------------------------------------------------------- 1) HAZIR ARACLAR
// "require" = Node.js'in icindeki hazir bir araci kullanmak icin cagirmak. Kurulum gerekmez.
const fs = require('fs');                  // fs   = dosya yazma / okuma araci ("file system")
const path = require('path');              // path = klasor yollarini dogru birlestirme araci
const crypto = require('crypto');          // crypto.randomUUID() = benzersiz kimlik uretir (model istiyor)

// "const" = bir degere isim vermek. Asagida "klasor" dendiginde hep bu yol kastedilir.
// __dirname = bu dosyanin bulundugu klasor (egitim/).
const klasor = __dirname;
const AD = 'OrnekStok';                    // Projenin adi. Degistirirseniz dosya adlari da degisir.


// ---------------------------------------------------------------- 2) YARDIMCI FONKSIYONLAR
// "fonksiyon" = tekrar tekrar kullanilan kucuk bir is tarifi. Parantez icindekiler, ise verilen bilgilerdir.

// Metin dosyasi yazar. Klasor yoksa once olusturur.
function dosyaYaz(goreliYol, icerik) {
  const tamYol = path.join(klasor, goreliYol);
  fs.mkdirSync(path.dirname(tamYol), { recursive: true });
  fs.writeFileSync(tamYol, icerik, 'utf8');
  console.log('yazildi: ' + goreliYol);    // ekrana bilgi yazar
}

// JSON dosyasi yazar. JSON, Power BI rapor dosyalarinin dilidir: { "ad": deger } bicimi.
// JSON.stringify(nesne, null, 2) = nesneyi 2 bosluk girintili, okunur JSON metnine cevirir.
function jsonYaz(goreliYol, nesne) {
  dosyaYaz(goreliYol, JSON.stringify(nesne, null, 2));
}

// Power BI gorsel ayarlarinda her deger bu kalipla yazilir:  { expr: { Literal: { Value: ... } } }
// Uzun oldugu icin kisaltma yapiyoruz:  deger("true")  ->  { expr: { Literal: { Value: "true" } } }
// Kurallar (Desktop'in kaydettigi dosyalardan ogrenildi):
//   metin   -> tek tirnak icinde:  "'Merhaba'"
//   sayi    -> sonunda D harfi:    "12D"
//   evet/hayir -> "true" / "false"
function deger(v) {
  return { expr: { Literal: { Value: v } } };
}

// Renk de ozel bir kalipla yazilir. renk('#2563EB') -> mavi
function renk(hex) {
  return { solid: { color: deger("'" + hex + "'") } };
}

// Gorselin bir tablo kolonunu kullanmasi icin "kolon referansi".
// kolon('Stok', 'Depo')  ->  Stok tablosunun Depo kolonu
function kolon(tablo, ad) {
  return {
    field: { Column: { Expression: { SourceRef: { Entity: tablo } }, Property: ad } },
    queryRef: tablo + '.' + ad,
  };
}

// Ayni sey olcu (measure) icin.
function olcu(tablo, ad) {
  return {
    field: { Measure: { Expression: { SourceRef: { Entity: tablo } }, Property: ad } },
    queryRef: tablo + '.' + ad,
  };
}

// Her gorselin ortak kabugu: adi, konumu (x, y, genislik, yukseklik) ve icerigi.
// Konum piksel cinsindendir; sayfanin sol ust kosesi x=0, y=0.
function gorsel(ad, x, y, genislik, yukseklik, icerik) {
  return {
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json',
    name: ad,
    position: { x: x, y: y, z: 0, width: genislik, height: yukseklik },
    visual: icerik,
  };
}


// ================================================================ 3) VERI MODELI (SemanticModel)
// Model dosyalari TMDL dilindedir: girintili duz metin. Girinti SEKME (Tab) karakteriyle yapilir;
// asagida "\t" bir sekme, "\n" bir satir sonu demektir.

// 3a) Projenin kimlik dosyalari (her projede ayni, sadece ad degisir)
jsonYaz(AD + '.SemanticModel/definition.pbism', {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/semanticModel/definitionProperties/1.0.0/schema.json',
  version: '4.2',
  settings: {},
});
dosyaYaz(AD + '.SemanticModel/definition/database.tmdl', 'database\n\tcompatibilityLevel: 1606\n');

// 3b) Parametreler: hangi sunucu ve veritabani. Baska sunucuya gecmek icin yalniz burayi degistirin.
dosyaYaz(AD + '.SemanticModel/definition/expressions.tmdl',
  'expression SqlServer = "SAP-SERVER" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]\n' +
  '\tlineageTag: ' + crypto.randomUUID() + '\n\n' +
  'expression SqlDatabase = "PAV-CANLI" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]\n' +
  '\tlineageTag: ' + crypto.randomUUID() + '\n');

// 3c) Tablo: kolon listesi. Her satir: [kolon adi, veri tipi].
//     Veri tipleri: string = metin, double = ondalikli sayi, int64 = tam sayi, dateTime = tarih
const kolonlar = [
  ['KalemKodu', 'string'],
  ['Kalem', 'string'],
  ['KalemGrubu', 'string'],
  ['Depo', 'string'],
  ['Miktar', 'double'],
  ['Birim', 'string'],
];

// Tablonun TMDL metnini parca parca kuruyoruz. "+" metinleri birbirine ekler.
let tablo = 'table Stok\n\tlineageTag: ' + crypto.randomUUID() + '\n\n';

// Olculer (DAX). Kartlarda gosterilecek sayilar.
tablo += '\tmeasure KalemSayisi = DISTINCTCOUNT(Stok[KalemKodu])\n\t\tformatString: #,0\n\t\tlineageTag: ' + crypto.randomUUID() + '\n\n';
tablo += '\tmeasure DepoSayisi = DISTINCTCOUNT(Stok[Depo])\n\t\tformatString: #,0\n\t\tlineageTag: ' + crypto.randomUUID() + '\n\n';

// "for ... of" = listedeki her eleman icin ayni isi yap. Burada her kolon icin 5 satir yaziyoruz.
for (const [ad, tip] of kolonlar) {
  tablo += '\tcolumn ' + ad + '\n';
  tablo += '\t\tdataType: ' + tip + '\n';
  tablo += '\t\tlineageTag: ' + crypto.randomUUID() + '\n';
  tablo += '\t\tsummarizeBy: none\n';
  tablo += '\t\tsourceColumn: ' + ad + '\n\n';
}

// Verinin nereden gelecegi: Power Query (M) sorgusu. SQL Server'daki rpt.Yon_Stok view'ini okur.
// "mode: import" = veri Power BI'a kopyalanir (hizli); yenileme ile guncellenir.
tablo += '\tpartition Stok = m\n';
tablo += '\t\tmode: import\n';
tablo += '\t\tsource =\n';
tablo += '\t\t\t\tlet\n';
tablo += '\t\t\t\t    Kaynak = Sql.Database(SqlServer, SqlDatabase, [Query = "SELECT KalemKodu, Kalem, KalemGrubu, Depo, Miktar, Birim FROM rpt.Yon_Stok"])\n';
tablo += '\t\t\t\tin\n';
tablo += '\t\t\t\t    Kaynak\n';
dosyaYaz(AD + '.SemanticModel/definition/tables/Stok.tmdl', tablo);

// 3d) Model dosyasi: hangi tablolar var, dil ayari.
dosyaYaz(AD + '.SemanticModel/definition/model.tmdl',
  'model Model\n\tculture: tr-TR\n\tdefaultPowerBIDataSourceVersion: powerBI_V3\n\tsourceQueryCulture: tr-TR\n\n' +
  'ref table Stok\n');


// ================================================================ 4) RAPOR (Report)

// 4a) Kimlik dosyalari. definition.pbir raporun HANGI modeli kullanacagini soyler (yan klasordeki model).
jsonYaz(AD + '.Report/definition.pbir', {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definitionProperties/2.0.0/schema.json',
  version: '4.0',
  datasetReference: { byPath: { path: '../' + AD + '.SemanticModel' } },
});
jsonYaz(AD + '.Report/definition/version.json', {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/versionMetadata/1.0.0/schema.json',
  version: '2.0.0',
});

// 4b) report.json ve tema: sifirdan yazmak yerine calisan rapordan (uretimtakipraporu) kopyaliyoruz.
//     Kural: bilmedigin bir dosyayi uydurma, Desktop'in yazdigini al.
const ornekRapor = path.join(klasor, '..', 'uretimtakipraporu.Report');
const raporJson = JSON.parse(fs.readFileSync(path.join(ornekRapor, 'definition/report.json'), 'utf8'));
raporJson.resourcePackages = raporJson.resourcePackages.filter(p => p.type === 'SharedResources'); // ikon resmini alma
jsonYaz(AD + '.Report/definition/report.json', raporJson);
const tema = 'StaticResources/SharedResources/BaseThemes/Fluent2-CY26SU10.json';
dosyaYaz(AD + '.Report/' + tema, fs.readFileSync(path.join(ornekRapor, tema), 'utf8'));

// 4c) Sayfa listesi ve sayfa: 1280 x 720 piksel, acik gri arka plan.
jsonYaz(AD + '.Report/definition/pages/pages.json', {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/pagesMetadata/1.1.0/schema.json',
  pageOrder: ['StokSayfasi'],
  activePageName: 'StokSayfasi',
});
jsonYaz(AD + '.Report/definition/pages/StokSayfasi/page.json', {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/page/2.1.0/schema.json',
  name: 'StokSayfasi',
  displayName: 'Stok',
  displayOption: 'FitToPage',
  width: 1280,
  height: 720,
  objects: { background: [{ properties: { color: renk('#F4F6FA'), transparency: deger('0D') } }] },
});

// 4d) GORSELLER. Her biri bir klasor + visual.json. Yerlesim (piksel):
//
//   x=20                                                     x=1260
//   +--------------------------------------------------------+  y=20
//   | Baslik (yazi kutusu)                                    |
//   +------------+------------+-----------------------------+  y=90
//   | Kart:Kalem | Kart:Depo  | Dilimleyici: Kalem Grubu    |
//   +------------+------------+-----------------------------+  y=240
//   | Tablo: kalem x depo x miktar                            |
//   +--------------------------------------------------------+  y=700
const sayfaKlasoru = AD + '.Report/definition/pages/StokSayfasi/visuals/';

// Baslik: yazi kutusu (textbox)
jsonYaz(sayfaKlasoru + 'baslik/visual.json', gorsel('baslik', 20, 20, 1240, 60, {
  visualType: 'textbox',
  objects: {
    general: [{ properties: { paragraphs: [{ textRuns: [{
      value: 'Stok Durumu — eğitim örneği',
      textStyle: { fontSize: '20pt', color: '#1A2747', fontWeight: 'bold' },
    }] }] } }],
  },
}));

// Kart: tek bir sayi gosterir. Iki kart ayni kalibi kullansin diye fonksiyon yaptik.
function kart(ad, x, olcuAdi, etiket) {
  const o = olcu('Stok', olcuAdi);
  o.displayName = etiket;                  // kartin altindaki yazi
  return gorsel(ad, x, 90, 300, 130, {
    visualType: 'card',
    query: { queryState: { Values: { projections: [o] } } },
    objects: {
      labels: [{ properties: { color: renk('#2563EB'), fontSize: deger('32D') } }],
    },
    visualContainerObjects: {
      background: [{ properties: { show: deger('true'), color: renk('#FFFFFF') } }],
      border: [{ properties: { show: deger('true'), color: renk('#E2E8F0'), radius: deger('12D') } }],
    },
  });
}
jsonYaz(sayfaKlasoru + 'kartKalem/visual.json', kart('kartKalem', 20, 'KalemSayisi', 'Kalem sayısı'));
jsonYaz(sayfaKlasoru + 'kartDepo/visual.json', kart('kartDepo', 340, 'DepoSayisi', 'Depo sayısı'));

// Dilimleyici (slicer): acilir liste, arama kutulu. Secim yapilinca sayfadaki her sey suzulur.
const grupKolonu = kolon('Stok', 'KalemGrubu');
grupKolonu.active = true;
grupKolonu.displayName = 'Kalem Grubu';
jsonYaz(sayfaKlasoru + 'filtreGrup/visual.json', gorsel('filtreGrup', 660, 90, 600, 130, {
  visualType: 'slicer',
  query: { queryState: { Values: { projections: [grupKolonu] } } },
  objects: {
    data: [{ properties: { mode: deger("'Dropdown'") } }],               // acilir liste
    general: [{ properties: { selfFilterEnabled: deger('true') } }],     // arama kutusu
  },
}));

// Tablo: secilen kolonlar satir satir.
jsonYaz(sayfaKlasoru + 'tablo/visual.json', gorsel('tablo', 20, 240, 1240, 460, {
  visualType: 'tableEx',
  query: { queryState: { Values: { projections: [
    kolon('Stok', 'Kalem'),
    kolon('Stok', 'KalemGrubu'),
    kolon('Stok', 'Depo'),
    kolon('Stok', 'Miktar'),
    kolon('Stok', 'Birim'),
  ] } } },
}));


// ================================================================ 5) KIMLIK KARTLARI (.platform)
// Model ve rapor klasorlerinin "kimlik karti": turu, adi ve benzersiz kimligi (logicalId).
function kimlik(tur) {
  jsonYaz(AD + '.' + tur + '/.platform', {
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json',
    metadata: { type: tur, displayName: AD },
    config: { version: '2.0', logicalId: crypto.randomUUID() },
  });
}
kimlik('SemanticModel');
kimlik('Report');


// ================================================================ 6) ACILIS DOSYASI
// Desktop'ta cift tiklanan dosya. Sadece rapor klasorunu gosterir; model rapordan bulunur.
jsonYaz(AD + '.pbip', {
  $schema: 'https://developer.microsoft.com/json-schemas/fabric/pbip/pbipProperties/1.0.0/schema.json',
  version: '1.0',
  artifacts: [{ report: { path: AD + '.Report' } }],
  settings: { enableAutoRecovery: true },
});

console.log('\nTAMAM. Simdi Power BI Desktop ile acin: ' + path.join(klasor, AD + '.pbip'));
