# Power BI Desktop ile Doğrudan Etkileşim — Kullanım Rehberi

Tarih: 2026-10-19

Bu dosya, Claude'un `deneme.pbip` projesi üzerinde çalışırken **Power BI Desktop'a canlı bağlanıp doğrudan işlem yapabildiği** `powerbi-modeling` MCP sunucusunu nasıl kullandığını/kullanması gerektiğini anlatır. Kaynak kod ve mimari için diğer üç dosyaya bakın (`deneme-pbip-durum.md`, `deneme-pbip-kaynak-kodlar.md`, `deneme-pbip-sifirdan-kurulum.md`); bu dosya SADECE Power BI Desktop ile canlı etkileşim aracının kullanımı hakkındadır.

---

## 1. İki farklı etkileşim yolu var — birbirine KARIŞTIRMAYIN

| Yol | Ne zaman kullanılır | Araçlar |
|---|---|---|
| **A) Dosya düzenleme (statik)** | `model.bim`/`report.json`'u DOĞRUDAN JSON olarak düzenlemek (kolon/ölçü ekleme-silme, görsel alan bağlama değiştirme) | PowerShell `ConvertFrom-Json`/`ConvertTo-Json`, `[System.IO.File]::WriteAllText(...)` |
| **B) Canlı model sorgulama (dinamik)** | Power BI Desktop AÇIKKEN, modelin o anki GERÇEK verisini/DAX davranışını sorgulamak (debug, doğrulama) | `mcp__powerbi-modeling__*` MCP araçları |

**Bu projede her ikisi de kullanıldı:** Dosya düzenlemesi kalıcı değişiklik içindi; canlı sorgulama ise "SQL doğru ama Power BI'da yanlış görünüyor" gibi bulmacaları çözmek için kullanıldı (bkz. Bölüm 4 — gerçek bir vaka).

## 2. `powerbi-modeling` MCP sunucusu — araçlar ve EULA

Bu araçlar varsayılan olarak **deferred** (ertelenmiş) — ilk kullanımdan önce `ToolSearch` ile yüklenmesi gerekir:

```
ToolSearch(query: "select:mcp__powerbi-modeling__connection_operations,mcp__powerbi-modeling__dax_query_operations,mcp__powerbi-modeling__database_operations")
```

**EULA onayı — KRİTİK, her yeni oturumda tekrar gerekebilir:** `connection_operations` ilk çağrıldığında şu hatayı verebilir:

```
The Power BI Authoring MCP EULA must be accepted before using this tool.
```

Bu durumda `mcp__powerbi-modeling__accept_eula` aracı gerekir — **ama bu aracı ASLA kullanıcıya sormadan/otomatik çağırmayın.** Aracın kendi açıklaması şunu söylüyor: *"This tool must not be called automatically or speculatively by an AI agent. Only call it after a human user has reviewed the EULA ... and explicitly instructed you to accept it on their behalf."* Yani: önce kullanıcıya EULA linkini (`https://go.microsoft.com/fwlink/?LinkId=2381247`) gösterip onay isteyin (`AskUserQuestion` ile), onay gelirse çağırın:

```
mcp__powerbi-modeling__accept_eula(eulaUrl: "https://go.microsoft.com/fwlink/?LinkId=2381247")
```

## 3. Power BI Desktop'a bağlanma adımları

```
1. mcp__powerbi-modeling__connection_operations(operation: "ListLocalInstances")
   -> Açık Power BI Desktop pencerelerini (processId, port, parentWindowTitle) listeler.
   -> "Found 0 local instances" dönerse Desktop kapalıdır (ya da henüz tespit edilmemiştir — kullanıcıya "açık mı?" diye sorup TEKRAR deneyin, bazen ilk denemede bulunamıyor).

2. mcp__powerbi-modeling__connection_operations(operation: "Connect", connectionString: "data source=localhost:<port>;Application Name=MCP-PBIModeling")
   -> <port>, adım 1'in döndürdüğü port numarası. Bir connectionName döner (ör. "PBIDesktop-deneme-54577") — sonraki çağrılarda connectionName belirtmezseniz "son bağlantı" otomatik kullanılır.

3. mcp__powerbi-modeling__dax_query_operations(operation: "Execute", query: "EVALUATE ...")
   -> Artık modelin GERÇEK, o anki (Desktop'ta açık olan) verisine karşı DAX sorgusu çalıştırabilirsiniz.
```

