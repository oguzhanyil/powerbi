# DAX filtre bağlamı ve REMOVEFILTERS

| | |
|---|---|
| Kategori | power-bi |
| Seviye | orta |
| Ön koşul | Ölçü ile hesaplanmış kolon farkı; SQL `WHERE` / `GROUP BY` |
| Kaynak | Bir satış kâr/zarar raporunda, pazar filtresi seçilince maliyet farkı dağıtım oranının bozulması |
| Doğrulama | Örnek DAX sorgusu Power BI Desktop'ta çalıştırıldı; sonuçlar aşağıdaki tabloda ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)) |

## 1. Öğrenme hedefi

- "Filtre bağlamı" nedir, bir ölçünün her hücrede neden farklı sonuç verdiğini açıklayabileceksin.
- `CALCULATE` ve `REMOVEFILTERS` ile bir hesabın **hangi filtreleri dinleyeceğini** seçebileceksin.
- "Filtreye uyması gereken" ile "filtreden bağımsız olması gereken" hesapları ayırt edebileceksin.

## 2. Hangi problemi çözer?

Gerçek durum: muhasebedeki toplam maliyet ile faturalardaki maliyet arasında bir fark var. Bu fark satışlara, satış tutarı oranında dağıtılıyor. Oran **tek** olmalı: "her 1 TL satışa 0,08 TL fark". Rapor filtresizken doğru çalışıyordu. Kullanıcı yandaki slicer'dan "yurt içi" seçince oran 20 katından fazla büyüdü; bir ürün grubunun kâr oranı artıdan derin bir eksiye döndü. Kod hata vermedi; sonuç sessizce yanlıştı.

Neden? Çünkü oranın paydası ("tüm satışlar") **slicer'a uydu**: yalnız yurt içi satışları topladı. Pay ise (muhasebe farkı) slicer'dan etkilenmedi. Küçük bir paydaya bütün fark bölündü.

## 3. Temel kavramlar

**Filtre bağlamı:** bir ölçü hesaplanırken o an geçerli olan filtrelerin toplamı. Kaynakları:

- matrisin o hücresinin satır/sütun başlıkları (ör. Pazar = YURTICI),
- slicer seçimleri,
- görsel, sayfa ve rapor filtreleri,
- `CALCULATE` ile eklenen/kaldırılan filtreler.

SQL ile karşılaştırma: bir ölçü, **her hücre için ayrı ayrı** çalışan bir `SELECT SUM(...) FROM ... WHERE <o hücrenin filtreleri>` gibidir. Ölçüyü yazarken `WHERE`'i sen yazmazsın; bağlam yazar.

| Fonksiyon | Ne yapar |
|---|---|
| `CALCULATE(ifade, f1, f2, …)` | `ifade`'yi bağlamı **değiştirerek** hesaplar |
| `REMOVEFILTERS(T[Kolon], …)` | `CALCULATE` içinde: bu kolonlardaki filtreleri kaldır |
| `REMOVEFILTERS(T)` | Tablonun **ve ilişkiyle bağlı tabloların** filtrelerini kaldırır (aşağıdaki tuzağa bak) |
| `T[Kolon] = "x"` (`CALCULATE` içinde) | O kolonun filtresini `"x"` ile **değiştirir** |

## 4. Adım adım: bir hücre nasıl hesaplanır?

Matris satırı **Pazar = YURTICI** için `OranHatali` ölçüsü:

```
DIVIDE( [MuhasebeMaliyet] - [FaturaMaliyetToplam], [NetSatis] )
```

| Parça | Filtre bağlamı | Değer |
|---|---|---|
| `[MuhasebeMaliyet]` | (satış tablosuna bağlı değil) | 1.000 |
| `[FaturaMaliyetToplam]` | Pazar = YURTICI | 370 |
| `[NetSatis]` | Pazar = YURTICI | 500 |
| Sonuç | | (1.000 − 370) / 500 = **1,26** |

Doğru oran için pay ve paydanın **Pazar filtresini dinlememesi** gerekir:

```dax
OranDogru =
DIVIDE (
    [MuhasebeMaliyet] - CALCULATE ( [FaturaMaliyetToplam], REMOVEFILTERS ( Satis[Pazar], Satis[Urun] ) ),
    CALCULATE ( [NetSatis], REMOVEFILTERS ( Satis[Pazar], Satis[Urun] ) )
)
```

