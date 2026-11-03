# İnceleme: filtre mi yeniden kurma mı; COALESCE tip önceliği (2026-11-03)

**Yeni içerik:** [power-bi/filtre-mi-yeniden-kurma.md](../power-bi/filtre-mi-yeniden-kurma.md), [sql/coalesce-tip-onceligi.md](../sql/coalesce-tip-onceligi.md), örnekleri, alıştırmaları ve çözümleri; [projects/uretim-takip-raporu.md §7](../projects/uretim-takip-raporu.md).

## Teknik iddialar ve doğrulama

| İddia | Nasıl doğrulandı |
|---|---|
| Filtre 1. seviyeyi değiştirmez, yeniden kurma değiştirir | JS örneği çalıştırıldı; gerçek projede filtre sürümü kullanıcıya gösterildi, kullanıcı "üst kalemi görmeyelim" dedi |
| Parametre boşken yeni fonksiyon eski sonucu verir | Test DB: 4.601 dal, köprü 50.456 satır, değişmedi |
| Köprü tablo tek çalıştırmayla tutarlı | Test DB: iki yönlü `EXCEPT` = 0 / 0 |
| YM kökü süresi | Test 1,5-2,3 sn, canlı ~0,5 sn (SQL ölçümü; Power BI uçtan uca süre ölçülmedi) |
| Drillthrough için kaynak görselde drillthrough alanı olmalı | Microsoft belgesi ("The field must exist in both the source visual and the drillthrough filter well"). Birden fazla alanın hepsinin gerekip gerekmediği belgede açık değil; derste iddia edilmedi |
| COALESCE sonuç tipi en yüksek öncelikli tip; ISNULL ilk argüman | LocalDB'de örnek ve alıştırma çözümü çalıştırıldı |
| Power BI'ın DirectQuery tablosundaki sütuna parametre bağlamayı kabul etmesi | **Doğrulanmadı**: kullanıcının Desktop testi bekleniyor |

## Gizlilik taraması

Örnek veriler uydurma (U, A, B, H1, H2; "Ayse Kaya", kod 3 / 7). Firma, kalem kodu, sunucu, veritabanı, kişi adı yok. Projede geçen gerçek kişi adı derse alınmadı ("<ad>" yazıldı). Depo içi dosya bağlantıları firma klasör adını içeriyor (kurala uygun istisna).
