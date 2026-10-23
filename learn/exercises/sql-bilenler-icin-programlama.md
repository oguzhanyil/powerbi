# Alıştırmalar: SQL bilenler için programlama

Ders: [sql-bilenler-icin-programlama.md](../programming/sql-bilenler-icin-programlama.md) · Çözümler: [cozumler/sql-bilenler-icin-programlama.md](cozumler/sql-bilenler-icin-programlama.md)

Çalışma dosyası: [examples/sql-den-js.js](../examples/sql-den-js.js) dosyasını `learn/examples/sql-den-js-deneme.js` adıyla kopyala ve kopyada çalış. `-deneme` ile biten dosyalar git'e eklenmez.

## Alıştırma 1: SQL'i JavaScript'e çevir (kod, kolay)

**Problem:** Aşağıdaki sorgunun karşılığını `siparis` dizisi üzerinde yaz ve `console.log` ile yazdır.

```sql
SELECT no, musteri, tutar
FROM siparis
WHERE tutar >= 100 AND gecikme IS NOT NULL
```

**Beklenen çıktı:** `[ { no: 1, musteri: 'M1', tutar: 120 }, { no: 2, musteri: 'M2', tutar: 300 } ]`

<details><summary>İpucu 1</summary>

`IS NOT NULL` → `!== null`. İki koşulu `&&` ile bağla. Önce `.filter`, sonra `.map`.
</details>

## Alıştırma 2: GROUP BY + MAX (kod, orta)

**Problem:** `SELECT musteri, MAX(tutar) AS enBuyuk FROM siparis GROUP BY musteri` karşılığını döngüyle yaz.

**Beklenen çıktı:** `{ M1: 120, M2: 300, M3: 50 }`

<details><summary>İpucu 1</summary>

Örnekteki `GROUP BY` döngüsünü temel al. Grup ilk kez görüldüğünde başlangıç değeri ne olmalı? `0` mı, yoksa o satırın tutarı mı? Eksi tutarlar olsaydı hangisi doğru olurdu?
</details>

<details><summary>Çözüm yaklaşımı</summary>

`if (grup[k] === undefined || s.tutar > grup[k]) grup[k] = s.tutar;`
</details>

## Alıştırma 3: Hatayı bul (okuma, orta)

Bir arkadaşın "zamanında teslim edilen siparişler"i şöyle yazmış:

```js
const zamaninda = siparis.filter(s => s.gecikme <= 0);
```

**Problem:** Sonuçta kaç sipariş var, hangileri? SQL'deki `WHERE gecikme <= 0` ile aynı sonucu veriyor mu? Vermiyorsa neden, nasıl düzeltirsin?

<details><summary>İpucu 1</summary>

`node -e "console.log(null <= 0)"` komutunu çalıştır.
</details>
