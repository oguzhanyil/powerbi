# İnceleme: Muhatap analizi, kur çevrimi, deterministik sahte veri (2026-11-11 / 12)

**Yeni içerik:** dersler [abc-pareto-ve-segment](../power-bi/abc-pareto-ve-segment.md), [gosterilen-kayit-deseni](../power-bi/gosterilen-kayit-deseni.md), [kur-cevrimi](../power-bi/kur-cevrimi.md), [deterministik-sahte-veri](../sql/deterministik-sahte-veri.md); 4 örnek, 4 alıştırma + çözüm, rota [sap-b1-demo-raporu](../projects/sap-b1-demo-raporu.md); dizinler ve PROGRESS ("anlatıldı" satırları).

**Bağlam:** ERP demo raporuna para birimi seçici ve Muhataplar modülü (müşteri analizi, muhatap kartı, aktiviteler) eklendi.

## Teknik iddialar ve doğrulama

| İddia | Nasıl doğrulandı |
|---|---|
| "Önceki pay" ile ABC; `>=` sınırdaki müşteriyi kaydırır | `abc-pareto.dax` Desktop'ta çalıştırıldı (Begonya A / hatalıda B) |
| Segment analiz tarihine göre değişir | Aynı örnek 30.06 ve 31.12 için çalıştırıldı (alıştırma 2 çözümü) |
| Gerçek raporda ABC ve segment toplamları müşteri sayısına ve net satışa eşit | Demo modelinde DAX sorgusu (`Demo/tools/dogrulama.dax` 15) |
| Seçim boyutta sorulmalı; olguda sorulursa her satır "tek değer" | `gosterilen-kayit.dax` çalıştırıldı (`KartHatali` her satırda dolu) |
| Varsayılan ölçüde filtreler kaldırılmadan hesaplanırsa her satırda o satırın kaydı olur | Örneğin ilk hâlinde gözlendi, `REMOVEFILTERS` ile düzeltildi; derse "sık hata" olarak yazıldı |
| Çoklu seçimde varsayılana düşme ve düzeltmesi | Alıştırma 1 çözümünün iki varyantı çalıştırıldı |
| Detaya git için `howCreated: Drillthrough` filtresi + `pageBinding` | Depodaki bir raporun Desktop'ın kaydettiği sayfası ve sayfa şeması 2.0.0 (`pageBinding` tanımı). Demo raporunda TMDL/PBIR üretildi; sayfanın Desktop'ta detaya git ile açılması **kullanıcı tarafından henüz denenmedi** |
| Boşluk doldurma, kur yönü, tarihsel / değerleme farkı, gün gün çevirmenin aynı sonucu vermesi | `kur-cevrimi.js` ve alıştırma 2 çözümü `node` ile çalıştırıldı |
| Kendi kuruyla hesaplanan sistem para birimi tutarı ERP'ninkiyle %99,5 satırda örtüşür; sapanlar kaynak veri hatası | Demo modelinde DAX + SQL karşılaştırması (sayılar learn'e yazılmadı) |
| `HASHBYTES` tekrar çalıştırmada aynı, `NEWID()` farklı | `deterministik-sahte-veri.sql` ve alıştırma 2 çözümü LocalDB'de çalıştırıldı |
| Hesaplanmış kolon kendisine göre sıralanan kolonu kaynak alırsa döngü | Rotada tuzak olarak anıldı; tasarımda önlendi, hatanın kendisi **gözlenmedi** |

## Gizlilik taraması

README'deki üç tarama komutu yeni 17 dosyada çalıştırıldı, ayrıca demo verisindeki maskeli müşteri adları ve hesap kodu biçimi arandı. Firma adı, IP ve kod/ad bulgusu yok. Tek bulgu: örnek SQL'in başındaki genel yerel veritabanı çalıştırma komutu (`(localdb)\MSSQLLocalDB`), örnekler README'sindeki komutla aynı ve firma bilgisi değil. Örneklerdeki müşteri adları (Akasya, Begonya…) ve tutarlar uydurma. Demo raporundaki maskeli adlar, hesap/muhatap kodları, veritabanı adı ve gerçek tutarlar learn'e yazılmadı. Rota yalnız depo içi `Demo/` dosyalarına bağlantı veriyor.

## Açık kalanlar

- Detaya git sayfasının Desktop'ta kullanıcıyla denenmesi.
- PROGRESS'e yalnız "anlatıldı" satırları eklendi; alıştırmalar henüz çözülmedi.
