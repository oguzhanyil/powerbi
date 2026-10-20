# Parti/Seri Tarihçe Raporu (deneme.pbip) — Durum Özeti

**Tarih:** 2026-10-19
**Amaç:** Bu dosya, `deneme.pbip` Power BI projesi üzerinde yapılan işlerin farklı bir Claude oturumunda (hafızası sıfırdan) devam edilebilmesi için hazırlandı.

## Proje ne yapıyor

SAP B1'de bir parti/seri numarasının (batch/lot) ham maddeden son ürüne kadar **tüm üretim zincirini** (çok bileşenli, DAG — tek ebeveyn değil) gösteren bir Power BI raporu. Örnek: bir son ürün birden fazla ara parti/ham maddeden üretilmiş olabilir; rapor bunların HEPSİNİ, her biri ayrı bir "yol" (satır) olarak gösteriyor.

- **Proje dosyaları:** `C:\Users\hitsoftdevadm30.HITSOFT\Desktop\deneme.Dataset\model.bim` (semantic model, TMSL/JSON), `C:\Users\hitsoftdevadm30.HITSOFT\Desktop\deneme.Report\report.json` (rapor görselleri, eski/legacy tek-dosya format — PBIR değil).
- **Veri kaynağı:** SQL Server stored procedure `dbo.HS_URETIM_PARTI_YOLLARI`, test ortamı `Test_Berrmak` (server `HITSOFTDEVSQL`).
- **C# kaynağı:** `ClassLayer/UserForms/UretimTakipSql.cs` içindeki `GetUretimPartiYollariSQL` metodu — proc'un TEK gerçek kaynağı. Her değişiklik önce burada yapılıp derlenir, sonra `sqlcmd` ile Test_Berrmak'a deploy edilir.

## Mimari (SQL tarafı)

