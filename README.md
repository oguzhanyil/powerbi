# Parti Üretim Zinciri Raporu

SAP B1'de seçilen bir kalemin/partinin üretim zincirini **geriye doğru** (üründen hammaddeye) gösteren Power BI raporu ve onu besleyen SQL nesneleri.

SQL nesneleri eskiden SAP B1 addon'u (`UretimTakipSql.cs`) tarafından oluşturuluyordu. Artık **tek kaynak bu repodaki `.sql` dosyaları**; addon bu nesneleri oluşturmamalı.

## Neden "seçime göre zincir"?

Eski tasarım (`HS_URETIM_PARTI_YOLLARI`) şirketteki **her** yolu önceden satır satır üretiyordu. Test_Berrmak'ta ~238 bin satırdı; PAV-CANLI'de ~3,5 trilyon satıra çıkıyor (bir üretim emri onlarca parti tüketip onlarca parti üretiyor ve SAP hangi girdinin hangi çıktıya gittiğini tutmuyor — her girdi her çıktının atası sayılıyor, bu da seviye seviye çarpılıyor). Ölçümler: `docs/`.

Yeni tasarımda zincir sadece kullanıcının seçtiği kalem/parti için, istek anında kurulur:

```
SAP tabloları ─(view)─► rpt.UretimKenar + rpt.UretimParti   ◄── SQL Agent job, 15 dk
                                   │
Power BI slicer (Kalem, Parti) ──► rpt.fn_PartiZinciri(@Kalem, @Partiler)   (DirectQuery)
```

**Tekrar kuralı:** Bir parti aynı zincirde birden fazla yerde geçerse **her yerde gösterilir**; ama alt ağacı yalnızca ilk geçtiği yerde açılır, sonrakilerde etiketin sonunda `↻` olur. Böylece bilgi kaybı olmadan en kötü partide bile zincir ~6 bin satırda kalır.

## Yapı

| Yol | İçerik |
|---|---|
| `sql/000_schema.sql`, `001_schema_version.sql` | `rpt` şeması, deploy geçmişi tablosu |
| `sql/tables/` | `rpt.UretimKenar` (kenarlar), `rpt.UretimParti` (parti özellikleri: tip, miktar, köken) |
| `sql/views/` | `rpt.HS_URETIM_PARTI_KENARLARI` — SAP hareketlerinden kenar listesi |
| `sql/procs/` | `rpt.UretimKenar_Yenile` — iki tabloyu view'dan yeniler (~3-5 sn) |
| `sql/functions/` | `rpt.fn_PartiZinciri` — seçime göre zincir (**elle değil `tools/Gen-FnPartiZinciri.ps1` ile üretilir**) |
| `sql/jobs/` | SQL Agent job'ı (15 dk) + ilk doldurma |
| `deploy/` | `environments.json` (şifre yok), `Deploy-Sql.ps1` |
| `tools/` | `Gen-FnPartiZinciri.ps1` (SQL fonksiyonu), `Gen-PowerBI.ps1` (model + rapor dosyaları) |
| `uretimtakipraporu.pbip` (+ `.SemanticModel/`, `.Report/`) | Power BI projesi (TMDL + PBIR) |
| `docs/howdo/` | **Teknik, süreç ve kullanıcı dokümanları** (Mermaid diyagramlı) |
| `docs/` | Eski tasarımın tarihçesi ve kaynak kod dökümleri |

## Deploy

```powershell
$env:SQLCMDPASSWORD = '...'                              # isteğe bağlı; yoksa script sorar
.\deploy\Deploy-Sql.ps1 -Env PAV-CANLI -WhatIf           # ne yapılacağını göster
.\deploy\Deploy-Sql.ps1 -Env PAV-CANLI                   # canlıda DB adını yazarak onaylarsınız
```

