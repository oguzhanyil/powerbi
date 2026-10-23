# Alıştırmalar: Koşul sırası

Ders: [kosul-sirasi-ilk-eslesen-kazanir.md](../programming/kosul-sirasi-ilk-eslesen-kazanir.md) · Çözümler: [cozumler/kosul-sirasi.md](cozumler/kosul-sirasi.md)

## Alıştırma 1: Çıktıyı tahmin et (okuma, kolay)

```sql
CASE
    WHEN Tutar > 100  THEN 'Büyük'
    WHEN Tutar > 1000 THEN 'Çok büyük'
    WHEN Tutar > 0    THEN 'Küçük'
    ELSE 'Sıfır veya eksi'
END
```

**Problem:** `Tutar` = 50, 500, 5000, 0 ve `NULL` için sonucu yaz. Hangi dal ölü? Nasıl düzeltirsin?

**Beklenen:** 5 sonuç + ölü dalın adı + düzeltilmiş `CASE`.

<details><summary>İpucu 1</summary>

5000 için koşulları **yukarıdan aşağı** tek tek dene. İlk `true`'da dur.
</details>

<details><summary>Çözüm yaklaşımı</summary>

`> 1000` olan her sayı `> 100` da olur. Yani `> 100` kuralı `> 1000`'in üst kümesi ve önce yazılmış. `NULL > 100` SQL'de *bilinmiyor*dur, `true` değildir.
</details>

## Alıştırma 2: Yeni kural ekle (kod, orta)

[examples/kosul-sirasi.js](../examples/kosul-sirasi.js) dosyasını kopyala: `learn/examples/kosul-sirasi-deneme.js` (bu ad git'e eklenmeyecek, deneme dosyası).

**Problem:** Kopyada `kurallarDogruSira` adında yeni bir kural listesi yaz:

- YILDIZ markası (ihracat) kendi başlığına gitsin: `Ihracat - YILDIZ`
- DENIZ markasının **kendi markası** (KENDI) ihracat satırları kendi başlığına gitsin: `Ihracat - DENIZ`
- Diğer kendi markası ihracatlar genel başlıkta kalsın
- Fason ve yurt içi kuralları aynı kalsın

Sonra `kuralSayimi(kurallarDogruSira, satirlar)` ile sayımı yazdır.

**Beklenen çıktı:** Hiçbir kural 0 değil; YILDIZ 1, DENIZ 1, genel 1, fason 1, yurt içi 1, TANIMSIZ 1. "Olu dal adaylari: yok".

<details><summary>İpucu 1</summary>

`kurallarYanlisSira` dizisini kopyalayıp sırasını değiştirmek ve bir eleman eklemek yeterli. Yeni fonksiyon yazmana gerek yok: `kuralSayimi` ve `baslikBul` listeyi parametre olarak alıyor.
</details>

<details><summary>Çözüm yaklaşımı</summary>

Özelden genele: önce marka kuralları (YILDIZ, DENIZ), sonra "kendi markası + ihracat" genel kuralı. DENIZ'in **fason** satırı (U4) DENIZ kuralına girmemeli. Koşulda `sahip === 'KENDI'` olmalı.
</details>

## Alıştırma 3: DAX'ta yaz (kod, orta)

**Problem:** `Siparis[GecikmeGun]` kolonundan gecikme aralığı üreten bir DAX hesaplanmış kolonu yaz:
`≤ 0` → `Zamanında`, `1-7` → `1-7 gün`, `8-30` → `8-30 gün`, üstü → `30+ gün`.

Sonra şu soruyu cevapla: `<= 30` koşulunu `<= 7`'den **önce** yazsaydın 5 günlük gecikme hangi aralığa düşerdi? Hangi dal ölü olurdu?

<details><summary>İpucu 1</summary>

`SWITCH(TRUE(), koşul1, sonuç1, koşul2, sonuç2, …, varsayılan)`. Her koşul yalnız **üst sınırı** kontrol edebilir. Alt sınırı, önceki koşulların yanlış olması zaten garanti eder.
</details>
