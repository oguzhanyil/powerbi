# Alıştırmalar: Toplam mutabakatı

Ders: [toplam-mutabakati.md](../debugging/toplam-mutabakati.md) · Çözümler: [cozumler/toplam-mutabakati.md](cozumler/toplam-mutabakati.md)

## Alıştırma 1: Kontrol listesi kur (düşünme, kolay)

Senaryo: Bir raporda satırları başlıklara ayıran `SWITCH(TRUE(), …)` kolonuna **yeni bir marka kuralı** ekleyeceksin. Marka şu an genel "kendi markalar" başlığında görünüyor.

**Problem:** Değişiklikten önce ve sonra neye bakacağını yaz:
- en az 3 **değişmez** (aynı kalmalı),
- en az 2 **beklenen fark** (değişmeli, nasıl?).

## Alıştırma 2: Sonucu yorumla (okuma, orta)

Bir düzeltmenin öncesi ve sonrası:

| Kontrol | Önce | Sonra |
|---|---|---|
| Satır sayısı | 1.200 | 1.200 |
| Net satış toplamı | 50.000 | 50.000 |
| Maliyet toplamı | 41.000 | 43.500 |
| Muhasebe maliyet toplamı | 43.500 | 43.500 |
| Boş başlıklı satır | 12 | 0 |

**Problem:** Düzeltme doğru mu? Hangi satır seni **rahatlatır**, hangisi **soru** sorduruyor? Maliyet toplamının değişmesi hata mı?

## Alıştırma 3: Doğrulama sorgusu yaz (kod, orta)

[examples/dax-filtre-baglami.dax](../examples/dax-filtre-baglami.dax) üzerinde çalış.

**Problem:** Tek bir `EVALUATE` ile şu üç durumu yan yana gösteren bir sorgu yaz: `OranDogru` filtresizken, `Pazar = "YURTICI"` iken, `Urun = "A"` iken. Üçü de aynı mı?

<details><summary>İpucu 1</summary>

`UNION(ROW(…), ROW(…), ROW(…))`; her `ROW` içinde `CALCULATE([OranDogru], <filtre>)`.
</details>
