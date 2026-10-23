# Alıştırmalar: DAX filtre bağlamı

Ders: [dax-filtre-baglami.md](../power-bi/dax-filtre-baglami.md) · Çözümler: [cozumler/dax-filtre-baglami.md](cozumler/dax-filtre-baglami.md)

Çalışma: [examples/dax-filtre-baglami.dax](../examples/dax-filtre-baglami.dax) dosyasını Desktop'ta DAX sorgu görünümüne yapıştır. Değişiklikleri orada yap.

## Alıştırma 1: Elle hesapla, sonra sına (kolay)

**Problem:** Matriste satırlar **Ürün** olsaydı (`Satis[Urun]`), `Urun = A` satırında şu değerler ne olurdu? Önce **kâğıtta** hesapla:

- `NetSatis`
- `OranHatali`
- `OranDogru`
- `DagitimDogru`

Sonra sorguya `SUMMARIZECOLUMNS(Satis[Urun], …)` ile ikinci bir `EVALUATE` ekleyip sonucunu karşılaştır.

<details><summary>İpucu 1</summary>

A ürünü iki pazarda var: 300 + 500 satış, 220 + 360 fatura maliyeti. `OranHatali` payında muhasebe maliyeti hep 1.000.
</details>

## Alıştırma 2: Pay yüzdesi ölçüsü (kod, orta)

**Problem:** `PayYuzdesi` adında bir ölçü yaz: satırın net satışının **tüm satışlara** oranı. Pazar kırılımında YURTICI ve IHRACAT için sonuç ne olmalı? Toplamları ne olmalı?

<details><summary>İpucu 1</summary>

Pay filtreye uymalı mı? Payda uymalı mı? Ders §4'teki tabloyu bu ölçü için yeniden yap.
</details>

## Alıştırma 3: Genişletilmiş tablo (düşünme, orta)

Örnekte `Satis` tablosunun ilişkili bir tarih tablosu yok. Gerçek raporda var: `Satis[Tarih] → Tarih[Date]`.

**Problem:** `OranDogru` içinde `REMOVEFILTERS(Satis[Pazar], Satis[Urun])` yerine `REMOVEFILTERS(Satis)` yazsaydık:
(a) Bu örnek sorguda sonuç değişir miydi?
(b) Gerçek raporda, kullanıcı tarih slicer'ından "Mart" seçtiğinde ne olurdu?
(c) Hangisi daha güvenli, neden?
