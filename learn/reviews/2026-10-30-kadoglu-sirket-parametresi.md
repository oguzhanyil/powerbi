# 2026-10-30 — Kadoğlu teknik düzeltmeler, şirket parametresi

## Doğruluk

| İçerik | Durum | Yöntem |
|---|---|---|
| `examples/sema-parametre.js` | doğrulandı | `node` ile çalıştırıldı; 4 girdi (2 geçerli, 1 liste dışı, 1 enjeksiyon denemesi) |
| Alıştırma 1 çözümü | doğrulandı | Örneğin kopyası `FIRMA_D` ile çalıştırıldı |
| Alıştırma 2-3 çözümleri | değerlendirme | İş kuralı / tasarım soruları |
| `power-query-parametre.md` M kodu | kısmen | Aynı kod gerçek raporda Desktop'ta hatasız yüklendi (TOM: tüm nesneler `Ready`), ama veri yenileme yapılamadı: bu makineden HANA'ya ODBC bağlantısı kurulamıyor ("error while parsing protocol"). M ifadesinin çalışması **doğrulanmadı**. |
| İki yaklaşımın karşılaştırması (§7) | doğrulandı / değerlendirme | "Hepsini yükle" yaklaşımı depodaki çok şirketli mizan modelinden (`FirmaListesi`) okundu; seçim kuralı bir değerlendirmedir |
| Rotadaki "aylık kapanış" bulgusu | doğrulandı | Rapordaki önbellek verisiyle DAX sorgusu: Mart 2025–Ağustos 2026 her ayın 620 bakiyesi 0, her ay sonunda o ayı sıfırlayan tek büyük kayıt. Kaydın türü (hangi işlem) veritabanında **doğrulanmadı**. |

## Gizlilik taraması

Ders, örnek ve alıştırmalarda şirket adı yerine `SIRKET_A/B`, `FIRMA_A/B/C/D` kullanıldı. Rotada tutar yok; "620" hesap kodu rotada geçiyor (genel muhasebe planı kodu; daha önceki derslerde de "maliyet hesabı" olarak anıldı). Müşteri kodu yazılmadı (`<bir müşteri kodu>`).

## Açık kalanlar

- Parametreyle her iki şirkette yenileme: kullanıcı Desktop'ta yapacak.
- Aylık kapanış kayıtlarının yevmiye sorgusundan dışlanması: kayıt türü veritabanında belirlenince.
