# Alıştırma: ERP rapor prosedürünü modele taşımak

Ders: [power-bi/erp-proseduru-modele-tasimak.md](../power-bi/erp-proseduru-modele-tasimak.md) · Örnek: [examples/para-birimi-modlari.sql](../examples/para-birimi-modlari.sql)

## Alıştırma 1 — Parametreleri sınıflandır

**Problem:** Bir mizan prosedürünün parametrelerinden altısı aşağıda. Her biri için dersteki dört kovadan birini seç ve **tek cümleyle** gerekçe yaz.

Kovalar: **(A)** sütun + dilimleyici · **(B)** bağlantısız mod tablosu + ölçü · **(C)** hiyerarşi seviyesi / alan parametresi · **(D)** hiç taşınmaz

| # | Parametre | Ne yapıyor |
|---|---|---|
| 1 | `tarihTipi` ('R'/'T') | Tutarları belge tarihine mi vergi tarihine mi göre toplayacağını seçer |
| 2 | `bakiyesizGosterme` (0/1) | Bakiyesi sıfır olan hesap satırlarını gizler |
| 3 | `stokDetay` ('E'/'H') | Stok hesaplarını kalem grubu kırılımıyla gösterir |
| 4 | `negatif` ('Y'/'N') | Borç ve alacak kolonlarını yer değiştirir |
| 5 | `hesapKodu1` / `hesapKodu2` | Yalnız bu iki kod arasındaki hesapları alır |
| 6 | `enflasyonKayitlari` (1/2/3) | Enflasyon düzeltmesi fişlerini dahil eder / hariç tutar / yalnız onları gösterir |

**Beklenen çıktı:** 6 satırlık bir tablo (parametre, kova, gerekçe).

<details><summary>İpucu 1</summary>

Sorulacak soru: bu parametre **hangi satırlar** hesaba katılacak, **hangi kolon** toplanacak, satırlar **nasıl gruplanacak**, yoksa yalnız **ekran** mı değişiyor?
</details>

<details><summary>Çözüm yaklaşımı</summary>

İkisi aynı kovaya düşüyor ve biri Power BI'ın kendiliğinden yaptığı bir şey. 4 numara tuzak: kolon değiştirmiyor, kolonların *yerini* değiştiriyor.
</details>

Tam çözüm: [cozumler/erp-proseduru-modele-tasimak.md](cozumler/erp-proseduru-modele-tasimak.md#alistirma-1)

## Alıştırma 2 — Dengesizliği hesapla

**Problem:** [examples/para-birimi-modlari.sql](../examples/para-birimi-modlari.sql) dosyasını `-deneme` ekiyle kopyala. Uydurma veriye şu fişi ekle:

```sql
UNION ALL SELECT 5, 1, 'Alici',  8000, 0, 320, 0, 'GBP',  250, NULL FROM DUMMY
UNION ALL SELECT 5, 2, 'Satis',     0, 8000,  0, 320, NULL, NULL, NULL FROM DUMMY
```

1. Çalıştırmadan **önce** tahmin et: üç modun netleri ne olur? (TRY, USD, EUR, GBP ayrı ayrı)
2. Çalıştır, tahminini karşılaştır.
3. Bu fiş neden işlem PB modunda dengeyi bozdu? Dengeyi bozmayacak şekilde nasıl kaydedilmeliydi?

**Beklenen çıktı:** tahmin tablosu, gerçek çıktı, 3. soruya iki-üç cümle.

<details><summary>İpucu 1</summary>

Fişin birinci satırı GBP, ikinci satırı yerel (PB kodu boş). İki satır iki ayrı kovaya düşer.
</details>

<details><summary>Çözüm yaklaşımı</summary>

Yerel ve sistem modunda yeni fiş dengeli: 8000−8000 ve 320−320. İşlem modunda GBP kovasına yalnız borç, TRY kovasına yalnız alacak gider.
</details>

Tam çözüm: [cozumler/erp-proseduru-modele-tasimak.md](cozumler/erp-proseduru-modele-tasimak.md#alistirma-2)

## Alıştırma 3 — Varsayılan farkını ölç

**Problem:** Prosedür, açılış/kapanış fişlerini varsayılan olarak **hariç** tutuyor. Senin modelin ise dahil ediyor ve toplamlar ERP ekranıyla tutmuyor.

1. Farkın tam olarak dışlanan fişlerin toplamı kadar olduğunu gösteren **tek bir SQL sorgusu** yaz. Çıktı üç kolon olsun: `DahilBorc`, `HaricBorc`, `Fark`.
2. Modeli düzelttikten sonra bu kez **matriste** aynı kontrolü nasıl yaparsın? Hangi ölçü hangi iki durumda karşılaştırılır?
3. Bu hatayı bir daha yapmamak için taşıma sırasında hangi adımı eklerdin?

**Beklenen çıktı:** bir SQL sorgusu, 2. ve 3. sorulara kısa cevaplar.

<details><summary>İpucu 1</summary>

`SUM(CASE WHEN ... THEN ... END)` ile aynı sorguda iki toplamı birlikte üretebilirsin; iki ayrı sorgu çalıştırmaya gerek yok.
</details>

<details><summary>Çözüm yaklaşımı</summary>

Fiş türünü belirleyen koşul `FisTuru IN (-2,-3)`. Matris tarafında aynı ölçüyü dilimleyicinin iki konumunda okursun.
</details>

Tam çözüm: [cozumler/erp-proseduru-modele-tasimak.md](cozumler/erp-proseduru-modele-tasimak.md#alistirma-3)