1. `#Kenarlar` — `HS_URETIM_PARTI_KENARLARI` view'ının temp tabloya materyalize edilmiş hali (performans için, proc her çalıştığında bir kez).
2. `KalemTuketim` — her kalemin (ItemCode/DistNumber) toplam tüketilen miktarını ÖNCEDEN hesaplayan, özyineleme-DIŞI bir CTE. **Neden ayrı:** SQL Server'ın recursive CTE'sinin özyinelemeli kısmında aggregate fonksiyon (SUM), subquery VE outer join YASAK (Msg 467 / Msg 462) — bu yüzden SUM burada bir kez hesaplanıp `Yol` içinde INNER JOIN ile okunuyor.
3. `Kok` — hiçbir zaman "Child" olarak görünmeyen (yani hiç üretilmemiş, ham madde) kalemler.
4. `Yol` — recursive CTE. Her kökten başlayıp `#Kenarlar` üzerinden ileri gidiyor (bu partiyi tüketen OWOR'un ürettiği yeni parti). Döngü koruması: yol kendi içinde zaten varsa durur. Derinlik sınırı 12.
   - `Seviye1..12`, `ItemAdi1..12`, `SiparisNo1..12`, `TipArr1..12`, `TuketilenMiktarArr1..12`, `UretilenMiktarArr1..12` — hepsi PARALEL diziler, her biri o adımda eklenen düğümün KENDİ bilgisini taşır.
5. Final SELECT'te **ters-çevirme** yapılıyor: `Lvl[k] = Seviye[Derinlik-k+1]` — yani **Lvl1 HER ZAMAN yolun nihai/son ürünü**, Lvl sayısı arttıkça hammaddeye doğru gidiliyor. Aynı ters-çevirme `ItemAdiLvl`, `SiparisNoLvl`, `TipLvl`, `TuketilenMiktarLvl`, `UretilenMiktarLvl`, `MiktarLvl` (1..12) için de uygulanıyor.
6. Köken (satın alma) bilgisi — `KokHareket`/`KokKaynak` CTE'leri, kökün (ilk ham maddenin) tedarikçi/belge/tarih bilgisini çözüyor.

**Toplam satır sayısı:** ~238.816 (Test_Berrmak'ta ölçüldü, patlama riski yok).

## Mimari (Power BI tarafı) — ÇOK ÖNEMLİ, tekrar tekrar çözülen bug sınıfı

**Kritik kural:** SQL'den gelen `Tip`, `TuketilenMiktar`, `UretilenMiktar`, `Miktar`, `ItemAdi*`, `UretimNo` gibi alanlar düz kolon olarak Matrix'e eklenirse, HER satırda sadece o satırın **Lvl1 (nihai ürün)** değerini gösterir — drill-down ile Lvl2..12'ye inildiğinde de YANLIŞLIKLA aynı Lvl1 değeri tekrarlanır. Bu, bu oturumda EN AZ 3 kez (ItemName/UretimNo, sonra Tip/TuketilenMiktar/UretilenMiktar/Miktar) bulunup aynı yöntemle çözüldü:

**Çözüm deseni (ISINSCOPE):**
1. SQL'de her alan için `<Alan>Lvl1..12` adında 12 GİZLİ (`isHidden: true`) kolon üretiliyor (final SELECT'teki ters-çevirme ile).
2. `model.bim`'de düz/flat kolon (ör. eski `Tip`, `TuketilenMiktar`) KALDIRILIYOR, yerine AYNI İSİMLİ bir **DAX ölçüsü** ekleniyor:
   ```dax
   SWITCH(TRUE(),
     ISINSCOPE(UretimPartiYollari[Lvl12]), MAX(UretimPartiYollari[TipLvl12]),
     ISINSCOPE(UretimPartiYollari[Lvl11]), MAX(UretimPartiYollari[TipLvl11]),
     ... (Lvl10 .. Lvl1 e kadar devam) ...
     ISINSCOPE(UretimPartiYollari[Lvl1]), MAX(UretimPartiYollari[TipLvl1]),
     BLANK())
   ```
3. `report.json`'da ilgili Select/Values girdisi, `Aggregation` tipinden `Measure` tipine çevriliyor:
   ```json
   {"Measure":{"Expression":{"SourceRef":{"Source":"u"}},"Property":"Tip"},"Name":"UretimPartiYollari.Tip","NativeReferenceName":"Tip"}
   ```
   (Measure tipi "Sum(...)"/"Max(...)" sarmalayıcı İSTEMİYOR, sade `TabloAdi.OlcuAdi`.)

Şu an bu desen uygulanmış ölçüler: `KalemAdi`, `UretimNo`, `Tip`, `TuketilenMiktar`, `UretilenMiktar`, `Miktar` (hepsi `UretimPartiYollari` tablosunda, `model.bim`'in `measures` dizisinde).

Ayrıca vendor/tedarikçi bilgisi için FARKLI bir desen kullanılıyor (`HASONEVALUE` guard + `CONCATENATEX`), çünkü bir düğüme birden fazla yoldan farklı tedarikçi ulaşabiliyor:
```dax
KokenTedarikciListesi = IF(HASONEVALUE(UretimPartiYollari[YolID]), CONCATENATEX(FILTER(DISTINCT(UretimPartiYollari[KokenTedarikci]), NOT ISBLANK(UretimPartiYollari[KokenTedarikci])), UretimPartiYollari[KokenTedarikci], ", "))
```

## ⚠️ KRİTİK gotcha: Power BI Desktop açıkken dosya düzenleme

**Power BI Desktop AÇIKKEN `model.bim`/`report.json` dışarıdan (Claude/elle) değiştirilirse, Desktop bunu fark etmez.** Kullanıcı Desktop'ı kapattığında, Desktop kendi (eski, değişiklikten habersiz) hafızasındaki hâli diskin üzerine YAZIP yapılan değişiklikleri SİLER. Bu oturumda tam olarak bu yüzden bir tur değişiklik kayboldu ve yeniden yapılmak zorunda kalındı.

**Kural:** `model.bim`/`report.json` düzenlemeden ÖNCE, `mcp__powerbi-modeling__connection_operations` → `ListLocalInstances` ile Power BI Desktop'ın GERÇEKTEN kapalı olduğunu doğrula (0 instance dönmeli). Kullanıcı "kapattım" dese bile, o sırada henüz kapanmamış olabilir — ya connection check ile doğrula, ya da kullanıcıya açıkça sor.

## Diğer önemli gotcha'lar

- **C# `@"..."` verbatim string içinde SQL yorumlarına düz tırnak (`"..."`) KOYMA** — string'i erken sonlandırıp garip derleme hataları (CS1002, CS1010 vb.) üretir. Bu oturumda en az 2 kez bu hataya düşüldü. Yorumlarda tırnak gerekiyorsa ya kaldır ya da `""` ile escape et.
- **`sqlcmd -i` için deployment script'i UTF-8 BOM ile yazılmalı** (`New-Object System.Text.UTF8Encoding($true)`), yoksa Türkçe karakterler (`ı`, `ş`, `ğ` vb.) bozuk kodlanır (`sqlcmd` yanlış codepage varsayıyor). **`model.bim`/`report.json` için ise BOM OLMAMALI** (`UTF8Encoding($false)`).
- **SQL Server recursive CTE kısıtları** (özyinelemeli kısımda): aggregate fonksiyon YOK, subquery YOK, outer join (LEFT/RIGHT/FULL) YOK — hiçbirine izin verilmiyor, "recursive member" sadece INNER JOIN + düz CASE/skaler ifade kullanabilir. Aggregate/lookup gereken her şey ÖNCEDEN, ayrı bir CTE'de hesaplanıp JOIN ile okunmalı.
- **Recursive CTE anchor/recursive type uyumu:** anchor (taban) ve recursive (özyinelemeli) kısımdaki aynı sütun TAM OLARAK aynı tipte olmalı (`FLOAT` vs ima edilen `NUMERIC/DECIMAL` farkı bile "Msg 240: Types don't match" hatası veriyor) — her iki tarafta da açıkça `CAST(... AS FLOAT)` kullan.
- **DEMO/Test_Berrmak doğrudan erişim:** `sqlcmd -S HITSOFTDEVSQL -U sa -d Test_Berrmak -C -Q "..."` — şifre dosyada tutulmaz (`$env:SQLCMDPASSWORD`).

## Deployment süreci (özet)

1. `UretimTakipSql.cs`'de `GetUretimPartiYollariSQL` metodunu düzenle.
2. `MSBuild "Hitsoft_Eklentiler.csproj" /p:Configuration=Debug /nologo /v:minimal` ile derle (Git Bash'te `/p:` bayraklarının MSYS tarafından path'e çevrilmesini önlemek için `export MSYS2_ARG_CONV_EXCL="*"` şart).
3. Derlenen .cs dosyasından SQL metnini PowerShell ile çıkar (`@"..."` arası, `""` → `"` dönüşümüyle), `DROP PROCEDURE IF EXISTS` + `CREATE PROCEDURE` olarak bir `.sql` dosyasına yaz (UTF-8 BOM ile).
4. `sqlcmd -i <script>` ile Test_Berrmak'a deploy et.
5. Doğrulama: proc'u `INSERT INTO #temp EXEC dbo.HS_URETIM_PARTI_YOLLARI` ile çalıştırıp spesifik örnek satırları (`WHERE ItemCode = ... AND DistNumber = ...`) kontrol et.

## Şu anki durum (2026-10-19 itibarıyla)

**Tamamlanmış ve canlı doğrulanmış:**
- Multi-path (DAG) üretim zinciri — her yol ayrı satır, tek-ebeveyn kısıtlaması yok.
- Lvl1..12 (nihai üründen hammaddeye doğru ters-çevrilmiş gösterim).
- `ItemAdiLvl`/`UretimNo`, `Tip`/`TuketilenMiktar`/`UretilenMiktar`/`Miktar` — hepsi ISINSCOPE ölçüleriyle seviye-bazlı doğru gösterim (en son OGZ_2 → OGZ_001 → B202509304328 → RTS9093522 zinciriyle canlı doğrulandı).
- Tedarikçi/köken bilgisi (`KokenTedarikciListesi`, `KokenBelgeNoListesi`, `KokenBelgeTuruListesi`, `KokenTarih`) — sadece ham madde kalemlerinde, CONCATENATEX ile birleştirilmiş.
- Türkçe karakter encoding bug'ı düzeltildi (BOM'suz `sqlcmd` okuma sorunu).

**Dikkat edilmesi gereken / henüz doğrulanmamış:**
- Son model.bim/report.json değişikliklerinin Power BI Desktop'ta GERÇEKTEN kalıcı olup olmadığı — kullanıcı en son "miktarları tekrar ekler misin" dedi (Desktop'ın kapanırken eski hâli üzerine yazması nedeniyle), değişiklikler yeniden uygulandı ve dosya düzeyinde doğrulandı, ANCAK Power BI Desktop içinde açılıp görsel olarak TEYİT EDİLMEDİ (kullanıcı henüz raporu yeniden açıp kontrol etmedi).
- `Matrix` görselinin (Page 2, "Tüm Bileşenler") güncel Values sırası: `KokenTedarikciListesi, KokenBelgeNoListesi, KokenBelgeTuruListesi, KalemAdi, UretimNo, Tip, TuketilenMiktar, UretilenMiktar, Miktar`.
- Kullanıcının kaydettiği filtre: `Lvl1 = 'KSA400002406::OGZ_2 (OWOR 27796)'` (Matrix'in test/doğrulama için kullandığı örnek).

## Sıradaki adım (önerilen)

Kullanıcı `deneme.pbip`'i açıp Refresh yaptıktan sonra, OGZ_2 zincirini drill-down ile açıp her seviyede Tip/Tüketilen/Üretilen/Kalem Adı/Üretim No alanlarının o seviyenin KENDİ kalemine ait doğru değerleri gösterdiğini teyit etmeli. Herhangi bir alan hâlâ yanlış/boş görünüyorsa, önce Power BI Desktop'ın GERÇEKTEN kapalı olduğundan emin olunarak (yukarıdaki gotcha) dosyalar tekrar kontrol edilmeli.
