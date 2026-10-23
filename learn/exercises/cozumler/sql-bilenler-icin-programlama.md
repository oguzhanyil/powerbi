# Çözümler: SQL bilenler için programlama

Önce kendin dene: [../sql-bilenler-icin-programlama.md](../sql-bilenler-icin-programlama.md)

## Alıştırma 1

```js
const sonuc = siparis
  .filter(s => s.tutar >= 100 && s.gecikme !== null)
  .map(s => ({ no: s.no, musteri: s.musteri, tutar: s.tutar }));
console.log(sonuc);
// [ { no: 1, musteri: 'M1', tutar: 120 }, { no: 2, musteri: 'M2', tutar: 300 } ]
```

`.map(s => ({ … }))`: süslü parantezin etrafındaki **normal parantez** gerekli. Olmazsa JavaScript `{` işaretini fonksiyon gövdesi sanır ve `undefined` döner.

## Alıştırma 2

```js
const enBuyuk = {};
for (const s of siparis) {
  const k = s.musteri;
  if (enBuyuk[k] === undefined || s.tutar > enBuyuk[k]) enBuyuk[k] = s.tutar;
}
console.log(enBuyuk);   // { M1: 120, M2: 300, M3: 50 }
```

**Neden başlangıç `0` değil?** `0` ile başlarsan bütün tutarları eksi olan bir müşterinin `MAX`'ı `0` çıkar; SQL ise en büyük eksi değeri verir. "İlk görülen değer" ile başlamak SQL'in davranışına uyar.

## Alıştırma 3

```js
siparis.filter(s => s.gecikme <= 0)
// [ { no: 1, …, gecikme: 0 }, { no: 4, …, gecikme: null } ]   ← 2 kayıt
```

SQL'de `WHERE gecikme <= 0` **yalnız no: 1**'i getirir: `NULL <= 0` *bilinmiyor*dur, satır elenir. JavaScript'te `null <= 0` → `true` (karşılaştırmada `null`, `0` gibi davranır). Gecikmesi **bilinmeyen** sipariş "zamanında" sayılmış olur: sessiz bir mantık hatası.

Düzeltme:

```js
const zamaninda = siparis.filter(s => s.gecikme !== null && s.gecikme <= 0);
```

Kural: JavaScript'te boş olabilecek bir değeri karşılaştırmadan önce boşluğunu kontrol et.
