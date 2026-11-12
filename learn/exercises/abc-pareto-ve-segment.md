# Alıştırma: ABC (Pareto) sınıfı ve müşteri segmenti

Ders: [power-bi/abc-pareto-ve-segment.md](../power-bi/abc-pareto-ve-segment.md)

## Alıştırma 1 — Sınıfları elle hesapla

**Problem:** Beş müşterinin satışları 40, 25, 20, 10, 5 (toplam 100). A = önceki pay < 0,80; B = < 0,95; C = kalan.

1. Her müşterinin "önceki payını" ve sınıfını bul.
2. Aynı hesabı `>=` ile (müşteri kendini de sayarak) yap. Hangi müşterinin sınıfı değişir, neden?

**Beklenen çıktı:** İki sütunlu (doğru / hatalı) bir sınıf tablosu ve bir cümlelik neden.

<details><summary>İpucu 1</summary>
Önceki pay = kendisinden büyük müşterilerin toplamı / 100. En büyük müşterinin önceki payı 0'dır.
</details>

<details><summary>Çözüm yaklaşımı</summary>
Önce satışa göre sırala, sonra her satıra kadar olan birikimli toplamı yaz. "Önceki pay" bir önceki satırın birikimli toplamıdır, `>=` versiyonu ise satırın kendi birikimli toplamıdır.
</details>

Tam çözüm: [cozumler/abc-pareto-ve-segment.md](cozumler/abc-pareto-ve-segment.md#alistirma-1)

## Alıştırma 2 — Analiz tarihini değiştir

**Problem:** [examples/abc-pareto.dax](../examples/abc-pareto.dax) dosyasını `abc-pareto-deneme.dax` adıyla kopyala. `SegmentMusteri` ölçüsündeki analiz tarihini `DATE(2025, 12, 31)` yap.

1. Çalıştırmadan önce segment tablosunun nasıl görüneceğini **tahmin et** (her müşterinin son alım tarihi örnekte yazıyor).
2. Çalıştır, tahmininle karşılaştır.
3. ABC sınıfları değişti mi? Neden?

**Beklenen çıktı:** Segment başına müşteri sayısı ve ABC için bir cümlelik açıklama.

<details><summary>İpucu 1</summary>
Akasya'nın son alımı 02.06.2025, Defne'ninki 05.11.2024. Gün farkını 31.12.2025'e göre hesapla.
</details>

<details><summary>Çözüm yaklaşımı</summary>
Segment analiz tarihine bağlı, ABC ise yalnız satış tutarlarına bağlı. Örnekte ABC ölçüsü tarih kullanmıyor.
</details>

Tam çözüm: [cozumler/abc-pareto-ve-segment.md](cozumler/abc-pareto-ve-segment.md#alistirma-2)
