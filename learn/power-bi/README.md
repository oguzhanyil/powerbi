# power-bi — Power Query, DAX, modelleme ve PBIP

Power BI'ın dört katmanı: veriyi getiren **Power Query (M)**, tabloları bağlayan **veri modeli**, hesap yapan **DAX** ve gösteren **rapor (PBIR)**. Ayrıca projelerin metin dosyası olarak saklanması (PBIP, TMDL).

Bu depoda raporlar arayüzden çok **kodla** değiştirilir. Genel akış: [architecture/kod-ile-power-bi-is-akisi.md](../architecture/kod-ile-power-bi-is-akisi.md).

DAX örnekleri `DEFINE TABLE` / `DATATABLE` ile kendi verisini üreten sorgular olarak yazılır; herhangi bir Power BI Desktop dosyasının DAX sorgu görünümünde çalıştırılabilir.

## Dersler

| Ders | ROADMAP | Durum |
|---|---|---|
| [pbip-tmdl-pbir.md](pbip-tmdl-pbir.md): rapor neden metin dosyası; TMDL ve PBIR okumak | 0, 2 | yazıldı |
| [dax-filtre-baglami.md](dax-filtre-baglami.md): `CALCULATE`, `REMOVEFILTERS`, genişletilmiş tablo | 8 | yazıldı |
| [parent-child-hiyerarsi.md](parent-child-hiyerarsi.md): father/child hesap planından mizan; `PATH`, `PATHITEM`, birleşik anahtar | 7, 8 | yazıldı (DAX kısmı Desktop'ta doğrulanmadı) |
| [tablo-satir-kimligi.md](tablo-satir-kimligi.md): tablo görseli görünen kolonlarla gruplar; "çift kayıt" teşhisi | 7 | yazıldı |
| [power-query-parametre.md](power-query-parametre.md): parametre, izinli liste, yer tutucu; parametre mi hepsini yükle mi | 6 | yazıldı (M yenilemesi doğrulanmadı) |
| [filtre-mi-yeniden-kurma.md](filtre-mi-yeniden-kurma.md): filtre ile parametreyle yeniden hesaplama farkı; köprü tablo; dinamik M parametresi | 6, 7 | yazıldı |
| [abc-pareto-ve-segment.md](abc-pareto-ve-segment.md): ABC sınıfı ("kendisinden büyüklerin payı"), `ALLSELECTED`, sınırları tabloda tutulan dinamik segment | 8 | yazıldı |
| [gosterilen-kayit-deseni.md](gosterilen-kayit-deseni.md): seçim yoksa varsayılan kayıt, boş satır gizleme, detaya git (drillthrough) | 8, 9 | yazıldı (detaya git Desktop'ta kullanıcıyla denenmedi) |
| [kur-cevrimi.md](kur-cevrimi.md): günlük kur tablosu, kur yönü, işlem günü kuru ile rapor tarihi kuru; §11 ERP tutarı zaten çevirmişse | 6, 8 | yazıldı |
| [erp-proseduru-modele-tasimak.md](erp-proseduru-modele-tasimak.md): rapor prosedürünün parametrelerini dilimleyici / ölçü / seviye diye dağıtmak; bağlantısız mod tablosu | 6, 7, 8 | yazıldı (model tarafı Desktop'ta doğrulanmadı) |
| `power-query-temelleri.md` | 6 | planlandı |
| `import-directquery.md` | 6 | planlandı |
| `veri-modelleme.md`: yıldız şema, ilişkiler, tarih tablosu | 7 | planlandı |
| `hesaplanmis-sutun-ve-olcu.md` | 7 | planlandı |
| `baslik-tablosu-matris-deseni.md` | 9 | planlandı (şimdilik: [satış kâr/zarar rotası §4](../projects/satis-kar-zarar-raporu.md#4-desen-başlık-tablosu--switch-ölçüsü)) |
