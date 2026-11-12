# Alıştırma: Kur çevrimi

Ders: [power-bi/kur-cevrimi.md](../power-bi/kur-cevrimi.md)

## Alıştırma 1 — TL sıfır, dolar sıfır değil

**Problem:** Kurlar: cuma 30,00, pazartesi 32,00 (hafta sonu kur yok). Pazar günü 6.000 TL fatura kesildi, pazartesi 6.000 TL tahsil edildi.

1. TL bakiye ne olur?
2. İşlem günü kuruyla USD bakiye ne olur?
3. Pazartesi kuruyla (rapor tarihi kuru) USD bakiye ne olur?
4. Hangisi "hata" gibi görünür ve aslında neyi anlatır?

**Beklenen çıktı:** Üç sayı ve iki cümlelik açıklama.

<details><summary>İpucu 1</summary>
Pazar günü hangi kur kullanılır? Kur tablosunda boş gün bir önceki günün kuruyla doldurulur.
</details>

Tam çözüm: [cozumler/kur-cevrimi.md](cozumler/kur-cevrimi.md#alistirma-1)

## Alıştırma 2 — Ters kotasyon

**Problem:** [examples/kur-cevrimi.js](../examples/kur-cevrimi.js) dosyasını `kur-cevrimi-deneme.js` adıyla kopyala. Kaynak kurları ters kotasyonla ver (`1 TL = x USD`, ör. `1 / 35.20`) ve bir `directRate = 'N'` ayarı ekle. Kodu, ayar `N` iken kurları "1 USD = x TL" biçimine çevirecek şekilde değiştir. Sonuçlar örnekteki gibi kalmalı (tarihsel 0,00, değerleme 319,81).

**Beklenen çıktı:** Değiştirilmiş kod ve aynı sonuçlar. Ayrıca çevirmeyi unutursan fatura kaç USD görünür?

<details><summary>İpucu 1</summary>
Çevirmeyi kur tablosunu doldurmadan önce, tek bir yerde yap.
</details>

Tam çözüm: [cozumler/kur-cevrimi.md](cozumler/kur-cevrimi.md#alistirma-2)
