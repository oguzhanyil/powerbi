# 2026-10-26 — Parent-child hiyerarşi dersi ve dinamik finans rotası

Çok firmalı bir mizan raporu (father/child hesap planı) yazılırken 1 ders, 1 örnek, 1 alıştırma seti (çözümüyle) ve 1 proje rotası eklendi.

## Doğruluk

| Dosya | Doğruluk | Yöntem | Sonuç |
|---|---|---|---|
| examples/parent-child-yol.ps1 | doğrulandı | Windows PowerShell 5.1 ile çalıştırıldı; dersteki §6 tabloları bu çıktıdan alındı | İlk sürümde uydurma verinin bir firması dengesizdi (870 ≠ 820); kontrol satırı bunu yakaladı, veri düzeltildi, tekrar çalıştırıldı: 870 = 870 |
| exercises/cozumler/parent-child-hiyerarsi.md — alıştırma 2 | doğrulandı | Çözüm kodu geçici bir `-deneme` kopyasında çalıştırıldı; çıktı çözüme aynen yazıldı | Kopya silindi |
| alıştırma 1 ve 3 (hesap) | kısmen | Elle hesaplandı; örnek betiğin mantığıyla tutarlı | DAX ile çalıştırılmadı |
| power-bi/parent-child-hiyerarsi.md — DAX (`PATH`, `PATHITEM`, `LOOKUPVALUE`, devir ölçüsü) | **doğrulanmadı** | Bu makinede Desktop'a sorgu atılamadı (rapor henüz Desktop'ta açılmadı) | Gerçek modelde aynı DAX var; Desktop'ta açılıp yenilendiğinde doğrulanacak |
| §8 SQL kontrolleri (yetim üst hesap, kayıt seviyesi) | doğrulandı | Aynı sorgular gerçek veritabanında çalıştırıldı (sonuçlar firma klasöründe, burada yok) | — |
| "`PATH` anahtarında `\|` olursa seviyeler kayar" | kısmen | PowerShell'de `-split` ile gösterildi; DAX'ta denenmedi | `PATH`'in `\|` ayıracı Microsoft belgelerinden |

## Gizlilik taraması

[README](README.md#gizlilik-taraması) komutları yeni dosyalar üzerinde çalıştırıldı. Ek olarak şirket veritabanı adları, bağlantı bilgisi ve ERP tablo/sütun adları da tarandı.

| Tarama | Bulgu | Değerlendirme |
|---|---|---|
| Firma adları | 1 | Rotadaki proje klasörü bağlantısı: kurallardaki istisna |
| IP adresi | 0 | — |
| Bağlantı bilgisi | 2 | `System.Collections.Generic.List`: sınıf adı, yanlış alarm |
| Şirket veritabanı / ERP tablo adları | 0 | Derste bir ERP tablo ve sütun adı geçiyordu; genel ifadeye çevrildi |

## Ek (aynı gün): rota §5 tasarım bölümü

`projects/dinamik-finans.md` dosyasına tema dosyası ve ölçüye bağlı renk bölümü eklendi. Bölümdeki iddialar (tema yapısı, `dataViewWildcard` ile renk) depodaki dosyalarla karşılaştırıldı. Ölçüye bağlı renk deseni depodaki başka bir raporda zaten çalışıyor. Bu projedeki görünüm henüz Desktop'ta görülmedi. Gizlilik: bölümde firma adı ve veri yok.

## Açık kalanlar

- Dersteki DAX ifadeleri ve devir ölçüsünün davranışı Desktop'ta doğrulanacak.
- Alıştırma 3'teki "sık yanlış" notu (`REMOVEFILTERS` olmadan sonucun tarih tablosu işaretine bağlı olması) denenmedi; bilinen DAX davranışına dayanıyor.
