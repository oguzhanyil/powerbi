# Çözüm: "Gösterilen kayıt" deseni ve detaya git

## Alıştırma 1

**Tahmin:** Kullanıcı Akasya ve Çınar'ın belgelerini (1, 3, 4) bekler. Ama iki değer seçili olduğu için `HASONEVALUE` FALSE döner ve ölçü varsayılana (Begonya) düşer. Görünen belgeler **2 ve 5** olur. Kullanıcı seçmediği bir müşteriyi görür. Bu, Desktop'ta çalıştırılarak doğrulandı.

**Düzeltme:**

```dax
MEASURE Belge[Gosterilen] =
    IF ( HASONEVALUE ( Musteri[Ad] ), VALUES ( Musteri[Ad] ),
        IF ( [Varsayilan] IN VALUES ( Musteri[Ad] ), [Varsayilan], MIN ( Musteri[Ad] ) ) )
```

Sonuç (çalıştırılarak doğrulandı): belge **1 ve 3** (Akasya, seçimdeki alfabetik ilk müşteri).

**Neden böyle:** Sayfa tek kayıt için tasarlandı. Çoklu seçimde de tek kayıt göstermek zorunda. En azından **seçimin içinden** bir kayıt göstermeli. Gerçek raporda bu kural uygulandı; dilimleyici ayrıca tek seçimli yapıldı.

**Başka doğru çözüm:** Dilimleyiciyi tek seçime zorlamak (`strictSingleSelect`). Bu, çoklu seçim durumunu baştan engeller. Ama müşteri türü gibi başka bir dilimleyici varsayılanı yine dışlayabilir, bu yüzden ölçüdeki kontrol yine gerekir.

## Alıştırma 2

```json
"filterConfig": { "filters": [ { "name": "fUrunDetay", "type": "Categorical", "howCreated": "Drillthrough",
    "field": { "Column": { "Expression": { "SourceRef": { "Entity": "Urun" } }, "Property": "Kod" } } } ] },
"pageBinding": { "name": "bagUrunKarti", "type": "Drillthrough", "parameters": [
    { "name": "prmUrunKod", "boundFilter": "fUrunDetay", "asAggregation": false, "qnaSingleSelectRequired": false,
      "fieldExpr": { "Column": { "Expression": { "SourceRef": { "Entity": "Urun" } }, "Property": "Kod" } } } ] }
```

`boundFilter`, parametrenin değeri **hangi sayfa filtresine yazacağını** söyler; değeri filtrenin `name` alanıyla aynı olmalı. Adlar rapor genelinde benzersiz olmalı.

Doğrulama durumu: Bu JSON biçimi, depodaki bir üretim raporunun Desktop'ın kaydettiği sayfasından ve sayfa şemasından alındı. Bu alıştırmanın JSON'u Desktop'ta ayrıca açılmadı.
