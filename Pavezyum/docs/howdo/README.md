# Üretim Tarihçe Raporu — Dokümanlar

| Doküman | Kimin için | İçerik |
|---|---|---|
| [01 — Teknik doküman](01-teknik-dokuman.md) | Geliştirme / bakım ekibi | Mimari, proje yapısı, SQL katmanı ve zincir algoritması, Power BI yöntemleri ve nedenleri, dağıtım, işletim, bilinen sınırlar |
| [02 — Süreç dokümanı](02-surec-dokumani.md) | Üretim, kalite, planlama; SAP danışmanları | SAP sürecinin parti ağacına dönüşmesi, gerçek veriyle örnek ağaç (PVT.Pr67. · 20261012), demontaj, ölçü kontrol, veride tespit edilen durumlar |
| [03 — Kullanıcı kılavuzu](03-son-kullanici-kilavuzu.md) | Raporu kullanan ekipler | Raporun amacı, ekranlar, adım adım kullanım, sütunların anlamı, SSS |
| [04 — Yönetici Paneli: kaynaklar ve kolonlar](04-yonetici-paneli.md) | Yönetici Paneli kullanıcıları | Her sayfanın SAP belgesi, hesaplama kuralları (açık tutar, gecikme, kullanılabilir, eksik), kolon açıklamaları |
| [05 — Eğitim: kod ile rapor](05-egitim-kodla-rapor.md) | JS / Node bilmeyen, yöntemi öğrenecek kişi | PBIP dosya yapısı, okumak için temel JavaScript, örnek raporu (`egitim/ornek-rapor.js`) üretme, alıştırmalar, Desktop'tan ayar öğrenme yöntemi, kurallar |

## Kullanılan diyagram teknikleri

| Teknik | Nerede |
|---|---|
| Architecture Diagram | 01 §2 — SAP tabloları, rpt nesneleri, gateway, Power BI |
| Component Diagram | 01 §3 — repo bileşenleri ve bağımlılıkları |
| Flow Diagram | 01 §4.2 ağacı kurma · 02 §1.1 üretim/kalite akışı · 03 §3 kullanım akışı |
| Decision Tree | 01 §4.1 başlangıç partisi, §4.4 parti tipi · 02 §1.3, §4.2, §4.3 |
| State Diagram | 01 §4.3 düğüm durumları · 02 §1.2 üretim emri ve parti |
| Sequence Diagram | 01 §5.1 seçimden ekrana |
| Data Flow Diagram | 01 §5.2 verinin kaynaktan rapora yolu |

Diyagramlar Mermaid ile yazıldı; GitHub/Azure DevOps ve VS Code (Markdown Preview Mermaid Support) doğrudan gösterir.
PDF sürümleri `pdf/` klasöründe; doküman değişince yeniden üretmek için: `cd tools/docs-pdf && npm install && node build.mjs`.
Örneklerdeki sayılar 20.10.2026 tarihli PAV-CANLI verisinden alınmıştır.
