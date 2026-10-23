# Çözümler: Koşul sırası

Önce kendin dene: [../kosul-sirasi.md](../kosul-sirasi.md)

## Alıştırma 1

| Tutar | Sonuç | Neden |
|---|---|---|
| 50 | Küçük | `> 100` yanlış, `> 1000` yanlış, `> 0` doğru |
| 500 | Büyük | `> 100` doğru → dur |
| 5000 | **Büyük** | `> 100` doğru → dur. "Çok büyük"e hiç gelinmez |
| 0 | Sıfır veya eksi | hiçbir koşul doğru değil → `ELSE` |
| `NULL` | Sıfır veya eksi | `NULL > x` SQL'de *bilinmiyor*; `WHEN` yalnız `true`'da çalışır → `ELSE` |

**Ölü dal:** `'Çok büyük'`. `> 1000` olan her değer `> 100`'e de uyar ve o önce yazılmış.

**Düzeltme (özelden genele):**

```sql
CASE
    WHEN Tutar > 1000 THEN 'Çok büyük'
    WHEN Tutar > 100  THEN 'Büyük'
    WHEN Tutar > 0    THEN 'Küçük'
    WHEN Tutar IS NULL THEN 'Bilinmiyor'      -- isteğe bağlı: NULL'ı "sıfır" ile karıştırmamak için
    ELSE 'Sıfır veya eksi'
END
```

**Ek ders:** `NULL`'ın sessizce `ELSE`'e düşmesi de bir mantık hatası olabilir. "Bilinmiyor" ile "sıfır" farklı şeyler.

## Alıştırma 2

```js
const kurallarDogruSira = [
  { ad: 'Ihracat - YILDIZ', kosul: s => s.grup === 'YAG' && s.marka === 'YILDIZ' && s.pazar === 'IHRACAT' },
  { ad: 'Ihracat - DENIZ',  kosul: s => s.grup === 'YAG' && s.marka === 'DENIZ' && s.sahip === 'KENDI' && s.pazar === 'IHRACAT' },
  { ad: 'Ihracat - kendi markalar (genel)', kosul: s => s.grup === 'YAG' && s.sahip === 'KENDI' && s.pazar === 'IHRACAT' },
  { ad: 'Ihracat - fason',  kosul: s => s.grup === 'YAG' && s.sahip === 'FASON' && s.pazar === 'IHRACAT' },
  { ad: 'Yurt ici yag',     kosul: s => s.grup === 'YAG' && s.pazar === 'YURTICI' },
];

const sayim2 = kuralSayimi(kurallarDogruSira, satirlar);
console.table(sayim2);
const olu2 = Object.keys(sayim2).filter(ad => ad !== 'TANIMSIZ' && sayim2[ad] === 0);
console.log('Olu dal adaylari:', olu2.length ? olu2.join(', ') : 'yok');
```

Çıktı (çalıştırılarak doğrulandı):

```
Ihracat - YILDIZ                 1
Ihracat - DENIZ                  1
Ihracat - kendi markalar (genel) 1
Ihracat - fason                  1
Yurt ici yag                     1
TANIMSIZ                         1
Olu dal adaylari: yok
```

**Sık yanlış çözüm:** DENIZ kuralına `s.sahip === 'KENDI'` koşulunu koymamak. O zaman fason DENIZ satırı (U4) da DENIZ başlığına gider ve "Ihracat - fason" kuralı **0** satır yakalar: yeni bir ölü dal yaratmış olursun. Sayım bunu hemen gösterir.

## Alıştırma 3

```dax
GecikmeAraligi =
SWITCH (
    TRUE (),
    Siparis[GecikmeGun] <= 0,  "Zamanında",
    Siparis[GecikmeGun] <= 7,  "1-7 gün",
    Siparis[GecikmeGun] <= 30, "8-30 gün",
    "30+ gün"
)
```

`<= 7` satırına gelindiyse değer zaten `> 0`'dır (yoksa ilk koşulda durulurdu). Bu yüzden alt sınırı tekrar yazmaya gerek yok.

**`<= 30` önce yazılsaydı:** 5 günlük gecikme `<= 30`'a uyar → `8-30 gün` (yanlış). `1-7 gün` dalı ölü olur: 1-7 arasındaki her değer önce `<= 30`'a takılır.

Projedeki gecikme aralığı aynı kuralla SQL view'ında yazılı; sıralama için ayrıca 1-2-3-4 değerli bir sıra kolonu üretiliyor.