| Parça | Filtre bağlamı | Değer |
|---|---|---|
| `CALCULATE([FaturaMaliyetToplam], REMOVEFILTERS(…))` | Pazar filtresi **kaldırıldı** | 900 |
| `CALCULATE([NetSatis], REMOVEFILTERS(…))` | Pazar filtresi **kaldırıldı** | 1.250 |
| Sonuç | | (1.000 − 900) / 1.250 = **0,08** (her satırda aynı) |

Dağıtılan tutar ise satırın **kendi** satışıyla çarpılır; o kısım filtreye uymalıdır:

```dax
DagitimDogru = [NetSatis] * [OranDogru]     // NetSatis filtreye uyar (satırın payı), oran uymaz (genel oran)
```

Ana fikir: **bir ölçünün her parçası için "bu parça filtreyi dinlemeli mi?" sorusunu ayrı ayrı sor.**

## 5. Açıklamalı örnek

[examples/dax-filtre-baglami.dax](../examples/dax-filtre-baglami.dax): Power BI Desktop → DAX sorgu görünümü → yapıştır → Çalıştır. Verisini `DEFINE TABLE` ile kendisi üretir; açık dosyanın modeline dokunmaz.

## 6. Örnek girdi ve çıktı

Girdi (uydurma):

| Pazar | Ürün | Tutar | Fatura maliyeti |
|---|---|---|---|
| YURTICI | A | 300 | 220 |
| YURTICI | B | 200 | 150 |
| IHRACAT | A | 500 | 360 |
| IHRACAT | C | 250 | 170 |

Muhasebe maliyeti: 1.000. Fark: 1.000 − 900 = **100**.

Çıktı (Desktop'ta çalıştırıldı):

| Pazar | NetSatis | OranHatali | OranDogru | DagitimHatali | DagitimDogru |
|---|---|---|---|---|---|
| IHRACAT | 750 | 0,6267 | **0,08** | 470 | **60** |
| YURTICI | 500 | 1,26 | **0,08** | 630 | **40** |
| **Toplam** | | | | **1.100** ❌ | **100** ✅ |

Hatalı ölçü 100'lük farkı 1.100 olarak dağıtıyor. Bu, toplam kontrolüyle **hemen** yakalanır ([toplam-mutabakati.md](../debugging/toplam-mutabakati.md)).

## 7. Sık yapılan hatalar

**1. Yalnız görünen filtreleri kaldırmak.** Gerçek hatada ölçü, matrisin satır başlıklarındaki kolonların filtresini kaldırıyordu ama **yan paneldeki slicer** kolonlarını unutmuştu. Filtreler yalnız matristen gelmez; slicer, sayfa ve rapor filtrelerini de düşün.

**2. Tablonun tamamını kaldırmak: `REMOVEFILTERS(Satis)`.** Kulağa "satış tablosundaki bütün filtreleri kaldır" gibi gelir. Ama DAX'ta bir tabloyu filtrelemek, ona **ilişkiyle bağlı tabloları** da kapsar (genişletilmiş tablo). Satış tablosu tarih tablosuna bağlıysa `REMOVEFILTERS(Satis)` **tarih filtresini de** kaldırır: "Mart" seçilse bile oran bütün yılın verisiyle hesaplanır. Bu yüzden düzeltmede kolonlar tek tek sayıldı ve tarih kolonu listeye alınmadı.

**3. Oranı metne çevirmek: `FORMAT(oran, "0.00%")`.** Ölçü metin döner: sıralanamaz, koşullu biçimlendirilemez, boş değerde `""` döndüğü için görselde fazladan satırlar çıkabilir. Biçimi ölçünün biçim dizesine (format string) bırakmak daha iyidir.

## 8. Doğrulama

- **Filtreli/filtresiz karşılaştırma:** genel oran gibi "her yerde aynı olması gereken" bir değeri, birkaç farklı filtreyle hesaplatıp aynı mı diye bak.
- **Toplam kontrolü:** dağıtılan tutarların toplamı dağıtılacak farka eşit mi? (Örnekte 100.)

## 9. Alıştırma

[exercises/dax-filtre-baglami.md](../exercises/dax-filtre-baglami.md)

## 10. İlgili konular

- [toplam-mutabakati.md](../debugging/toplam-mutabakati.md)
- [is-kurali-nerede.md](../architecture/is-kurali-nerede.md)
- [sql-bilenler-icin-programlama.md](../programming/sql-bilenler-icin-programlama.md)
