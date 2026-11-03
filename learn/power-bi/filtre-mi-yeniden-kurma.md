# Filtrelemek mi, yeniden kurmak mı? (köprü tablo ve dinamik parametre)

| | |
|---|---|
| Kategori | power-bi |
| Seviye | orta |
| Ön koşul | [tablo-satir-kimligi.md](tablo-satir-kimligi.md), [dax-filtre-baglami.md](dax-filtre-baglami.md) |
| Kaynak | bir üretim takip raporunda "ara mamul seçince zincir oradan başlasın" isteği |
| Doğrulama | JS örneği çalıştırıldı; SQL tarafı test ve canlı veritabanında sonuçlarıyla doğrulandı ([reviews/2026-11-03-filtre-yeniden-kurma-coalesce.md](../reviews/2026-11-03-filtre-yeniden-kurma-coalesce.md)) |

## 1. Öğrenme hedefi

Bir istek geldiğinde "bu bir **filtre** mi, yoksa verinin **yeniden hesaplanması** mı" sorusunu ayırt edebileceksin; bir satırın birden fazla değere ait olduğu durumda neden **köprü tablo** gerektiğini açıklayabileceksin.

## 2. Hangi problemi çözer?

Üretim zinciri matrisinde kullanıcı önce "ara mamul (YM) seçerek filtreleyebileyim" dedi. Köprü tabloyla filtre yapıldı: seçilen YM'nin geçtiği dallar kaldı. Ama kullanıcının asıl istediği "**Matrix o YM'den başlasın, üstü görünmesin**" idi. Filtre bunu yapamaz: **filtre satır gizler, satırın içeriğini değiştirmez**. Her satırın 1. seviyesi hâlâ ürün.

## 3. Temel kavramlar

- **Filtre:** Var olan satırlardan bazılarını gösterir. SQL'de `WHERE`.
- **Yeniden kurma:** Hesabı farklı bir girdiyle baştan yapar. SQL'de fonksiyonu farklı parametreyle çağırmak.
- **Köprü tablo:** Bir satır birden fazla değere ait olduğunda (bir dal birden çok YM'den geçer) "satır × değer" eşleşmelerini tutan tablo. Tek sütunla yapılamaz çünkü sütunda satır başına tek değer olur.
- **Dinamik M parametresi:** Dilimleyici seçiminin Power Query sorgusuna parametre olarak gitmesi (DirectQuery). Seçim değişince sorgu yeni parametreyle tekrar çalışır.

## 4. Adım adım çalışma mantığı

| | Filtre (köprü tablo + ilişki) | Yeniden kurma (parametre) |
|---|---|---|
| Seçim nereye gider | Model ilişkisine: hangi satırlar kalsın | SQL fonksiyonuna: hangi kökten başlansın |
| Sorgu | Aynı zincir, ek `WHERE` | Farklı zincir |
| 1. seviye | Değişmez (ürün) | Seçilen YM |
| Ne zaman | "Şu değeri içerenleri göster" | "Şuradan başla / şuna göre hesapla" |

Gerçek projede: liste (`YM Kalem`) köprü fonksiyonundan gelir, seçim `pYM` parametresine bağlıdır, Matrix'in sorgusu `fn_PartiZinciriKok(..., pYM)`. Liste sorgusu `pYM`'yi **kullanmaz**; yoksa seçim listeyi de daraltır ve başka YM seçilemez.

## 5. Açıklamalı örnek

[examples/filtre-mi-yeniden-kurma.js](../examples/filtre-mi-yeniden-kurma.js):

```js
const girdiler = { U: ['A', 'B'], A: ['B', 'H1'], B: ['H2'], H1: [], H2: [] };
function yollar(kok, onEk = []) {               // kökten yaprağa her yol bir satır
  const yol = [...onEk, kok];
  if (!girdiler[kok].length) return [yol];       // yaprak: yolu döndür
  return girdiler[kok].flatMap(g => yollar(g, yol));   // her girdi için aynı işi tekrar (özyineleme)
}
urunZinciri.filter(y => y.includes('A'));        // FİLTRE: satır azalır, Lvl1 hâlâ U
yollar('A');                                      // YENİDEN KURMA: Lvl1 = A
```

- `flatMap`: her eleman için bir dizi üretir ve hepsini tek diziye düzler. SQL'deki `CROSS APPLY` + `UNION ALL` gibi.
- `yollar` kendini çağırır (**özyineleme**). Projedeki SQL fonksiyonu aynı işi `WHILE` döngüsüyle seviye seviye yapar.

## 6. Örnek girdi ve çıktı

| | Lvl1 | Lvl2 | Lvl3 |
|---|---|---|---|
| Filtre "A geçen" | U | A | B / H1 |
| Kök A | **A** | B / H1 | H2 |

## 7. Sık yapılan hatalar

**Hata:** "Seçince oradan başlasın" isteğini filtreyle çözmeye çalışmak. **Ne olur:** Kullanıcı üst seviyeleri görmeye devam eder. **Düzeltme:** Hesabı parametreyle yeniden yaptır.

**Hata:** Listeyi besleyen sorguya da aynı parametreyi vermek. **Ne olur:** Bir YM seçilince liste o YM'ye daralır, başkası seçilemez (döngü). **Düzeltme:** Liste sorgusu yalnız üst seçimlere (ürün, parti, yıl) bağlı kalır.

**Hata:** Köprü tablo yerine "virgülle ayrılmış YM listesi" sütunu. **Ne olur:** Dilimleyici `"A, B"` diye tek değer gösterir; tek YM seçilemez.

## 8. Doğrulama

- Parametre boşken yeni fonksiyon eski sonucu birebir vermeli (projede: 4.601 dal, değişmedi).
- Köprü tablonun satırları, aynı zincirin tek çalıştırmasından üretilenle aynı olmalı (`EXCEPT` iki yönlü 0).
- Seçilen değer zincirde yoksa (eski seçim kaldı) anlamlı bir geri dönüş olmalı (projede: ürün zinciri).

## 9. Alıştırma

[exercises/filtre-mi-yeniden-kurma.md](../exercises/filtre-mi-yeniden-kurma.md)

## 10. İlgili konular

- [power-query-parametre.md](power-query-parametre.md): parametrenin kendisi (izinli liste, yer tutucu, SQL metnine güvenli koymak); bu ders yalnız "filtre mi parametre mi" kararını anlatır
- [tablo-satir-kimligi.md](tablo-satir-kimligi.md): satırı ne tanımlar
- [is-kurali-nerede.md](../architecture/is-kurali-nerede.md): hesap SQL'de mi Power BI'da mı
- Gerçek projede: [üretim takip rotası §7](../projects/uretim-takip-raporu.md#7-gerçek-bir-istek-ym-den-başlayan-zincir)
