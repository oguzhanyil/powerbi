# Öğrenme İlerlemesi

## Değerlendirme kuralı

Bir konu yalnızca **kanıtla** ilerler:

| Durum | Ne zaman |
|---|---|
| Anlatıldı | Konu bir görevde açıklandı; henüz kanıt yok. |
| Üzerinde çalışılıyor | Alıştırma verildi veya kısmen çözüldü. |
| Pekiştirilmeli | Alıştırma ipucu/yardımla çözüldü ya da açıklamada eksik kaldı. |
| Tamamlandı | Alıştırma yardımsız doğru çözüldü **ve** "neden?" sorusu doğru cevaplandı (veya benzer bir değişiklik kendi başına yapıldı). |

Ders dosyasının oluşturulması, konunun anlatılması ya da asistanın kodu yazması "tamamlandı" sayılmaz.

## Seviye tespiti

2026-10-23, kullanıcının kendi beyanı. Başlangıç seviyesini belirler; kanıt sayılmaz.

| Alan | Beyan | Ne anlama geliyor |
|---|---|---|
| Programlama | Birkaç satır denedi; kendi başına yazamıyor | ROADMAP 1'den başlanır. **Asıl hedef bu taraf.** |
| SQL | İyi | SQL dersleri baştan anlatılmaz; kısa kontrol alıştırmasıyla doğrulanır. Programlama kavramları SQL'deki karşılıklarıyla anlatılır (ör. `CASE WHEN` → `if/else`). |
| Power BI ölçü / hesaplanmış sütun | Ne için kullanıldığını biliyor; uzman değil | ROADMAP 7–8 kısa tekrar + alıştırma. |
| DAX filtre bağlamı | Önceki gün anlatılan `REMOVEFILTERS` düzeltmesinin neyi çözdüğünü açıklayamadı | ROADMAP 8 baştan anlatılır. |

## Tamamlanan konular

Henüz yok.

## Üzerinde çalışılan konular

Henüz yok.

## Anlatıldı — kanıt bekliyor

Gerçek bir görev sırasında açıklandı; alıştırma veya kendi açıklaman henüz yok.

