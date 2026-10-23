# 2026-10-23 — Proje bazlı ilk içerik

Depodaki üç proje (SQL katmanlı üretim takip raporu, yönetici panosu, satış kâr/zarar raporu) ve betikleri incelenerek 13 ders, 7 örnek, 13 alıştırma seti (çözümleriyle) ve 3 proje rotası yazıldı.

## Doğruluk

| İçerik | Durum | Yöntem |
|---|---|---|
| `examples/*.js` (4 dosya) | doğrulandı | `node` (v24) ile çalıştırıldı; çıktılar derslerde aynen kullanıldı |
| `examples/kosul-sirasi.sql` | doğrulandı | LocalDB'de çalıştırıldı; JS örneğiyle aynı sonuç |
| `examples/ornek-dagitim.ps1` | doğrulandı | Windows PowerShell 5.1; 5 durum: `-WhatIf`, TEST, CANLI `-Force`, geçersiz ortam, CANLI'da yanlış onay |
| `examples/dax-filtre-baglami.dax` | doğrulandı | Power BI Desktop'ta (ADOMD ile yerel porttan) çalıştırıldı: hatalı dağıtım toplamı 1.100, doğru 100 |
| Alıştırma çözümleri: kosul-sirasi, sql-bilenler, node-json-yama, veri-ile-kod-uretmek, idempotency, powershell-temelleri, dax-filtre-baglami, toplam-mutabakati (alıştırma 3) | doğrulandı | Çözüm kodları ilgili örneğin üzerine eklenip çalıştırıldı (JS: node, SQL: LocalDB, DAX: Desktop) |
| Alıştırma çözümleri: is-kurali-nerede, test-canli-ortamlari, git-temelleri, kod-ile-power-bi, pbip-tmdl-pbir (1-2), toplam-mutabakati (1-2) | kısmen | Düşünme/okuma soruları; iddialar depodaki dosyalarla karşılaştırıldı (ör. slicer dosyası sayısı, `tasklist` kontrolünün hangi betikte olduğu) |
| `pbip-tmdl-pbir.md` değer biçimleri (`D`, `L`, `'metin'`, `datetime'…'`) | doğrulandı | Depodaki tüm `visual.json` dosyaları taranarak sayıldı |
| `sql-bilenler…md`: JavaScript `null <= 0 → true` vb. | doğrulandı | `node -e` ile denendi |
| `powershell-temelleri` alıştırma 3: `sqlcmd` `-b` davranışı | doğrulandı | LocalDB'de `SELECT 1/0`: `-b` yokken çıkış kodu 0, varken 1 |
| `test-canli-ortamlari.md` akışı | doğrulanmadı (çalıştırılmadı) | Test kopyası ve dağıtım betikleri bu incelemede çalıştırılmadı; akış betiklerin kodundan çıkarıldı |
| `is-kurali-nerede.md` "hangisi seçilmeli" bölümü | değerlendirme | Genel kabul görmüş uygulamaya dayanır, ölçümle doğrulanmadı |
| Proje rotalarındaki sayılar (görsel 161, kart 38, yama 13, tablo 6) | doğrulandı | Dosyalar sayıldı |

### İnceleme sırasında düzeltilen hatalar

| Bulgu | Düzeltme |
|---|---|
| Yama örneği, örnek modelde olmayan bir kolona (`Satis[Tur]`) başvuran ölçü ekliyordu | Örnek TMDL'e `Tur` kolonu eklendi |
| Veri-ile-kod alıştırma 1: çözümde 33 satır yazıyordu, gerçek çıktı 34 | Çözüm düzeltildi |
| PowerShell alıştırma 3: "hep ok yazar" iddiası yanlıştı; atama nedeniyle hep `else` dalı çalışıyor | Alıştırma ve çözüm yeniden yazıldı, davranış çalıştırılarak doğrulandı |
| Kod-ile-Power-BI çözümü: "projedeki Node.js betiklerinde Desktop kontrolü yok" fazla genelleme | "Üretim betiğinde var, yamalarda yok" diye düzeltildi |
| `idempotency.md`'de iki tane "3." başlık vardı | Başlık ve bağlantılar düzeltildi |
| Rotalarda tahmini sayılar ("~170 görsel", "yaklaşık 30 kart") | Gerçek sayılarla değiştirildi |

## Gizlilik taraması

[README](README.md#gizlilik-taraması) komutları + ek desenler (ortam/veritabanı adları, ERP tablo adları, hesap/müşteri kodları, marka adları, büyük tutar kalıbı).

| Tarama | Bulgu | Değerlendirme |
|---|---|---|
| Firma adları | 22 satır | Hepsi depo içi dosya yolu, `git` komutu içindeki klasör adı ya da rota başlığındaki klasör bağlantısı: kurallardaki istisna |
| IP adresi | 0 | — |
| Bağlantı bilgisi | 2 | Yer tutucu (`SERVERNODE=<ip>`) ve ortam değişkeni adı (`SQLCMDPASSWORD`): gerçek değer yok |
| Marka, ürün, müşteri adı; tutar | 0 | — |

Yazım sırasında yakalanıp temizlenenler: bir derste gerçek tutar ("milyar TL"), gerçek kâr oranları, gerçek satır sayısı ve dağıtım oranı, gerçek ortam/veritabanı adları, bir rapor başlığından parça. Hepsi uydurma ya da genel ifadeyle değiştirildi.

## Açık kalanlar

- `planlandı` durumundaki dersler (Power Query, veri modelleme, hesaplanmış sütun/ölçü, başlık tablosu deseni, satır patlaması, SQL lehçeleri, hata mesajı okuma, kaçış karakterleri) henüz yazılmadı.
- Markdown içi başlık bağlantılarının (`#…`) GitHub'da doğru çalıştığı doğrulanmadı; dosya bağlantıları doğrulandı.
- Mermaid diyagramlarının GitHub'da çizildiği doğrulanmadı (söz dizimi elle kontrol edildi).