**ÖNEMLİ — bu araçlar SADECE Power BI Desktop AÇIKKEN çalışır.** `model.bim`/`report.json`'u dosya olarak düzenlemeden ÖNCE Desktop'ın KAPALI olduğunu doğrulamak için de AYNI `ListLocalInstances` çağrısı kullanılır (0 instance = güvenle düzenlenebilir — bkz. diğer dosyalardaki "gotcha #2").

## 4. Gerçek vaka — canlı DAX sorgusuyla "SQL doğru ama Power BI yanlış gösteriyor" bulmacasını çözme

Bu oturumda yaşanan somut örnek: kullanıcı bir Matrix hücresinde yanlış değer görüyordu. SQL'i doğrudan `sqlcmd` ile sorgulayıp DOĞRU olduğunu kanıtladık. `report.json`'daki alan bağlamalarını da kontrol edip DOĞRU olduğunu kanıtladık. Yine de kullanıcı Power BI'da yanlış değer görüyordu. Bu noktada **canlı modele bağlanıp AYNI DAX hesaplamasını Power BI'ın KENDİ motorunda** çalıştırmak, sorunun model/DAX'ta mı yoksa görsel/render katmanında mı olduğunu kesin olarak ayırt etti:

```dax
-- Basit filtre ile Max() testi
EVALUATE ROW(
  "MaxTuketilen", CALCULATE(MAX(UretimPartiYollari[TuketilenMiktar]), UretimPartiYollari[Lvl1] = "KSA400002406::OGZ_2 (OWOR 27796)"),
  "MaxUretilen",  CALCULATE(MAX(UretimPartiYollari[UretilenMiktar]), UretimPartiYollari[Lvl1] = "KSA400002406::OGZ_2 (OWOR 27796)")
)

-- Matrix'in GERCEKTEN urettigi sorguyu taklit etmek icin SUMMARIZECOLUMNS + ROLLUPADDISSUBTOTAL
-- (coklu Row alani + subtotal satirlari dahil, Matrix'in stepped-layout hiyerarsisini BIREBIR taklit eder)
EVALUATE SUMMARIZECOLUMNS(
  ROLLUPADDISSUBTOTAL(
    UretimPartiYollari[Lvl1], "IsL1Total",
    UretimPartiYollari[Lvl2], "IsL2Total",
    UretimPartiYollari[Lvl3], "IsL3Total",
    UretimPartiYollari[Lvl4], "IsL4Total"
  ),
  FILTER(VALUES(UretimPartiYollari[Lvl1]), UretimPartiYollari[Lvl1] = "KSA400002406::OGZ_2 (OWOR 27796)"),
  "MaxTuketilen", MAX(UretimPartiYollari[TuketilenMiktar]),
  "MaxUretilen",  MAX(UretimPartiYollari[UretilenMiktar])
)
```

Bu sorgular DOĞRU sonuç verdi (model/DAX motoru sağlamdı) — bu da sorunun kesinlikle **görsel/rapor katmanında** (report.json'daki eski/stale bir binding, ya da Power BI Desktop'ın kendi önbelleği) olduğunu kanıtladı, SQL/model'de zaman kaybetmeyi önledi.

**Önbellek temizleme** (bazen Desktop eski bir sorgu planını önbellekte tutuyor):

```
mcp__powerbi-modeling__dax_query_operations(operation: "ClearCache")
```

## 5. `powerbi-report-mcp` (`pbir_*` araçları) — BU PROJEDE KULLANILMIYOR