| Tarih | Konu | ROADMAP | Bağlam (genel) |
|---|---|---|---|
| 2026-10-22 | DAX filtre bağlamı, `REMOVEFILTERS` | 8 | Bir satış kâr/zarar raporunda pazar filtresi seçilince maliyet dağıtım oranının bozulması |
| 2026-10-22 | Koşul sırası, `SWITCH(TRUE())` ilk eşleşen kazanır | 1, 8 | Genel bir kuralın özel kurallardan önce yazılması yüzünden özel kuralların hiç çalışmaması |
| 2026-10-22 | `FORMAT` metin döndürür | 8 | Oran ölçüsünün sayı yerine metin olması ve bunun sıralama/biçim etkileri |
| 2026-10-22 | Sıralama sütunu (sort by column) | 7 | Matris alt başlıklarının alfabetik sıralanması |
| 2026-10-22 | Toplam mutabakatı ile doğrulama | 11 | Düzeltme öncesi/sonrası toplamların karşılaştırılması |
| 2026-10-22 | PBIX ile PBIP farkı | 0 | Raporun PBIP olarak kaydedilip Git'e alınması |
| 2026-10-23 | Git: klon, branch, pull request | 0 | ZIP indirilen klasörün git deposu olmaması; dal açıp PR ile birleştirme |
| 2026-10-26 | PBIX'in ZIP olması; `Report/Layout` ve `DataModel` farkı | 0 | Bir şablon raporun Desktop açılmadan incelenmesi |
| 2026-10-26 | Parent-child hiyerarşi: `PATH`, `PATHITEM`, birleşik anahtar | 7 | Çok firmalı mizanda father/child hesap planının düzleştirilmesi |
| 2026-10-26 | Devir bakiyesi: `VAR` ile seçili dönemi saklamak, `REMOVEFILTERS` | 8 | Mizanda dönem öncesi bakiye |
| 2026-10-26 | Rapor teması (theme JSON) ve ölçüye bağlı renk (renk kodu döndüren ölçü) | 9 | Kurumsal renklerle mizan ekranının yeniden tasarımı |
| 2026-10-26 | Bağlantısız tablo + `SELECTEDVALUE` + `ISINSCOPE` ile seviye filtresi | 8 | Mizan matrisini seçilen hesap seviyesine kadar göstermek |
| 2026-10-26 | Köprü tablo, iki yönlü ilişki; DAX hesaplanmış tablo + ilişki → döngüsel bağımlılık, kaynakta üretmek | 7 | Matriste yalnız seçilen seviyenin hesaplarını göstermek; Desktop "circular dependency" hatası |
| 2026-10-26 | Alan parametresi (field parameter, `NAMEOF`): satır alanlarını kullanıcının seçmesi | 9 | Seviye filtresiyle hem düz liste hem ağaç |
| 2026-10-26 | PowerShell 5.1'de BOM'suz UTF-8 betiğin ANSI okunması (Türkçe karakter bozulması) | 13 | Rapor dosyasını düzenleyen betikte "Adı" → "AdÄ±" |
| 2026-10-30 | Power Query parametresi; izinli liste + yer tutucu ile SQL enjeksiyonunu önlemek; parametre ile "hepsini yükle + dilimleyici" farkı | 6 | Bir satış kâr/zarar raporuna şirket parametresi |
| 2026-10-30 | Görselde kayıtlı durum (slicer'da sabit kalan tarih aralığı) | 9 | Rapor her açılışta aynı ayı gösteriyordu |
| 2026-10-30 | Tarih tablosu işaretleme; otomatik tarih/saat; hesaplanmış tablonun iki kaynaktan aralık alması | 7 | Model düzeni |
| 2026-10-30 | Veri değişince bozulan rapor: aylık kırılımla muhasebe kapanış kayıtlarını bulmak | 11 | Maliyet hesabının kapanmış aylarda 0 görünmesi |
| 2026-11-03 | M fonksiyonu + `Table.Combine` ile çok şirketli yükleme; boyut tablosu (`Firma`) + ilişki ile dilimleyicinin iki olgu tablosunu birden filtrelemesi; `SUMX(VALUES(...))` ile şirket başına hesap | 6, 7, 8 | Rapora firma dilimleyicisi |
| 2026-11-03 | Belirti ile nedeni ayırmak: yorum satırına alınmış bir SQL koşulunun, "muhasebe değişti" diye yanlış teşhis edilmesi; veriyi ve git geçmişini birlikte kontrol etmek | 11 | Kapanış kayıtlarının maliyeti sıfırlaması |
| 2026-11-03 | Power Query formula firewall: veri kaynağına giden adım başka bir sorgunun veri kaynağı sonucuna dayanamaz; eksik alanı silmek yerine `NULL` getirmek | 6 | İkinci şirkette eksik kullanıcı alanları |
| 2026-11-03 | "Kolon yok" ile "kolon belirsiz" hatasının farkı; kolonu tablo kısaltmasıyla yazmak; sistem kataloğundan eksik alanları bir kerede bulmak; eski/yeni sorguyu aynı anda çalıştırıp karşılaştırmak | 3, 11 | İkinci şirkette ilk yenileme |
| 2026-10-27 | Tablo görselinde satır kimliği (tanecik) | 7 | Bir bileşen tablosunda aynı kalemin farklı emirlerden gelip çift kayıt gibi görünmesi |
| 2026-11-03 | Filtre mi yeniden kurma mı; köprü tablo; dinamik M parametresi | 6, 7 | Ürün ağacında ara mamul seçince ağacın oradan başlaması |
| 2026-11-03 | `COALESCE` veri tipi önceliği | 4 | Aynı view'ın bir şirkette metni sayıya çevirmeye çalışıp hata vermesi |
| 2026-11-11 | Kur çevrimi: günlük kur tablosu, kur yönü, işlem günü kuru / rapor tarihi kuru farkı; Formula.Firewall | 6, 8 | Bir ERP demo raporuna para birimi seçici |
| 2026-11-11 | "Gösterilen kayıt" deseni (seçim yoksa varsayılan), hesaplanmış ayar tablosu, detaya git | 8, 9 | Cari ekstre ve muhatap kartının boş açılmaması |
| 2026-11-11 | ABC (Pareto) sınıfı, `ALLSELECTED`, analiz tarihine göre segment | 8 | Müşteri analizi sayfası |
| 2026-11-11 | Deterministik sahte veri (`HASHBYTES`) | 5 | Boş ERP modülleri için demo verisi |
| 2026-11-12 | ERP rapor prosedürünün parametrelerini modele dağıtmak (dilimleyici / ölçü / seviye / taşınmaz) | 6, 7, 8 | 21 parametreli bir mizan prosedüründen üç mekanizmanın taşınması |
| 2026-11-12 | Bağlantısız mod tablosu + `SWITCH`: ölçünün hangi kaynak sütunu toplayacağını kullanıcı seçer | 8 | Yerel / sistem / işlem para birimi seçicisi |
| 2026-11-12 | ERP'nin önceden çevirdiği para birimi kolonları; işlem PB'de "borç = alacak" değişmezinin geçersizliği | 6, 11 | Karma para birimli fiş ve eksik döviz tutarı |
| 2026-11-24 | Aralık parametresi: iki bağımsız tablo + `CALCULATE`/`KEEPFILTERS`; metin sıralamasının sayısal sezgiden farkı | 8 | Mizanda "şu hesaptan şu hesaba" seçimi |
| 2026-11-24 | Ayraç seçimini veriye bakarak yapmak (Excel'de metni sütunlara bölme) | 11 | Hesap adlarındaki `-` yüzünden ayrıştırmanın bozulması |
| 2026-11-24 | JSON yamasında iç dizinin düzleşmesi; "geçerli JSON" ile "doğru yapı" farkı; yazmadan önce yapı kontrolü ve yedek | 2, 13 | Rapor dosyasının bozulup yedekten geri alınması |

## Pekiştirilmesi gereken konular

Henüz yok.

## Çözülen alıştırmalar

| Tarih | Alıştırma | Sonuç | Not |
|---|---|---|---|
| — | — | — | — |

## Önerilen sonraki konu

[ROADMAP.md → Önerilen yol](ROADMAP.md#önerilen-yol-seviye-tespitine-göre) sırasıyla. 2026-10-23 itibarıyla 13 ders, 13 alıştırma seti ve 3 proje rotası yazıldı; hiçbiri henüz çalışılmadı.

1. **Kod ile Power BI akışı** (adım 1): büyük resim, 15 dakika okuma + düşünme alıştırması.
2. **SQL bilenler için programlama** (adım 2): ilk kez `node` ile kod çalıştırma.
3. **Koşul sırası** (adım 3): SQL `CASE WHEN`'den JavaScript ve DAX'a; gerçek bir rapor hatasının nedeni.
