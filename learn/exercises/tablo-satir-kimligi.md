# Alıştırma: Tablo görselinde satır kimliği

Ders: [power-bi/tablo-satir-kimligi.md](../power-bi/tablo-satir-kimligi.md)

## Alıştırma 1 — Şikâyeti teşhis et

**Problem:** Bir sipariş satırları tablosunda kullanıcı "Kalem K-5 iki kez geliyor" diyor. Görselde şu kolonlar var: `Kalem`, `Miktar`, `Teslim Tarihi`. Kaynak tabloda ayrıca `BelgeNo` ve `SatirNo` var (görselde yok). Elinde SQL erişimi var.

1. Gerçek çift kayıt olup olmadığını anlamak için yazacağın SQL sorgusunu yaz.
2. Sorgu boş dönerse görselde ne değiştirirsin?
3. Sorgu satır döndürürse sorun nerededir?

**Beklenen çıktı:** Bir `GROUP BY ... HAVING` sorgusu ve iki duruma göre iki kısa karar.

<details><summary>İpucu 1</summary>
Bir satırı benzersiz yapan kolonlar hangileri? Gruplamayı onlarla yap.
</details>

<details><summary>Çözüm yaklaşımı</summary>
Kimlik kolonları `BelgeNo + SatirNo`. Bunlara göre grupla, `COUNT(*) > 1` olanları ara.
</details>

Tam çözüm: [cozumler/tablo-satir-kimligi.md](cozumler/tablo-satir-kimligi.md#alistirma-1)

## Alıştırma 2 — Kaybolan satır

**Problem:** [examples/tablo-satir-kimligi.js](../examples/tablo-satir-kimligi.js) dosyasını **kopyala** (`tablo-satir-kimligi-deneme.js`, git'e girmez). Kaynağa şu satırı ekle:

```js
{ emirNo: 504, kalem: 'B-20', ad: 'Iscilik', planlanan: 5 },
```

Çalıştırmadan önce tahmin et: 1. tabloda (emirNo yok) kaç satır görünür, 3. tabloda (emirNo var) kaç? Sonra çalıştır ve tahminini kontrol et.

**Beklenen çıktı:** İki sayı ve "neden" cümlesi.

<details><summary>İpucu 1</summary>
Yeni satırın görünen kolonları (kalem, ad, planlanan) mevcut bir satırla birebir aynı mı?
</details>

Tam çözüm: [cozumler/tablo-satir-kimligi.md](cozumler/tablo-satir-kimligi.md#alistirma-2)
