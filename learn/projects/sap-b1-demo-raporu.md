# Rota: ERP demo raporu (sahte veriyle, modül modül)

Proje klasörü: [Demo/](../../Demo/) · Tek kaynak: [Demo/tools/uret-rapor.js](../../Demo/tools/uret-rapor.js) · Kurulum: [Demo/README.md](../../Demo/README.md)

## 1. Proje ne yapıyor?

Firmalardan bağımsız, sahte veriyle çalışan, ERP modüllerine göre gruplanmış çok sayfalı bir rapor: Finansallar, Satış ve Satınalma, Satış Fırsatları, Muhataplar. Aynı sorgular hem demo veritabanında hem canlı ERP'de çalışacak biçimde yazıldı. Model ve rapor dosyalarının tamamı tek bir Node.js betiğiyle üretilir; Desktop'ta elle değişiklik yapılmaz.

## 2. Mimari

```
ham veri (yerel, git'e girmez) → demo veritabanı (maskeleme + sahte modül verisi, SQL betikleri)
   → uret-rapor.js → TMDL (model) + PBIR (rapor) → Desktop: yenile, kaydet
```

| Katman | Bu projede |
|---|---|
| Veri | ERP tablolarına doğrudan SQL; firma listesi ve platform parametresi (Power Query) |
| Sahte veri | Deterministik SQL betikleri (`Demo/sql/sahte-*.sql`) |
| Hesap | DAX ölçüleri; ayarlar (varsayılan tarih, varsayılan müşteri) hesaplanmış tablolarda |
| Rapor | Üretici fonksiyonlar (KPI kartı, grafik, dilimleyici, sayfa iskeleti) |

## 3. Okuma rotası ve dersler

| Sıra | Bak | Soru | Ders |
|---|---|---|---|
| 1 | `uret-rapor.js` başı: `G`, `yaz`, `tabloTmdl` | Neden `lineageTag` addan türetiliyor? | [veri-ile-kod-uretmek](../programming/veri-ile-kod-uretmek.md), [pbip-tmdl-pbir](../power-bi/pbip-tmdl-pbir.md) |
| 2 | `Hesap` tablosu | Hesap planı nasıl düzleşiyor? | [parent-child-hiyerarsi](../power-bi/parent-child-hiyerarsi.md) |
| 3 | `PB_TUR`, `kurCevir`, `pbTutar`; `Para Birimi` ve `Kur` tabloları | Seçilen para birimine çevirme nasıl yapılıyor? | [kur-cevrimi](../power-bi/kur-cevrimi.md) |
| 4 | `Ekstre Muhatap`, `Kart Muhatap`; `Ekstre Ayarı`, `Kart Ayarı` | Seçim yokken sayfa neden boş kalmıyor? | [gosterilen-kayit-deseni](../power-bi/gosterilen-kayit-deseni.md) |
| 5 | `sayfa(..., { detay })` | Detaya git sayfası PBIR'de nasıl tanımlanıyor? | [gosterilen-kayit-deseni §5](../power-bi/gosterilen-kayit-deseni.md#5-açıklamalı-örnek) |
| 6 | `ABC_T`, `Segment Müşteri Sayısı`, `Müşteri Segmenti` tablosu | Sınıf ve segment neden ölçü? | [abc-pareto-ve-segment](../power-bi/abc-pareto-ve-segment.md) |
| 7 | [Demo/sql/sahte-aktiviteler.sql](../../Demo/sql/sahte-aktiviteler.sql), [sahte-firsatlar.sql](../../Demo/sql/sahte-firsatlar.sql) | Sahte veri nasıl hep aynı çıkıyor? | [deterministik-sahte-veri](../sql/deterministik-sahte-veri.md) |
| 8 | [Demo/tools/dogrulama.dax](../../Demo/tools/dogrulama.dax) | Hangi değişmezler kontrol ediliyor? | [toplam-mutabakati](../debugging/toplam-mutabakati.md) |

## 4. Bu projede öğrenilen tuzaklar

- **Döngüsel bağımlılık:** Bir hesaplanmış kolon, kendisine göre sıralanan kolonu kaynak alırsa döngü oluşur. Sıra kolonu aynı kuraldan bağımsız hesaplandı.
- **Formula.Firewall:** Bir sorgu sonucundaki değerle başka bir kaynak sorgusunu süzmek Power Query'de reddedilir; süzme tek SQL'e taşındı.
- **Dışarıdan tüm modeli yenilemek** Desktop'ı kapatabildi; tablo düzeyinde yenileme sorunsuz.
- **Kaynak veri hatası:** Kur doğrulaması, yerel tutarı yanlış girilmiş belgeleri ortaya çıkardı. Rapor düzeltmez, kaynağa bildirilir.
