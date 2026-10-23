# Çözümler: PBIP, TMDL, PBIR

Önce kendin dene: [../pbip-tmdl-pbir.md](../pbip-tmdl-pbir.md)

## Alıştırma 1

| Ayar | `"Value"` |
|---|---|
| a | `"true"` |
| b | `"14D"` |
| c | `"'Müşteri''nin payı'"` (metnin içindeki `'` iki kez yazılır) |
| d | `"10L"` |
| e | `"'#FFFFFF'"` (renk de metindir) |

JavaScript'te: `lit("'Müşteri''nin payı'")`. Projede bunun için küçük bir yardımcı var: `const metin = s => lit(`'${s.replace(/'/g, "''")}'`);` Metni alır, içindeki her `'` işaretini `''` yapar, dışını tırnaklar.

## Alıştırma 2

(a) 1 ölçü (`AcikTutar`), 1 normal kolon (`Tutar`: `sourceColumn` var), 1 hesaplanmış kolon (`GecikmeAraligi`: adın yanında `= <DAX>` var).

(b) Son satır `    dataType: string` **boşlukla** girintilenmiş. TMDL girintisi **sekme**dir; özellik satırı iki sekme (`\t\t`) olmalı. Sonuç: dosya Desktop'ta açılmaz ya da satır yanlış nesneye bağlanır. Editörde görünmez olduğu için en sinsi hatalardandır. Kod üreten betikler bu yüzden girintiyi `\t` ile açıkça yazar.

## Alıştırma 3

`grep -rl '"visualType": "slicer"' Kadoglu/KADOOGLU.Report` üç dosya bulur. Tarih slicer'ı `…/visuals/c5652d4cddc8708baaa0/visual.json`.

(a) `DateTable` tablosunun `Date` kolonu.

(b) `visual.query.queryState.Values.projections[0].field`:

```json
"field": { "Column": { "Expression": { "SourceRef": { "Entity": "DateTable" } }, "Property": "Date" } }
```

`Entity` = tablo, `Property` = kolon. Ölçü olsaydı `"Column"` yerine `"Measure"` yazardı.

(c) Görseller Desktop'ta fareyle eklendiğinde Desktop rastgele benzersiz bir ad verir. Kodla üretilen raporlarda ise anlamlı adlar kullanılıyor (`btnTemizle`, `crdS_AcikTutar`…). Bu da kodla çalışmanın bir yan faydası: `git diff`'te hangi görselin değiştiği adından okunur.
