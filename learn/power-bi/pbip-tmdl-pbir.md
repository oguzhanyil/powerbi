# PBIP, TMDL ve PBIR: rapor neden metin dosyası?

| | |
|---|---|
| Kategori | power-bi |
| Seviye | başlangıç |
| Ön koşul | — |
| Kaynak | Depodaki tüm PBIP projeleri |
| Doğrulama | Dosya yapısı ve değer biçimleri depodaki dosyalar taranarak çıkarıldı ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)) |

## 1. Öğrenme hedefi

- Bir PBIP projesinin klasör yapısını ezbere değil **mantığıyla** açıklayabileceksin: hangi dosya modeli, hangisi raporu tutar.
- Bir TMDL dosyasında tablo, kolon, ölçü ve bölümü (partition) okuyabileceksin.
- Bir `visual.json` içinde bir ayarın değerini bulup doğru biçimde değiştirebileceksin.

## 2. Hangi problemi çözer?

`.pbix` tek bir sıkıştırılmış dosyadır; içinde ne değiştiğini göremezsin, iki sürümü karşılaştıramazsın, kodla değiştiremezsin. **PBIP** aynı raporu klasörlere bölünmüş metin dosyaları olarak saklar. Böylece:

- Git her değişikliği satır satır gösterir,
- bir betik dosyayı okuyup değiştirebilir,
- iki kişi aynı raporun farklı yerlerinde çalışabilir.

## 3. Klasör yapısı

```
Rapor.pbip                         ← Desktop'ta açılan dosya: "rapor şu klasörde" der
Rapor.SemanticModel/               ← MODEL: tablolar, kolonlar, ölçüler, ilişkiler, veri kaynağı
├── definition.pbism
├── definition/
│   ├── database.tmdl              ← uyumluluk düzeyi
│   ├── model.tmdl                 ← model ayarları, tablo listesi
│   ├── expressions.tmdl           ← Power Query parametreleri (SqlServer, SqlDatabase…)
│   ├── relationships.tmdl         ← ilişkiler
│   ├── cultures/tr-TR.tmdl        ← dil
│   └── tables/<Tablo>.tmdl        ← HER TABLO AYRI DOSYA
├── .platform                      ← kimlik (logicalId)
└── .pbi/                          ← Desktop önbelleği, VERİ burada (git'e girmez)
Rapor.Report/                      ← RAPOR: sayfalar ve görseller
├── definition.pbir                ← "hangi modele bağlıyım" (../Rapor.SemanticModel)
├── definition/
│   ├── report.json                ← tema, rapor ayarları
│   └── pages/
│       ├── pages.json             ← sayfa sırası, açılış sayfası
│       └── <Sayfa>/
│           ├── page.json          ← sayfa boyutu, görünürlük
│           └── visuals/<Gorsel>/visual.json   ← HER GÖRSEL AYRI DOSYA
└── StaticResources/               ← tema, resimler
```

İki ana fikir:

1. **Model ile rapor ayrı.** Rapor, modele `definition.pbir` içindeki yol ile bağlanır. Aynı model birden fazla rapora kaynak olabilir.
2. **Her şey küçük parçalara bölünmüş.** Bir ölçüyü değiştirmek yalnız o tablonun `.tmdl` dosyasını, bir kartı değiştirmek yalnız o kartın `visual.json`'unu değiştirir. Git farkı da bu yüzden okunaklıdır.

## 4. TMDL okumak

TMDL (Tabular Model Definition Language), modeli **girintiyle** anlatan bir metin biçimi. Girinti **sekme (tab)** karakteridir ve anlamlıdır: bir satırın kime ait olduğunu girintisi belirler.

```
table Satis                                       ← 0 sekme: tablo
	lineageTag: 4c6d0c57-...                        ← 1 sekme: tablonun özelliği

	measure ToplamTutar = SUM(Satis[Tutar])         ← 1 sekme: tablonun ölçüsü
		formatString: #,0                             ← 2 sekme: ölçünün özelliği
		lineageTag: 3bdade1e-...

	column Tutar                                    ← 1 sekme: kolon
		dataType: double
		sourceColumn: Tutar                           ← kaynaktaki (SQL) kolon adı
		summarizeBy: sum

	column 'Rapor Adı' = ```                        ← boşluklu ad tek tırnakta; "= ..." varsa HESAPLANMIŞ kolon
			SWITCH(...)                                 ← çok satırlı ifade ``` ile sarılır
			```

	partition Satis = m                             ← verinin nereden geldiği (m = Power Query)
		mode: import                                  ← import / directQuery
		source =
				let
				    Kaynak = Sql.Database(SqlServer, SqlDatabase, [Query = "SELECT ..."])
				in
				    Kaynak
