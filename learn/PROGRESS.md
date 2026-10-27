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
| 2026-10-27 | Tablo görselinde satır kimliği (tanecik) | 7 | Bir bileşen tablosunda aynı kalemin farklı emirlerden gelip çift kayıt gibi görünmesi |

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
