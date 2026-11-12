# ABC (Pareto) sınıfı ve müşteri segmenti

| | |
|---|---|
| Kategori | power-bi |
| Seviye | orta |
| Ön koşul | [dax-filtre-baglami.md](dax-filtre-baglami.md) (ROADMAP 8); bağlantısız tablo + `SELECTEDVALUE` (PROGRESS'te "anlatıldı") |
| Kaynak | bir ERP demo raporunun müşteri analizi sayfası |
| Doğrulama | [examples/abc-pareto.dax](../examples/abc-pareto.dax) Desktop'ta çalıştırıldı; gerçek raporda sınıf/segment toplamları müşteri sayısına ve net satışa eşit çıktı ([reviews/2026-11-11-muhatap-kur-abc.md](../reviews/2026-11-11-muhatap-kur-abc.md)) |

## 1. Öğrenme hedefi

Bu dersin sonunda:
- bir müşterinin ABC sınıfını **"kendisinden büyüklerin payı"** ile hesaplayan ölçüyü yazabileceksin,
- `ALLSELECTED`'ın neden `ALL` yerine kullanıldığını açıklayabileceksin,
- sınırları ayrı bir tabloda tutulan dinamik segmenti (son alımdan geçen gün) kurabileceksin.

## 2. Hangi problemi çözer?

"Satışımızın %80'i kaç müşteriden geliyor?" ve "Hangi müşteriler bizden uzaklaşıyor?" soruları. İkisi de sabit bir sütunla çözülemez:
- ABC sınıfı **seçime göre** değişir: Satış elemanı ya da ülke seçilince sıralama o kümenin içinde yeniden yapılmalı.
- Segment **analiz tarihine göre** değişir: Haziran sonuna göre "aktif" olan müşteri, aralık sonuna göre "risk altında" olabilir.

Hesaplanmış sütun yenilemede bir kez hesaplanır ve filtreyi görmez. Bu yüzden ikisi de **ölçü** olmalı.

## 3. Temel kavramlar

- **Pareto ilkesi:** Sonuçların büyük kısmı az sayıda kaynaktan gelir (çoğu zaman "%80 / %20").
- **ABC sınıfı:** A = satışın ilk %80'ini oluşturan müşteriler, B = sonraki %15, C = kalan %5.
- **Önceki pay:** Bir müşteriden **büyük** olan müşterilerin satışlarının toplam içindeki payı. A sınıfı = önceki payı %80'in altında olanlar.
- **`ALLSELECTED(kolon)`:** Görselin satır filtresini kaldırır, dilimleyici ve sayfa filtrelerini korur. "Bu görselde görünen bütün müşteriler" demektir. `ALL` ise dilimleyiciyi de kaldırırdı.
- **Bağlantısız (ilişkisiz) tablo:** Modelde ilişkisi olmayan küçük tablo. Ölçü, seçili satırın `Min`/`Max` değerini okuyup kendisi uygular. Sınırlar tek yerde durur.

## 4. Adım adım çalışma mantığı

ABC sınıfı, tek bir müşteri satırı için:

1. Bu müşterinin satışı: `Cur`.
2. Görseldeki tüm müşterilerin satışları: `T = ADDCOLUMNS(ALLSELECTED(Müşteri), "@s", [Net])`.
3. Kendisinden büyüklerin toplamı / genel toplam = **önceki pay**.
4. Önceki pay hangi sınıfın `[Min, Max)` aralığına düşüyorsa sınıf odur.

Segment, tek bir segment satırı için:

1. Analiz tarihi `Ref` (dönem filtresinin son günü).
2. Her müşteri için `Ref`'e kadarki son alım tarihi.
3. `Ref - son alım` gün sayısı segmentin `[Min, Max]` aralığındaysa sayılır.

## 5. Açıklamalı örnek

[examples/abc-pareto.dax](../examples/abc-pareto.dax): 5 müşteri, paylar %50 / %30 / %15 / %4 / %1. Kritik ölçü:

```dax
MEASURE Satis[OncekiPay] =
    VAR Cur = [Net]                                                       -- bu satırın müşterisi
    VAR T = ADDCOLUMNS ( ALLSELECTED ( Satis[Musteri] ), "@s", [Net] )   -- görseldeki herkes
    RETURN DIVIDE ( SUMX ( FILTER ( T, [@s] > Cur ), [@s] ) + 0,          -- benden BÜYÜKLER (> , >= değil)
                    SUMX ( T, [@s] ) )
```

- `ADDCOLUMNS(..., "@s", [Net])`: Her müşteri için ölçü yeniden hesaplanır (bağlam geçişi). Sonuç küçük bir bellek tablosudur.
- `FILTER(T, [@s] > Cur)`: İç filtrede `[@s]` iç satırı, `Cur` dışarıda saklanan değeri gösterir. `VAR` olmasaydı ikisini ayırt edemezdik.
- `+ 0`: En büyük müşterinin "önceki payı" boş değil 0 olsun.

## 6. Örnek girdi ve çıktı

| Müşteri | Satış | Önceki pay | Sınıf | Hatalı (`>=`) |
|---|---|---|---|---|
| Akasya | 500 | 0,00 | A | A |
| Begonya | 300 | 0,50 | A | **B** |
| Çınar | 150 | 0,80 | B | **C** |
| Defne | 40 | 0,95 | C | C |
| Elma | 10 | 0,99 | C | C |

Segment (analiz tarihi 30.06.2025): Aktif 3, Yavaşlayan 1, Risk 1.

## 7. Sık yapılan hatalar

| Hatalı | Ne olur | Neden | Düzeltme |
|---|---|---|---|
| `FILTER(T, [@s] >= Cur)` | Sınırdaki müşteri bir alt sınıfa kayar (Begonya B olur) | Müşteri kendini de sayar; satışın tam %80'ini **tamamlayan** müşterinin payı 0,80 olur | `>` ile "benden büyükler" |
| `ALL(Müşteri)` | Satış elemanı seçilince sınıflar değişmez | `ALL` dilimleyiciyi de kaldırır; sıralama tüm müşteriler arasında yapılır | `ALLSELECTED` |
| Sınıfı hesaplanmış sütunda tutmak | Filtre değişince sınıf değişmez | Sütun yenilemede bir kez hesaplanır | Ölçü |
| Segment sınırlarını `SWITCH` içinde sabit yazmak | Grafik ile tablo farklı sınır kullanır | Kural iki yerde | Sınırlar tabloda, ölçüler oradan okur |

**Performans notu:** Her müşteri satırı için tüm müşteriler yeniden dolaşılır (n²). Yüzlerce müşteride sorun değildir; on binlerce müşteride ön hesaplama (sıra numarası) düşünülmeli.

## 8. Doğrulama

Değişmezler ([toplam-mutabakati.md](../debugging/toplam-mutabakati.md)):
- A + B + C müşteri sayısı = satışı olan müşteri sayısı.
- A + B + C satış toplamı = toplam net satış.
- Segmentlerin toplamı = analiz tarihine kadar en az bir alımı olan müşteri sayısı.

## 9. Alıştırma

[exercises/abc-pareto-ve-segment.md](../exercises/abc-pareto-ve-segment.md)

## 10. İlgili konular

- [dax-filtre-baglami.md](dax-filtre-baglami.md): `ALLSELECTED`, `REMOVEFILTERS`
- [kosul-sirasi-ilk-eslesen-kazanir.md](../programming/kosul-sirasi-ilk-eslesen-kazanir.md): aralık sınırlarında `<` / `<=` seçimi
- Gerçek projede: [rota: SAP B1 demo raporu](../projects/sap-b1-demo-raporu.md)
