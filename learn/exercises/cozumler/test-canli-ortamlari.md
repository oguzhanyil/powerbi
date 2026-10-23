# Çözümler: Test ve canlı ortamları

Önce kendin dene: [../test-canli-ortamlari.md](../test-canli-ortamlari.md)

## Alıştırma 1

| | Tür | Nerede |
|---|---|---|
| a. Sunucu adı | yapılandırma | `environments.json` / Power Query parametresi `SqlServer` |
| b. DAX ölçüsü | kod | model (TMDL) |
| c. Şifre | **gizli bilgi** (yapılandırmanın özel hâli) | **Hiçbir dosyada değil**: ortam değişkeni, çalışırken sor ya da Power BI'ın kimlik bilgisi deposu |
| d. View `SELECT`'i | kod | `sql/views/*.sql` |
| e. Hangi ortam canlı | yapılandırma | `environments.json` → `"production": true` |
| f. Kart rengi | kod | rapor (PBIR) / üretim betiğindeki renk paleti |

Ayırt edici soru: **"Test kopyasında farklı mı olmalı?"** Evet → yapılandırma. Hayır → kod.

## Alıştırma 2

Doğru sıra: **8 → 2 → 5 → 3 → 6 → 1 → 7 → 9**

| Adım | Neden bu sırada |
|---|---|
| 8 | Test kopyası yoksa önce o |
| 2 | SQL değişikliği önce **dosyada** |
| 5 | Test veritabanına dağıt (önce `-WhatIf`); test raporu yeni kolonu ancak o zaman görür |
| 3 | Raporu test kopyasında geliştir |
| 6 | Bitince canlı rapor dosyalarına aktar |
| 1 | Canlı raporu aç, kontrol et, commit et |
| 7 | Canlı veritabanına dağıt. **Yayımlamadan önce**: yoksa yayımlanan rapor olmayan kolonu arar |
| 9 | Yayımla |

**Fazladan adım: 4.** Veritabanında elle `ALTER` yapmak, dosyadaki kodla veritabanındaki kodun ayrışmasına yol açar. Bir sonraki dağıtım elle yapılanı ezer ya da elle yapılan hiçbir yerde kayıtlı kalmaz. Projenin kuralı: "SQL değişikliği önce `.sql` dosyasında yapılır, commit edilir, sonra deploy edilir."

Tartışılabilir nokta: 7 ile 1'in sırası. Canlı SQL'i rapor aktarımından önce dağıtmak da olur; önemli olan yayımdan önce ikisinin de tamam olması ve view değişikliğinin **geriye uyumlu** olması (kolon eklemek eski raporu bozmaz, kolon silmek bozar).