Bu MCP sunucusunun `pbir_*` araçları (örn. `pbir_get_visual`, `pbir_update_visual_bindings`, `pbir_set_filter_pane`) **yeni PBIR formatı** (her görselin kendi JSON dosyası olduğu, çoklu dosya yapısı) için tasarlanmış. `deneme.pbip` ise **legacy tek-dosya `report.json`** formatında — bu yüzden bu oturumda `report.json` değişiklikleri HER ZAMAN doğrudan PowerShell JSON düzenlemesiyle yapıldı, `pbir_*` araçlarıyla DEĞİL. Eğer proje ileride PBIR formatına taşınırsa (Power BI Desktop'ta "Bu dosyayı güncelle" / format yükseltme seçeneğiyle), `pbir_*` araçları o zaman devreye girebilir — ama şu an için GEÇERLİ DEĞİL, denemeyin.

## 6. Özet — yeni oturum için pratik akış

1. Dosya düzenlemesi gerekiyorsa: önce `ListLocalInstances` ile Desktop'ın kapalı olduğunu doğrula, sonra PowerShell JSON düzenlemesi yap.
2. "SQL doğru ama Power BI'da yanlış görünüyor" tipi bir bulmaca varsa: `ListLocalInstances` → `Connect` → `dax_query_operations Execute` ile canlı modeli sorgula, SUMMARIZECOLUMNS+ROLLUPADDISSUBTOTAL ile Matrix'in gerçek davranışını taklit et.
3. EULA hatası alırsan, kullanıcıdan önce açık onay al, sonra `accept_eula` çağır — asla kendi başına çağırma.
4. `pbir_*` araçlarını bu proje için kullanma (legacy format uyumsuz).

## 7. Yeni proje (`uretimtakipraporu.pbip`) için farklar — 2026-10-19

Bu dokümanın 1-6. bölümleri eski `deneme.pbip` (legacy `model.bim` + `report.json`) içindir. PAV-CANLI için kurulan yeni proje farklıdır:

- **Format:** model TMDL (`uretimtakipraporu.SemanticModel/definition/`), rapor PBIR (`uretimtakipraporu.Report/definition/`, her görsel kendi `visual.json`'unda). Bölüm 5'teki "`pbir_*` araçlarını kullanma" uyarısı bu proje için geçerli DEĞİL.
- **Dosyalar elle değil üreticiyle değişir:** `tools/Gen-PowerBI.ps1` (Desktop kapalıyken; kendisi kontrol eder) ve `tools/Gen-FnPartiZinciri.ps1`.
- **Tablolar:** `PartiListesi` (Import, slicer kaynağı) ve `UretimZinciri` (DirectQuery, `rpt.fn_PartiZinciri(pKalem, pPartiler)`). Eski `UretimPartiYollari` yok; Bölüm 4'teki DAX örnekleri tablo/kolon adları değiştirilerek kullanılmalı (`UretimZinciri[Lvl1]` vb.). DirectQuery olduğu için her DAX sorgusu SQL'de fonksiyonu yeniden çalıştırır.
- **Slicer → parametre bağlama** TMDL'de yazılı: parametrede `parameterValuesColumn: PartiListesi.Kalem`, sütunda `extendedProperty ParameterMetadata = {"version": 2, "kind": 1}`. Bu biçim resmi belgelenmemiştir (Desktop çıktısından çıkarılmış, bkz. github.com/bgarcevic/ripbi PR #85); Desktop açılışta hata verirse bu satırlar kaldırılıp bağlama Model görünümü → Gelişmiş → *Parametreye bağla* ile yapılır.
- **MCP kurulumu (Claude Code):** repo kökündeki `.mcp.json` (sürüm sabit: `@microsoft/powerbi-modeling-mcp@1.0.0`, Windows için `cmd /c npx`; CLI varsa eşdeğeri `claude mcp add powerbi-modeling -- npx -y @microsoft/powerbi-modeling-mcp@1.0.0 --start`) (resmi paket: github.com/microsoft/powerbi-modeling-mcp). Ekledikten sonra Claude Code yeniden başlatılmalı. EULA yine yalnızca kullanıcının açık onayıyla kabul edilir.
