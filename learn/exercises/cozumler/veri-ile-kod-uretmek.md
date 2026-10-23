# Çözümler: Veriden kod üretmek

Önce kendin dene: [../veri-ile-kod-uretmek.md](../veri-ile-kod-uretmek.md)

## Alıştırma 1

`TABLOLAR` dizisine:

```js
  {
    ad: 'Stok', kaynak: 'rapor.Stok',
    kolon: [['KalemKodu', 'string'], ['Depo', 'string'], ['Miktar', 'double', { fmt: '#,0.###' }]],
    olcu: [['K_KalemSayisi', 'DISTINCTCOUNT(Stok[KalemKodu]) + 0', '#,0']],
  },
```

Çıktı başlığı (çalıştırılarak doğrulandı): `===== Stok.tmdl  (34 satir, 3 kolon, 1 olcu)`.

Ders: yeni tablo için **tek satır kod** yazılmadı; yalnız veri eklendi. Üretici fonksiyonun değeri budur.

## Alıştırma 2

Veride:

```js
  ['Tutar', 'double', { fmt: '#,0.00', ozet: 'sum' }],
```

`tabloTmdl` içinde kolon döngüsünde:

```js
s.push(`\t\tlineageTag: ${randomUUID()}`, `\t\tsummarizeBy: ${o.ozet || 'none'}`, `\t\tsourceColumn: ${ad}`, '');
```

`o.ozet || 'none'`: `ozet` varsa onu, yoksa (`undefined`) `'none'` kullan. Seçeneği olmayan kolonlarda `o = {}` olduğu için `o.ozet` güvenle `undefined` döner.

Doğrulama: çıktıda `summarizeBy: sum` yalnız `Tutar` altında görünür (her iki sipariş tablosunda, çünkü ikisi aynı kolon listesini kullanıyor). Bu da veriden üretmenin bir sonucu: **ortak listeyi değiştirmek iki tabloyu birden değiştirir.**

## Alıştırma 3

Yalnız `lineageTag:` satırları farklıdır: `randomUUID()` her çalıştırmada yeni kimlik üretir.

Bağlantı: Power BI bir nesneyi adıyla değil `lineageTag`'iyle tanır. Üretim betiği rapor oluştuktan sonra yeniden çalışırsa bütün tablolar, kolonlar ve ölçüler **yeni kimlik** alır. Desktop'ta yapılmış ayarlar ve görsellerin alan bağlantıları eski kimliklere bağlı olduğu için kopabilir. Desktop'ta yapılan biçim ayarlarının ezilmesi ise ikinci bir nedendir. Bu yüzden ilk iskeletten sonra **yama** kullanılır: yama var olan nesnenin kimliğine dokunmaz.
