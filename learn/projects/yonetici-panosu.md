# Rota: Kodla üretilmiş yönetici panosu

Proje klasörü: [Pavezyum/](../../Pavezyum/) · Üretim betiği: [tools/Gen-YoneticiPanosu.js](../../Pavezyum/tools/Gen-YoneticiPanosu.js)

## 1. Proje ne yapıyor?

Yöneticiler için 5 sayfalık bir pano: özet, açık satın alma siparişleri, açık satış siparişleri, stok, yarı mamul üretim emirleri. Her sayfada KPI kartları, gecikme dağılımı, tablo ve filtreler var.

Asıl öğretici yanı içeriği değil **nasıl yapıldığı**: modelin ve raporun tamamı (6 tablo, 5 sayfa, 161 görsel dosyası) **tek bir Node.js betiğiyle** üretildi.

## 2. Mimari

```mermaid
flowchart LR
  V["SQL view'ları<br/>(açık siparişler, stok, üretim)"] -->|"Import, SELECT * FROM view"| M["Model<br/>6 tablo"]
  G["Gen-YoneticiPanosu.js"] -->|"TMDL yazar"| M
  G -->|"PBIR yazar"| R["Rapor<br/>5 sayfa"]
  M --> R
```

Veri tarafı basit: her tablo bir SQL view'ından `SELECT *` ile gelir. İş kuralları (açık miktar, gecikme günü, gecikme aralığı ve sıralaması) **view'da** hesaplanır ([is-kurali-nerede.md](../architecture/is-kurali-nerede.md)). Model yalnız sayar ve toplar.

## 3. Betiğin bölümleri

[Gen-YoneticiPanosu.js](../../Pavezyum/tools/Gen-YoneticiPanosu.js) ~450 satır. Bölüm başlıklarını (`// ====`) bularak oku:

| Bölüm | Ne var | Ders |
|---|---|---|
| Koruma | Rapor zaten varsa `--force` olmadan durur | [kod-ile-power-bi-is-akisi.md](../architecture/kod-ile-power-bi-is-akisi.md) |
| `SIPARIS_KOLON` | Kolonlar **veri** olarak: `['BelgeTarihi', 'dateTime', { fmt: 'dd.MM.yyyy' }]` | [veri-ile-kod-uretmek.md](../programming/veri-ile-kod-uretmek.md) |
| `siparisOlcu(T, o)` | Aynı ölçü ailesi satış (`S_`) ve satın alma (`A_`) için | aynı ders |
| `TABLOLAR` | 6 tablonun tanımı | aynı ders |
| `tabloTmdl(t)` | Tablo tanımından TMDL metni | aynı ders; çalıştırılabilir küçük hâli: [examples/tmdl-uret.js](../examples/tmdl-uret.js) |
| `lit`, `renk`, `metin` | PBIR değer kabuğu yardımcıları | [pbip-tmdl-pbir.md](../power-bi/pbip-tmdl-pbir.md#değer-biçimi-en-çok-hata-yapılan-yer) |
| `kap`, `kart`, `tablo`, `cubuk`, `dilimleyici` | **Fabrika fonksiyonları**: her çağrı aynı stilde bir görsel | aynı ders |
| `C = { zemin, bant, vurgu, … }` | Renk paleti tek yerde | — |
| `ustBant(aktif, …)` | Her sayfada aynı üst bant ve gezinme düğmeleri; aktif sayfa vurgulu | — |
| `sayfa(…)` ve sayfa bölümleri | 5 sayfa; satış ve satın alma sayfaları **aynı fonksiyonla** | — |

## 4. Kodu okuma rotası

1. `SIPARIS_KOLON` dizisini bul. Bir kolonun neden `{ gizli: true }`, birinin neden `{ sira: 'GecikmeSira' }` aldığını açıkla. (İpucu: `GecikmeSira`'nın yanındaki yorum, hesaplanmış kolonla sıralamanın neden döngüsel bağımlılık yarattığını söylüyor.)
2. `siparisOlcu` fonksiyonunu oku. `A_GecikmisTutar` ve `S_GecikmisTutar` ölçülerinin DAX'ının neden **aynı** olduğunu, isimlerinin neden farklı olduğunu açıkla.
3. `kart` fonksiyonunu bul. Bütün kartların köşe yuvarlaklığını değiştirmek için kaç satır değiştirmen gerekir?
4. `siparisSayfasi` fonksiyonunu bul. Satış ve satın alma sayfaları arasındaki fark nerede ifade ediliyor?

## 5. Öğrenilecek ana fikir

**Tekrar eden her şey bir kez yazılır.** Panoda 38 kart var ama "kart nasıl görünür" bilgisi **bir** fonksiyonda. Bu, yazılımın en temel ilkelerinden biridir: *Don't Repeat Yourself* (DRY, kendini tekrarlama). Bedeli: fonksiyonu değiştirmek bütün kartları değiştirir. Yalnız bir kartı farklı yapmak için fonksiyona bir seçenek (parametre) eklemek gerekir; `kart(…, { deger, boyut })` bunu yapıyor.

## 6. Kendin dene (güvenli)

[examples/tmdl-uret.js](../examples/tmdl-uret.js) bu betiğin model kısmının küçük bir kopyası. Ona yeni bir tablo ekle (bkz. [alıştırma](../exercises/veri-ile-kod-uretmek.md)). Asıl betiği **çalıştırma**: rapor zaten var, Desktop'ta kaydedilmiş hâl esastır.

## 7. Gerçek bir hata: çift kayıt gibi görünen satırlar

**Şikâyet:** Üretim siparişleri sayfasının bileşen tablosunda bazı kalemler iki kez geliyordu.
**Teşhis:** Kaynak view'da aynı emirde tekrar eden kalem yoktu; kalemler **farklı emirlerde** kullanılıyordu. Tabloda emir numarası kolonu olmadığı için satırlar ayırt edilemiyordu.
**Düzeltme:** View'a emir numarası kolonu ([rpt.Yon_UretimBilesen.sql](../../Pavezyum/sql/views/rpt.Yon_UretimBilesen.sql)), modele ve tablonun ilk kolonuna eklendi ([tools/patch-yon-uretim-stok.js](../../Pavezyum/tools/patch-yon-uretim-stok.js)). Önce test kopyası, sonra canlı.
**Ders:** [power-bi/tablo-satir-kimligi.md](../power-bi/tablo-satir-kimligi.md).

Bu düzeltme betiği yeniden çalıştırarak değil, **yama** ile yapıldı: rapor artık Desktop'ta kaydedilmiş hâliyle esas. Yamanın yapısı (oku → kolon yoksa ekle → yaz) [idempotency](../concepts/idempotency.md) dersindeki kalıptır.

## 8. Anlama soruları

1. Bu betik neden bir daha çalıştırılmıyor? Rapor değişecekse ne yapılır?
2. Gecikme aralığı neden DAX'ta değil SQL view'ında hesaplanıyor?
3. `COUNTROWS(T) + 0`'daki `+ 0` ne işe yarıyor?
4. Satış ve satın alma tabloları aynı kolon listesini kullanıyor. Bunun avantajı ve riski ne?
