# İş kuralı nerede durmalı: SQL, Power Query, DAX?

| | |
|---|---|
| Kategori | architecture |
| Seviye | orta |
| Ön koşul | [kosul-sirasi-ilk-eslesen-kazanir.md](../programming/kosul-sirasi-ilk-eslesen-kazanir.md), SQL view bilgisi |
| Kaynak | İki farklı mimari: iş mantığı SQL katmanında olan bir üretim raporu ile iş kuralları DAX'ta olan bir satış kâr/zarar raporu |
| Doğrulama | Karşılaştırma iki projenin dosyalarından çıkarıldı. "Hangisi seçilmeli" bölümü genel kabul görmüş uygulamaya dayanan bir değerlendirmedir, ölçümle doğrulanmadı. |

## 1. Öğrenme hedefi

- Bir iş kuralının (ör. "bu satış hangi rapor başlığına girer?") yazılabileceği katmanları sayabileceksin.
- Her katmanın avantajını ve bedelini açıklayabileceksin.
- Yeni bir kural için katman seçimini gerekçesiyle yapabileceksin.

## 2. Hangi problemi çözer?

Depoda iki farklı yaklaşım yan yana duruyor:

| | Üretim takip raporu | Satış kâr/zarar raporu |
|---|---|---|
| Veri nereden | SQL view / fonksiyon (`rpt` şeması) | Power Query içine yazılmış ham SQL (ODBC) |
| İş kuralları | SQL'de | DAX hesaplanmış kolonlarda (`SWITCH`) |
| Model | Sade; ölçüler küçük | Hesaplanmış kolonlar ve ölçüler büyük |
| Değişiklik | `.sql` dosyası → dağıtım betiği | TMDL dosyası / Desktop |

İkisi de çalışıyor. Ama ikinci raporda bulunan hatalar (kural sırası, filtreye bağlı dağıtım) kısmen kuralların **nerede** durduğuyla ilgili. Bu ders "hangisi doğru?" değil, **"hangi koşulda hangisi?"** sorusunu cevaplar.

## 3. Katmanlar

```
Kaynak sistem (ERP) ─► SQL katmanı (view/fonksiyon) ─► Power Query (M) ─► Model (DAX kolon/ölçü) ─► Görsel
       ▲ en uzak / en çok paylaşılan                                                 en yakın / en az paylaşılan ▲
```

| Katman | Kural burada ise… | Avantaj | Bedel |
|---|---|---|---|
| **SQL view / fonksiyon** | Her rapor, her araç aynı sonucu görür | Tek doğru kaynak; test edilebilir (sorguyla); veri tabanı gücü | Veritabanında nesne yetkisi ve dağıtım düzeni gerekir |
| **Power Query (M)** | Yalnız bu rapor | Veritabanına dokunmadan; adım adım dönüştürme | Başka rapor kullanamaz; büyük veride yavaşlayabilir |
| **DAX hesaplanmış kolon** | Yalnız bu model, yenilemede bir kez hesaplanır | Hızlı yazılır | Modeli büyütür; başka rapor kullanamaz; satır satır DAX okunması zor |
| **DAX ölçü** | Sorgu anında, filtreye göre | **Filtreye göre değişen** hesaplar için tek doğru yer (oran, toplam, dağıtım) | Filtre bağlamı yanlış anlaşılırsa sessiz hata ([dax-filtre-baglami.md](../power-bi/dax-filtre-baglami.md)) |

## 4. Karar kuralı

1. **Sonuç filtreye göre değişiyor mu?** (seçilen tarih, pazar, ürün) → **DAX ölçü**. Toplamlar, oranlar, dağıtımlar burada olmalı.
2. **Satırın sabit bir özelliği mi?** ("bu fatura satırı hangi başlığa ait?", "gecikme aralığı") →
   - Birden fazla rapor kullanacaksa ya da kural karmaşıksa → **SQL**.
   - Yalnız bu rapor kullanacaksa ve SQL katmanı yoksa → Power Query veya hesaplanmış kolon.
3. **Kural sık değişiyor mu?** ("yeni marka geldi, şu başlığa girsin") → kuralı koda değil **veriye** yaz: bir eşleme tablosu (grup + marka + pazar → başlık). Yeni marka = tabloya bir satır, kod değişmez.

Üretim takip raporundaki "gecikme aralığı" bu kurala uyuyor: satırın sabit özelliği olduğu için SQL view'da hesaplanıyor, sıralama kolonuyla birlikte. Raporda yalnız gösteriliyor.

Satış kâr/zarar raporundaki "rapor başlığı" kuralı ise satırın sabit özelliği ama DAX hesaplanmış kolonda duruyor. Rapor sahibinin kararıyla bu yapı korunuyor; yine de bir eşleme tablosu, ölü dal hatasını yapısal olarak önlerdi (tabloda "sıra" kavramı yoktur, her satır kendi anahtarına bakar).

## 5. Açıklamalı örnek: aynı kural üç yerde

**SQL view:**
```sql
CASE WHEN GecikmeGun <= 0 THEN N'Zamanında'
     WHEN GecikmeGun <= 7 THEN N'1-7 gün'
     ELSE N'7+ gün' END AS GecikmeAraligi
```

**DAX hesaplanmış kolon:**
```dax
GecikmeAraligi =
SWITCH ( TRUE (),
    Siparis[GecikmeGun] <= 0, "Zamanında",
    Siparis[GecikmeGun] <= 7, "1-7 gün",
    "7+ gün" )
```

**Eşleme tablosu** (kural veri olur):

| Grup | Marka | Pazar | Başlık |
|---|---|---|---|
| YAG | YILDIZ | IHRACAT | Ihracat - YILDIZ |
| YAG | * | IHRACAT | Ihracat - genel |

Eşleme tablosu, joker (`*`) içerdiğinde yine bir öncelik kuralı ister ("tam eşleşme jokerden önce"). Bunu açıkça yazmak, sırayı satır dizilişine bırakmaktan daha güvenlidir.

## 6. Örnek girdi ve çıktı

Aynı girdi (`GecikmeGun = 5`) üç yerde de `"1-7 gün"` verir. Fark sonuçta değil, **bakım** maliyetindedir: kuralı kim, nerede, kaç rapor için değiştirecek?

## 7. Sık yapılan hatalar

| Hata | Sonuç |
|---|---|
| Filtreye göre değişmesi gereken hesabı hesaplanmış kolona yazmak | Kolon yenilemede bir kez hesaplanır; slicer seçince değişmez |
| Satırın sabit özelliğini her ölçüde yeniden hesaplamak | Yavaş ve tekrar eden kod |
| Aynı kuralı iki raporda iki kez yazmak | Kurallar zamanla birbirinden ayrışır; iki rapor farklı sonuç verir |
| Sık değişen eşlemeyi koda gömmek | Her yeni marka bir kod değişikliği ve yeni hata riski |

## 8. Doğrulama

Kural SQL'de ise: view'ı sorgula, kural başına satır say. DAX'ta ise: DAX sorgusuyla aynı sayımı yap ([toplam-mutabakati.md](../debugging/toplam-mutabakati.md)).

## 9. Alıştırma

[exercises/is-kurali-nerede.md](../exercises/is-kurali-nerede.md)

## 10. İlgili konular

- [kosul-sirasi-ilk-eslesen-kazanir.md](../programming/kosul-sirasi-ilk-eslesen-kazanir.md)
- [dax-filtre-baglami.md](../power-bi/dax-filtre-baglami.md)
- [test-canli-ortamlari.md](test-canli-ortamlari.md)
