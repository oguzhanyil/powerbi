# projects — Proje bazlı öğrenme rotaları

Her proje için bir **okuma ve deneme rotası**: projenin mimarisi, hangi dosyanın ne işe yaradığı, kodu hangi sırayla okuyacağın ve her parçanın hangi `learn/` dersine karşılık geldiği.

Dersler (`programming/`, `power-bi/`, …) kavramı **uydurma veriyle** öğretir. Rotalar ise o kavramın **gerçek projede nerede ve nasıl** kullanıldığını gösterir. İkisi birlikte okunur: önce ders, sonra rotada gerçek dosya.

Gizlilik: rotalar yalnız depo içi dosyalara **bağlantı** verir; sunucu, veritabanı, müşteri adları ve tutarlar rotaya yazılmaz.

## Rotalar

| Rota | Proje türü | Öne çıkan konular |
|---|---|---|
| [uretim-takip-raporu.md](uretim-takip-raporu.md) | SQL katmanlı, DirectQuery, kodla üretilip yamalanan rapor | SQL view/prosedür/fonksiyon, graf dolaşma, Power Query parametresi, Node.js yamaları, PowerShell dağıtımı, test/canlı |
| [yonetici-panosu.md](yonetici-panosu.md) | Aynı SQL katmanından beslenen, tamamen kodla üretilmiş çok sayfalı pano | Veriden kod üretme, fabrika fonksiyonları, ölçü aileleri |
| [satis-kar-zarar-raporu.md](satis-kar-zarar-raporu.md) | İş kuralları DAX'ta, veri doğrudan ERP'den ODBC ile | DAX filtre bağlamı, kural sırası, başlık tablosu ile matris, doğrulama |
| [dinamik-finans.md](dinamik-finans.md) | Çok firmalı mizan; TMDL + PBIR elle yazıldı | Parent-child hiyerarşi (`PATH`), Power Query'de SQL üretmek, devir ölçüsü |
| [sap-b1-demo-raporu.md](sap-b1-demo-raporu.md) | Sahte veriyle, modül modül, tamamen tek betikten üretilen ERP raporu | Kur çevrimi, gösterilen kayıt / detaya git, ABC ve segment, deterministik sahte veri |

## Önerilen sıra

1. **Satış kâr/zarar raporu.** En küçük proje (6 tablo, 1 sayfa). Düzeltmelerini birlikte yaptık; DAX odaklı.
2. **Yönetici panosu.** Kodla rapor üretmenin en temiz örneği.
3. **Üretim takip raporu.** En büyük ve en çok teknoloji içeren proje. Diğer ikisinden sonra okunması daha kolay.
