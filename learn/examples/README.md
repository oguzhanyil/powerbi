# examples — Bağımsız, çalıştırılabilir örnekler

Derslerdeki kavramları gerçek projeden bağımsız gösteren küçük örnekler. Her örnek:

- **uydurma veriyle** çalışır (firma verisi yok),
- dosyanın başında **ne yaptığını ve nasıl çalıştırılacağını** yazar,
- bağlı olduğu dersi belirtir,
- depodaki dosyaları **değiştirmez** (yazma gerekiyorsa geçici klasörde çalışır).

## Nasıl çalıştırılır?

Depo kökünden:

| Tür | Çalıştırma |
|---|---|
| JavaScript (`.js`) | `node learn/examples/<dosya>.js` |
| PowerShell (`.ps1`) | `powershell -ExecutionPolicy Bypass -File learn\examples\<dosya>.ps1 …` |
| DAX (`.dax`) | Power BI Desktop → DAX sorgu görünümü → içeriği yapıştır → Çalıştır |
| SQL (`.sql`) | Yalnız yerel veritabanında: `sqlcmd -S "(localdb)\MSSQLLocalDB" -i learn\examples\<dosya>.sql` |

Alıştırma için örneği **`-deneme`** ekiyle kopyala (`kosul-sirasi-deneme.js`). Bu adla biten dosyalar `.gitignore` ile depoya girmez.

## Örnekler

| Dosya | Ne gösterir | Ders | Doğrulama |
|---|---|---|---|
| [sql-den-js.js](sql-den-js.js) | `WHERE`, `CASE`, `GROUP BY`, `LEFT JOIN`'in JavaScript karşılığı | [sql-bilenler-icin-programlama](../programming/sql-bilenler-icin-programlama.md) | çalıştırıldı |
| [kosul-sirasi.js](kosul-sirasi.js) | Yanlış/doğru kural sırası, kural başına sayım, ölü dal | [kosul-sirasi](../programming/kosul-sirasi-ilk-eslesen-kazanir.md) | çalıştırıldı |
| [kosul-sirasi.sql](kosul-sirasi.sql) | Aynısı `CASE WHEN` ile | aynı | LocalDB'de çalıştırıldı |
| [json-yama.js](json-yama.js) | `visual.json` ve TMDL yaması, iki kez çalıştırma | [node-json-oku-degistir-yaz](../programming/node-json-oku-degistir-yaz.md), [idempotency](../concepts/idempotency.md) | çalıştırıldı |
| [tmdl-uret.js](tmdl-uret.js) | Tablo tanımlarından TMDL üretme | [veri-ile-kod-uretmek](../programming/veri-ile-kod-uretmek.md) | çalıştırıldı |
| [ornek-dagitim.ps1](ornek-dagitim.ps1) | `param`, `-WhatIf`, canlı onayı, ilk hatada dur | [powershell-temelleri](../programming/powershell-temelleri.md) | 5 durumda çalıştırıldı |
| [dax-filtre-baglami.dax](dax-filtre-baglami.dax) | Filtreye uyan / uymayan oran, toplam kontrolü | [dax-filtre-baglami](../power-bi/dax-filtre-baglami.md) | Desktop'ta çalıştırıldı |
| [parent-child-yol.ps1](parent-child-yol.ps1) | Üst hesaptan yol (`PATH`), LV sütunları, seviyeli mizan, `\|` ayıracı tuzağı | [parent-child-hiyerarsi](../power-bi/parent-child-hiyerarsi.md) | çalıştırıldı (PowerShell 5.1) |
| [filtre-mi-yeniden-kurma.js](filtre-mi-yeniden-kurma.js) | Ağaçta filtre ile kökü değiştirerek yeniden kurma farkı | [filtre-mi-yeniden-kurma](../power-bi/filtre-mi-yeniden-kurma.md) | `node` ile çalıştırıldı |
| [coalesce-tip-onceligi.sql](coalesce-tip-onceligi.sql) | `COALESCE` tip önceliği hatası ve düzeltmesi, `ISNULL` farkı | [coalesce-tip-onceligi](../sql/coalesce-tip-onceligi.md) | LocalDB'de çalıştırıldı |
| [tablo-satir-kimligi.js](tablo-satir-kimligi.js) | Tablo görselinin görünen kolonlarla gruplamasının taklidi; kimlik kolonu etkisi | [tablo-satir-kimligi](../power-bi/tablo-satir-kimligi.md) | `node` ile çalıştırıldı |
| [sema-parametre.js](sema-parametre.js) | Parametreyi SQL metnine izinli liste + yer tutucuyla koymak; kontrolsüz birleştirmenin enjeksiyonu | [power-query-parametre](../power-bi/power-query-parametre.md) | `node` ile çalıştırıldı |
| [git-lfs-sonradan-kural.ps1](git-lfs-sonradan-kural.ps1) | LFS kuralı sonradan eklenince eski commit'in değişmemesi; push öncesi hatalı commit'in düzeltilmesi | [git-temelleri §6](../concepts/git-temelleri.md) | çalıştırıldı (PowerShell 5.1, git-lfs 3.2.0) |
| [abc-pareto.dax](abc-pareto.dax) | ABC sınıfı, `>` / `>=` sınır farkı, analiz tarihine göre segment | [abc-pareto-ve-segment](../power-bi/abc-pareto-ve-segment.md) | Desktop'ta çalıştırıldı |
| [gosterilen-kayit.dax](gosterilen-kayit.dax) | Seçim yoksa varsayılan kayıt; seçimin boyutta sorulması | [gosterilen-kayit-deseni](../power-bi/gosterilen-kayit-deseni.md) | Desktop'ta çalıştırıldı |
| [kur-cevrimi.js](kur-cevrimi.js) | Günlük kur, boşluk doldurma, kur yönü, tarihsel / değerleme farkı, gün gün çevirme | [kur-cevrimi](../power-bi/kur-cevrimi.md) | `node` ile çalıştırıldı |
| [deterministik-sahte-veri.sql](deterministik-sahte-veri.sql) | Hash ile tekrarlanabilir veri; `NEWID()` karşılaştırması | [deterministik-sahte-veri](../sql/deterministik-sahte-veri.md) | LocalDB'de çalıştırıldı |
| [para-birimi-modlari.sql](para-birimi-modlari.sql) | ERP'nin üç para birimi kolonu; işlem PB modunda para birimi başına dengenin bozulması | [erp-proseduru-modele-tasimak](../power-bi/erp-proseduru-modele-tasimak.md), [kur-cevrimi §11](../power-bi/kur-cevrimi.md#11-başka-bir-yol-erp-tutarı-zaten-çevirmişse) | HANA'da çalıştırıldı |
| [json-dizi-duzlesmesi.ps1](json-dizi-duzlesmesi.ps1) | Dizi içinde dizinin düzleşmesi; iki doğru yöntem; yazmadan önce yapı kontrolü | [node-json-oku-degistir-yaz §7](../programming/node-json-oku-degistir-yaz.md#7-sık-yapılan-hatalar) | çalıştırıldı (PowerShell 5.1) |
| [veri/](veri/) | Örneklerin girdi dosyaları (uydurma) | — | — |
