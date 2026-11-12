# sql — SQL ve ilişkisel veri

Sorgu yazımı, ilişkisel veri mantığı, veri tabanı nesneleri ve SQL lehçeleri. Depoda iki lehçe kullanılıyor: **T-SQL** (SQL Server) ve **HANA SQL**. Ortak konular tek derste anlatılır; farklar ayrıca belirtilir.

Seviye tespitinde SQL bilgin "iyi" olarak beyan edildi. Bu klasörde temel dersler yazılmadı; SQL, programlama derslerinde **köprü** olarak kullanılıyor ([sql-bilenler-icin-programlama.md](../programming/sql-bilenler-icin-programlama.md)). Aşağıdaki konular gerektiğinde kısa kontrol alıştırmasıyla doğrulanır.

Örnek sorgular uydurma veriyle yazılır (`VALUES` veya geçici tablo) ve yalnızca yerel veritabanında (LocalDB) denenir, canlı veritabanında asla.

## Dersler

| Ders | ROADMAP | Durum |
|---|---|---|
| [coalesce-tip-onceligi.md](coalesce-tip-onceligi.md): `COALESCE` / `ISNULL` sonuç tipi; aynı view'ın bir şirkette patlaması | 4 | yazıldı |
| [deterministik-sahte-veri.md](deterministik-sahte-veri.md): `HASHBYTES` ile tekrarlanabilir "rastgele" veri | 5 | yazıldı |
| `belge-baslik-satir-deseni.md`: ERP belge yapısı | 4 | planlandı |
| `view-fonksiyon-prosedur.md`: buyurgan SQL (`DECLARE`, `WHILE`, tablo değişkeni), transaction | 5 | planlandı (şimdilik: [üretim takip rotası §4.2](../projects/uretim-takip-raporu.md#42-zincir-nasıl-kuruluyor-sql-fonksiyonu-graf-dolaşma)) |
| `sql-lehceleri.md`: T-SQL ve HANA farkları | 5 | planlandı |

Örnek: [examples/kosul-sirasi.sql](../examples/kosul-sirasi.sql). Alıştırma: [exercises/idempotency.md](../exercises/idempotency.md) (alıştırma 2, `MERGE`).
