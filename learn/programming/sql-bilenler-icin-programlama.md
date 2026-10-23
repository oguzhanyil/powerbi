# SQL bilenler için programlama

| | |
|---|---|
| Kategori | programming |
| Seviye | başlangıç (SQL bilgisi varsayılır) |
| Ön koşul | SQL'de `SELECT`, `WHERE`, `CASE`, `JOIN`, `GROUP BY` |
| Kaynak | Depoda aynı işin SQL view'larında, Node.js betiklerinde, PowerShell'de ve DAX'ta yapılması |
| Doğrulama | Örnek çalıştırıldı; JavaScript karşılaştırma davranışları `node` ile denendi ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)) |

## 1. Öğrenme hedefi

SQL'de zaten bildiğin kavramların JavaScript, PowerShell ve DAX'taki karşılığını tanıyacak; **asıl farkı** (bildirimsel / buyurgan) açıklayabileceksin. Böylece programlamayı sıfırdan değil, bildiğinin üzerine kuracaksın.

## 2. Hangi problemi çözer?

Bu depoda aynı fikir dört dilde yazılıyor: veri SQL'de hazırlanıyor, rapor dosyaları Node.js ile değiştiriliyor, dağıtım PowerShell ile yapılıyor, hesap DAX'ta. Her dili ayrı ayrı öğrenmek yerine **ortak kavramları** bir kez öğrenip yalnızca yazımı değiştirmek çok daha hızlı.

## 3. En önemli fark: "ne" ile "nasıl"

| SQL (bildirimsel) | JavaScript / PowerShell (buyurgan) |
|---|---|
| **Ne** istediğini yazarsın: "gecikmiş siparişleri getir" | **Nasıl** yapılacağını adım adım yazarsın: "listeyi dolaş, her satıra bak, gecikmişse yeni listeye ekle" |
| Sırayı veritabanı belirler | Satırlar **yukarıdan aşağı, yazdığın sırayla** çalışır |
| Bütün kümeyle çalışırsın (set) | Genellikle **bir satırla** çalışır, döngüyle tekrarlarsın |
| Veriyi değiştirmek ayrı komut (`UPDATE`) | Değişkenin değeri her an değişebilir |

DAX ikisinin arasında durur: SQL gibi bildirimseldir ama **filtre bağlamı** kavramı yüzünden aynı ölçü her hücrede farklı sonuç verir ([dax-filtre-baglami.md](../power-bi/dax-filtre-baglami.md)).

## 4. Kavram sözlüğü

| Kavram | SQL | JavaScript | PowerShell | DAX |
|---|---|---|---|---|
| Değişken | `DECLARE @x INT = 5` | `const x = 5` (değişmez) / `let x = 5` (değişir) | `$x = 5` | `VAR x = 5 RETURN …` |
| Metin | `N'abc'` | `'abc'` veya `` `abc ${x}` `` | `'abc'` veya `"abc $x"` | `"abc"` |
| Metin birleştirme | `+` | `+` veya `` `${a}-${b}` `` | `+` veya `"$a-$b"` | `&` |
| Eşitlik | `=` | `===` | `-eq` | `=` |
| Eşit değil | `<>` | `!==` | `-ne` | `<>` |
| Ve / veya / değil | `AND` `OR` `NOT` | `&&` `\|\|` `!` | `-and` `-or` `-not` | `&&` `\|\|` `NOT` |
| Boş değer | `NULL` | `null` / `undefined` | `$null` | `BLANK()` |
| Koşul | `CASE WHEN … THEN … END` | `if / else if / else` | `if / elseif / else` | `IF(…)`, `SWITCH(TRUE(), …)` |
| Tablo | tablo | nesne dizisi `[{…}, {…}]` | nesne dizisi | tablo |
| Satır | satır | nesne `{ no: 1, tutar: 5 }` | `[pscustomobject]@{…}` | satır bağlamı |
| `WHERE` | `WHERE tutar > 0` | `.filter(s => s.tutar > 0)` | `Where-Object { $_.tutar -gt 0 }` | `FILTER(T, T[tutar] > 0)` |
| `SELECT` kolon | `SELECT no, tutar` | `.map(s => ({ no: s.no, tutar: s.tutar }))` | `Select-Object no, tutar` | `SELECTCOLUMNS(…)` |
| İlk eşleşen | `TOP 1 … WHERE` | `.find(…)` | `\| Select-Object -First 1` | — |
| `GROUP BY` | `GROUP BY` | döngü + nesne (sözlük) | `Group-Object` | `SUMMARIZE` |
| Fonksiyon | `CREATE FUNCTION` | `function f(a) { … }` veya `const f = a => …` | `function F($a) { … }` | ölçü / `VAR` |
| Hata | `THROW` | `throw new Error('…')` | `throw '…'` | `ERROR("…")` |