```

| Öğe | Nasıl tanınır |
|---|---|
| Ölçü | `measure Ad = <DAX>` |
| Normal kolon | `column Ad` + `sourceColumn:` (veri kaynaktan gelir) |
| Hesaplanmış kolon | `column Ad = <DAX>` (model hesaplar) |
| Hesaplanmış tablo | `partition Ad = calculated` + DAX kaynak |
| `lineageTag` | Nesnenin kalıcı kimliği (GUID). Ad değişse de nesne aynı kalır. Yeni nesneye **yeni** GUID verilir. |

## 5. PBIR okumak: `visual.json`

Bir görsel üç bölümden oluşur:

```json
{
  "name": "kartToplam",                                  ← klasör adıyla aynı, sayfada benzersiz
  "position": { "x": 40, "y": 120, "z": 1000, "height": 120, "width": 260 },
  "visual": {
    "visualType": "card",                                ← card, slicer, pivotTable (matris), actionButton…
    "query": { "queryState": { "Values": { "projections": [
      { "field": { "Measure": { "Expression": { "SourceRef": { "Entity": "Satis" } },
                                "Property": "ToplamTutar" } },
        "queryRef": "Satis.ToplamTutar" } ] } } },       ← görselde hangi alan var
    "objects": { … },                                    ← görselin İÇİ: etiket, renk, yazı boyutu
    "visualContainerObjects": { … }                      ← görselin KABUĞU: başlık, arka plan, kenarlık, gölge
  }
}
```

### Değer biçimi: en çok hata yapılan yer

Ayarların değeri doğrudan yazılmaz; şu kabuğun içinde bir **metin** olarak durur:

```json
{ "expr": { "Literal": { "Value": "<değer>" } } }
```

`Value` her zaman JSON metnidir, ama içindeki yazım değerin türünü belirtir. Depodaki dosyalarda görülen biçimler:

| Tür | Yazım | Örnek |
|---|---|---|
| Mantıksal | `true` / `false` | `"Value": "true"` |
| Ondalık sayı | sonuna `D` | `"Value": "12D"` (yazı boyutu 12) |
| Tam sayı | sonuna `L` | `"Value": "10L"` |
| Metin | **tek tırnak** içinde | `"Value": "'Toplam satış'"` |
| Metin içinde tek tırnak | iki tek tırnak | `"Value": "'Matrix''te seçin'"` |
| Renk | metin | `"Value": "'#2563EB'"` |
| Tarih | `datetime'...'` | `"Value": "datetime'2026-09-01T00:00:00'"` |

Bu yüzden projedeki betiklerde hep küçük bir yardımcı fonksiyon görürsün:

```js
const lit = v => ({ expr: { Literal: { Value: v } } });
lit('true')            // mantıksal
lit('12D')             // sayı
lit("'Toplam satış'")  // metin: dıştaki " JavaScript'in, içteki ' Power BI'ın tırnağı
```

## 6. Örnek girdi ve çıktı

[examples/json-yama.js](../examples/json-yama.js) örnek bir `visual.json`'a başlık ve gölge ekler. Çalıştırınca `visualContainerObjects` şu hâle gelir:

```json
"title": [ { "properties": {
  "show": { "expr": { "Literal": { "Value": "true" } } },
  "text": { "expr": { "Literal": { "Value": "'Toplam satis'" } } } } } ]
```

## 7. Sık yapılan hatalar

| Hata | Sonuç |
|---|---|
| Metni tek tırnaksız yazmak: `"Value": "Toplam"` | Desktop değeri okuyamaz; ayar yok sayılır veya açılışta hata verir |
| Sayıyı `D`/`L` olmadan yazmak: `"Value": "12"` | Tür uyuşmazlığı; ayar uygulanmayabilir |
| TMDL'de girintiyi boşlukla yapmak | Satır yanlış nesneye bağlanır veya dosya açılmaz |
| Yeni görsele var olan bir görselin `name`'ini vermek | Aynı sayfada iki görsel aynı ad → çakışma |
| `.pbi/` klasörünü git'e eklemek | Veri ve kişisel ayarlar depoya girer (`.gitignore` bunu engeller) |

## 8. Doğrulama

- Değiştirdiğin dosyayı Desktop'ta aç: söz dizimi hatası açılışta görünür.
- Bilmediğin bir ayarı Desktop'ta bir kez elle yap, kaydet, `git diff` ile yazımını gör.

## 9. Alıştırma

[exercises/pbip-tmdl-pbir.md](../exercises/pbip-tmdl-pbir.md)

## 10. İlgili konular

- [kod-ile-power-bi-is-akisi.md](../architecture/kod-ile-power-bi-is-akisi.md)
- [node-json-oku-degistir-yaz.md](../programming/node-json-oku-degistir-yaz.md)
- [programming/README.md](../programming/README.md): JSON nesne ve liste kavramları
