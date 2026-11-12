# Çözüm: ERP rapor prosedürünü modele taşımak

Alıştırma: [../erp-proseduru-modele-tasimak.md](../erp-proseduru-modele-tasimak.md)

## Alıştırma 1

| # | Parametre | Kova | Gerekçe |
|---|---|---|---|
| 1 | `tarihTipi` | **B** | Hangi *kolonun* (belge tarihi / vergi tarihi) tarih ekseni olacağını seçer; mod tablosundan okunur. |
| 2 | `bakiyesizGosterme` | **D** | Power BI matrisi, bütün ölçüleri boş olan satırı kendiliğinden göstermez; ayrıca "sıfır olanları gizle" görsel filtresi vardır. |
| 3 | `stokDetay` | **C** | Satır kırılımını değiştirir: stok hesaplarının altına kalem grubu seviyesi ekler. |
| 4 | `negatif` | **B** | Hangi kolonun borç hangisinin alacak sayılacağını seçer; ölçü içinde çözülür. |
| 5 | `hesapKodu1/2` | **A** | Hangi *satırların* hesaba katılacağını belirler: hesap kodu bir sütun, aralık dilimleyiciden seçilir. |
| 6 | `enflasyonKayitlari` | **A** | Fişi etiketleyen bir sütun ("enflasyon düzeltmesi mi?"), üç durum dilimleyiciden seçilir. |

**1 numara neden B, 5 numara neden A?** İkisi de "hangi satır" gibi duruyor ama değil. `tarihTipi` satır *sayısını* hiç değiştirmez; aynı satırların hangi tarih kolonuna göre gruplanacağını değiştirir. `hesapKodu1/2` ise satırları gerçekten dışarıda bırakır.

> `tarihTipi` için ikinci bir doğru cevap var: iki tarih kolonunu da modele alıp tarih tablosuna **iki ilişki** kurmak (biri etkin, biri `USERELATIONSHIP` ile). Mod tablosu daha basittir; iki ilişki, zaman zekâsı fonksiyonlarıyla birlikte çalışmak gerektiğinde avantajlıdır.

**4 numaranın tuzağı:** `negatif`, kolon *seçmiyor*, kolonların yerini *değiştiriyor*. Ölçüde şöyle çözülür:

```dax
Borç = IF ( [Ters Çevir] , SUM ( Hareket[AlacakTutar] ) , SUM ( Hareket[BorcTutar] ) )
```

**Sık yanlış:** 2 numarayı "A" saymak, yani bir `BakiyeSifir` sütunu üretip dilimleyici koymak. Çalışır ama gereksizdir: hesaplanmış sütun yenileme anında donar, bakiye ise seçilen döneme göre değişir. Dönem değişince sütun yanlış olur.

## Alıştırma 2

**1. Tahmin ve 2. gerçek çıktı** (örnek çalıştırıldı, aşağıdaki sayılar gerçek çıktıdır):

| Mod | PB | Borç | Alacak | Net |
|---|---|---|---|---|
| UPB – yerel | TRY | 19.500 | 19.500 | **0** |
| SPB – sistem | USD | 780 | 780 | **0** |
| TPB – işlem | TRY | 1.000 | 14.500 | **−13.500** |
| TPB – işlem | USD | 300 | 200 | **+100** |
| TPB – işlem | GBP | 250 | 0 | **+250** |
| TPB – işlem | EUR | 0 | 0 | 0 |

Yeni fiş yerel modda +8.000/−8.000, sistem modda +320/−320 ekledi: ikisi de dengeyi korudu. İşlem modunda GBP kovasına **yalnız borç** (250), TRY kovasına **yalnız alacak** (8.000) gitti. TRY neti −5.500'den −13.500'e indi, GBP kovası sıfırdan +250 oldu.

**3. Neden bozdu, nasıl kaydedilmeliydi?**

Fişin iki satırı iki ayrı para birimi kovasına düştü: alıcı satırı GBP, satış satırı yerel. İşlem para birimi modu her kovayı kendi içinde toplar, bu yüzden hiçbir kova dengeli değil.

Dengeyi korumak için fişin **bütün satırları aynı para biriminde** olmalıydı: satış satırına da `GBP` kodu ve `250` döviz tutarı yazılmalıydı. O zaman GBP kovası 250−250 = 0, TRY kovası değişmezdi.

Gerçek hayatta bu her zaman mümkün değildir: kur farkı ve yuvarlama satırları doğası gereği yerel para birimindedir. Bu yüzden **işlem PB modunda denge beklemek yanlıştır**; doğru değişmez yerel ve sistem modunda aranır.

## Alıştırma 3

**1. Tek sorguda fark** (sorgu şekli uydurma veriyle çalıştırılarak doğrulandı):

```sql
SELECT
      SUM("Borc")                                               AS "DahilBorc"
    , SUM(CASE WHEN "FisTipi" NOT IN (-2,-3) THEN "Borc" ELSE 0 END) AS "HaricBorc"
    , SUM(CASE WHEN "FisTipi"     IN (-2,-3) THEN "Borc" ELSE 0 END) AS "Fark"
FROM yevmiye
WHERE "Tarih" <= :donemSonu;
```

Üç toplam aynı taramada üretilir. `DahilBorc = HaricBorc + Fark` olmak zorundadır; olmuyorsa `CASE` koşulları birbirini tam kapsamıyor demektir (ör. `FisTipi` `NULL` olabiliyorsa `IFNULL` gerekir).

**Sık yanlış:** iki ayrı sorgu çalıştırıp farkı elle çıkarmak. Çalışır ama iki sorgu arasında veri değişirse (canlı sistemde çok olur) fark yanlış çıkar. Tek tarama bu riski kaldırır.

**2. Matriste aynı kontrol**

Fiş türü dilimleyicisini iki konuma alıp aynı ölçüyü okursun:

| Dilimleyici | Okunan ölçü | Beklenen |
|---|---|---|
| Yalnız "Normal hareket" | Genel toplam `Borç` | ERP ekranının varsayılan çıktısı |
| Seçim temizlenmiş (hepsi) | Genel toplam `Borç` | İlkinden, dışlanan fişlerin toplamı kadar büyük |

İki okumanın farkı, 1. maddedeki `Fark` kolonuyla **aynı sayı** olmalı. Aynı değilse ya dilimleyici beklediğin satırları süzmüyor ya da ölçü başka bir filtreden etkileniyor.

Daha kalıcı yol: farkı gösteren bir kontrol ölçüsü yazıp doğrulama sayfasında tutmak.

```dax
Kontrol: Açılış Fişi Tutarı =
CALCULATE ( SUM ( Hareket[BorcTutar] ), Hareket[FisTuru] = "Açılış/kapanış fişi" )
```

Bu ölçü `REMOVEFILTERS` kullanmadığı için dilimleyici "Normal hareket"teyken **boş** döner — istenen davranış bu değilse `REMOVEFILTERS(Hareket[FisTuru])` eklenir. Hangisini istediğini önce yaz, sonra kodla.

**3. Taşımaya eklenecek adım**

Her parametre için **varsayılan değerini de yaz**, sadece ne yaptığını değil. Taşıma listesi şöyle olmalı:

| Parametre | Ne yapar | Prosedürdeki varsayılan | Modeldeki varsayılan | Tutuyor mu? |
|---|---|---|---|---|

Son kolon boş kaldığı sürece taşıma bitmemiş sayılır. Bu derste geçen hata tam olarak bu kolonun doldurulmamasıydı: parametrenin ne yaptığı doğru anlaşıldı, varsayılanı gözden kaçtı ve toplamlar ERP'yle tutmadı.