## 5. Açıklamalı örnek

[examples/sql-den-js.js](../examples/sql-den-js.js) aynı küçük tablo üzerinde `WHERE + SELECT`, `CASE WHEN`, `GROUP BY` ve `LEFT JOIN`'in JavaScript karşılığını çalıştırır:

```js
// SELECT no, tutar FROM siparis WHERE gecikme > 0
const gecikmis = siparis
  .filter(s => s.gecikme > 0)                 // WHERE
  .map(s => ({ no: s.no, tutar: s.tutar }));  // SELECT
```

- `siparis` bir **dizi** (tablo), içindeki her `{ … }` bir **nesne** (satır).
- `s => s.gecikme > 0` bir **ok fonksiyonu**: "bir satır `s` al, `s.gecikme > 0` sonucunu döndür". `filter` bu fonksiyonu her satır için çağırır, `true` dönenleri tutar.
- `.filter(...).map(...)`: birinin çıktısı diğerinin girdisi. SQL'deki `FROM → WHERE → SELECT` işleme sırasının aynısı.

`GROUP BY`'ın karşılığı ise açık açık bir döngü:

```js
const grup = {};
for (const s of siparis) {
  if (!grup[s.musteri]) grup[s.musteri] = { toplam: 0, adet: 0 };
  grup[s.musteri].toplam += s.tutar;
  grup[s.musteri].adet += 1;
}
```

SQL'de veritabanının senin yerine yaptığı işi burada sen yazıyorsun. Bu "nasıl" kısmını görmek programlamayı öğrenmenin özüdür.

## 6. Örnek girdi ve çıktı

| SQL | JavaScript çıktısı |
|---|---|
| `WHERE gecikme > 0` | `[ { no: 2, tutar: 300 }, { no: 3, tutar: 80 } ]` |
| `GROUP BY musteri` | `{ M1: { toplam: 200, adet: 2 }, M2: {…}, M3: {…} }` |
| `LEFT JOIN musteri` | eşleşmeyen satırda `ad: null` |

## 7. Sık yapılan hatalar: SQL alışkanlığının tuzakları

**`NULL` aynı davranmaz.** SQL'de `NULL <= 0` sonucu *bilinmiyor*dur, satır elenir. JavaScript'te `null` karşılaştırmada **0** gibi davranır:

```js
null <= 0   // true   ← SQL'de bu satır ELENİRDİ
null > 0    // false
null == 0   // false
```

Bu yüzden örnekte önce `s.gecikme === null` kontrolü yapılıyor. Kural: JavaScript'te boş olabilecek bir değeri karşılaştırmadan **önce** boşluğunu kontrol et.

**`=` ile `===`.** JavaScript'te `=` **atama**dır (değer verir), karşılaştırma değil. Karşılaştırma için `===` kullanılır. `==` de vardır ama türleri zorla dönüştürür (`'5' == 5` → `true`); bu depoda hep `===` kullanılır.

**Sıra önemli.** SQL'de `WHERE` koşullarının yazılış sırası sonucu değiştirmez. Programlamada satırlar yazıldığı sırayla çalışır; `if/else` zincirinde ilk doğru dal kazanır ([kosul-sirasi-ilk-eslesen-kazanir.md](kosul-sirasi-ilk-eslesen-kazanir.md)).

**Dizi sırası 0'dan başlar.** `dizi[0]` ilk eleman.

## 8. Doğrulama

`node learn/examples/sql-den-js.js` çalıştır; çıktıyı aklındaki SQL sonucuyla karşılaştır. Bir satırı değiştir (ör. `gecikme > 0` → `gecikme >= 0`), tekrar çalıştır, farkı açıkla.

## 9. Alıştırma

[exercises/sql-bilenler-icin-programlama.md](../exercises/sql-bilenler-icin-programlama.md)

## 10. İlgili konular

- [kosul-sirasi-ilk-eslesen-kazanir.md](kosul-sirasi-ilk-eslesen-kazanir.md)
- [node-json-oku-degistir-yaz.md](node-json-oku-degistir-yaz.md)
- [powershell-temelleri.md](powershell-temelleri.md)
- Mevcut başlangıç dersi: [Kod ile Power BI raporu, bölüm 4](../../Pavezyum/docs/howdo/05-egitim-kodla-rapor.md)