- Scriptler idempotenttir (`CREATE OR ALTER` / `IF NOT EXISTS`), tekrar çalıştırmak güvenlidir. İlk hatada durur.
- Yeni ortam/şirket: `environments.json`'a bir giriş eklemek yeterli.
- Hangi versiyon nerede: `SELECT * FROM rpt.SchemaVersion ORDER BY Id DESC`.
- **SQL Server Agent** servisi çalışıyor olmalı (Configuration Manager → SQL Server Agent → Start, Startup type: Automatic); yoksa tablolar tazelenmez.

## Power BI

- `PartiListesi` (Import): Kalem / Parti slicer listesi. `UretimZinciri` (DirectQuery): `rpt.fn_PartiZinciri`.
- Bağlantı `SqlServer` / `SqlDatabase` parametreleriyle; seçim `pKalem` / `pPartiler` parametreleriyle gider.
- **Slicer → parametre bağlama (Desktop'ta bir kez):** Model görünümü → `PartiListesi[Kalem]` → Gelişmiş → *Parametreye bağla* → `pKalem`. Aynısı `PartiListesi[Parti]` → `pPartiler`; *Çoklu seçim* açık, *Tümünü seç* değeri `__TUMU__`.
- Parti seçilmezse kalemin en yeni 10 partisi gösterilir.
- **Model/rapor dosyalarının kaynağı Desktop'ın kaydettiği hâldir.** `tools/Gen-PowerBI.ps1` yalnızca ilk iskelet içindir; yeniden çalıştırmak Desktop'ta yapılan biçim/ayar değişikliklerini ezer. Sonraki değişiklikler `tools/patch-*.js` yamalarıyla (Desktop kapalıyken, tekrar çalıştırılabilir) uygulanır: `patch-slicer-arama`, `patch-temizle-dugmesi`, `patch-olcu-kontrol`, `patch-ana-sayfa`, `patch-olcu-ipucu`, `patch-olcu-detay`, `patch-formu-ac`, `patch-zincir-tasarim`, `patch-ipucu-sutun` (ipucu yalnız Ölçü Kontrol No sütununda — resmi olmayan yöntem, Desktop sürümüne göre tutmayabilir).
- **Ölçü Kontrol detay sayfası:** Matrix'te satırı seçip **Ölçü Kontrol Formunu Aç** düğmesine basınca (ya da sağ tık → *Detaya git*) form kalıcı, tam sayfa açılır ("Zincire dön" ile geri). Detaya git alanı `UretimZinciri[Lvl1]`, *Tüm filtreleri koru* açık olmalı (form seçimi Lvl filtrelerinden yapılıyor); `patch-olcu-detay` bunu yoksa ekler.
- **Ölçü Kontrol ipucu:** Parti Zinciri Matrix'inde bir satırın üzerine gelince o partinin Ölçü Kontrol Formu (başlık + ölçüm satırları) gizli "Ölçü Kontrol İpucu" sayfasında gösterilir. Kaynak: `rpt.OlcuKontrolFormu`, `rpt.OlcuKontrolSatir` (Import — Service'te zamanlanmış yenileme gerekir). Kodlu alanların metinleri `rpt.KodMetin` tablosundan gelir; karşılığı olmayan kod olduğu gibi görünür.
- Desktop açıkken dosyalar dışarıdan düzenlenmez — kapanırken kendi hâlini diske yazar.
- Rapor **Ana Sayfa** ile açılır (modül kartı → Parti Zinciri; ikon: `tools/assets/UretimTarihceIkon.svg`).
- Service'te DirectQuery için **on-premises data gateway** gerekir.

## Kurallar

- SQL değişikliği önce `.sql` dosyasında yapılır, commit edilir, sonra deploy edilir. Veritabanında elle `ALTER` yapılmaz.
- Dosyalar UTF-8; deploy `sqlcmd -f 65001` ile çalışır.
- `rpt.UretimParti` miktarları: view bir OWOR'un her girdisini her çıktısına bağladığı için aynı miktar o OWOR'un her kenarında tekrar eder; miktarlar OWOR başına bir kez alınıp toplanır.
