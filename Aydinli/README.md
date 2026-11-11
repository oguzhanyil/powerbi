# Aydınlı

## Kararlar (2026-10-26)

- `Dashboard.pbix` **başka bir firmanın şablonu**. Aydınlı'ya taşınmaz; yalnızca ekran tasarımı ve hesap mantığı örnek alınır.
- İlk iş: **Dinamik Finans** ekranı, Aydınlı için **yeni ve ayrı bir PBIP** olarak kurulur. Şablondaki diğer sayfalar ve tablolar taşınmaz.
- Veri: Aydınlı'nın **SAP B1 HANA** veritabanından `Odbc.Query` ile alınır (Import), Kadoglu'daki gibi.

## Durum

- [x] `DinamikFinans.pbip` (TMDL + PBIR) kodla yazıldı. Şablonun modeli okunmadı; mizan mantığı hesap planındaki father/child yapısından sıfırdan kuruldu.
- [ ] Desktop'ta açılış + yenileme (ilk kez; hata çıkarsa düzeltilecek)
- [ ] Mutabakat: aşağıdaki referans toplamlar ve SAP B1 mizan raporu

## Başka bir bilgisayarda/sunucuda açma

1. Depoyu uzun yol desteğiyle al:
   ```powershell
   git clone -c core.longpaths=true https://github.com/oguzhanyil/powerbi.git
   # zaten varsa: git pull
   ```
2. **Power BI Desktop**: güncel sürüm (bu proje Ekim 2026 sürümüyle, 2.159, kaydedildi). PBIR ve TMDL biçimi kullanılıyor; eski sürümler açamayabilir.
3. **ODBC sürücüsü:** `B1CRHPROXY`. SAP Business One istemcisiyle kurulur. `Get-OdbcDriver -Platform 64-bit` listesinde görünmeli.
4. **Ağ:** Makine HANA sunucusuna (`172.16.4.45:30015`) erişebilmeli.
5. `Aydinli\DinamikFinans.pbip` dosyasını aç.
   - Model önbelleği (`.pbi/cache.abf`) git'te Git LFS ile tutulur (2026-11-10 kararı). Commit edilmişse rapor son yenilenen veriyle açılır; sunucu gerekmez. Klonlamadan önce `git lfs install` yapılmış olmalı.
   - Güncel veri için **Yenile**'ye bas; HANA kullanıcı adı ve şifresi sorulur. Şifre dosyaya ve depoya yazılmaz, Desktop'ın kendi kimlik bilgisi deposunda tutulur.
6. Power BI Service'e yayınlanınca zamanlanmış yenileme için **şirket içi veri ağ geçidi** (on-premises data gateway) gerekir. Ağ geçidi makinesinde de `B1CRHPROXY` sürücüsü kurulu olmalı.

## Dinamik Finans (DinamikFinans.pbip)

**Veri:** SAP B1 HANA `172.16.4.45:30015`, sürücü `B1CRHPROXY` (`HanaBaglanti` parametresi). Kullanıcı/şifre Desktop'ta sorulur, depoya yazılmaz.

**Firmalar** (`FirmaListesi`, [expressions.tmdl](DinamikFinans.SemanticModel/definition/expressions.tmdl)): AFKGAYRIMENKUL, AYDINLIINSAAT, AYDINLIKORFEZ, AYDINLIMOBILYA, AYMERKEZ, ESTON, UHGHAZIRGIYIM, VIZYONISLETME, VIZYONLIFE.
- Dışarıda kalanlar: `ZZ_*`, `Z_*` (yedek, açılış, eski mobilya), `TEST*`, `*_SABLON_*`, `DEMO`.
- Yeni şirket = listeye bir satır.

**Model**

| Tablo | Kaynak | Not |
|---|---|---|
| Firma | `SBOCOMMON.SRGC` | Dilimleyici: `FirmaAdi` |
| Hesap | Her firmanın `OACT`'ı, UNION ALL | Anahtar `FIRMA:AcctCode`, üst anahtar `FIRMA:FatherNum`; `PATH` → `LV 1..LV 7`, hiyerarşi `Hesaplar` |
| Hareket | Her firmanın `JDT1`'i, UNION ALL | Satır düzeyi; ölçüler: Borç, Alacak, Bakiye, Devir Bakiye, Kapanış Bakiye, Döviz Borç/Alacak/Bakiye |
| Tarih | DAX `CALENDAR` (hareketlerin yılı) | Tarih tablosu olarak işaretli |
| SonYenileme | `DateTime.LocalNow()` | |

İlişkiler: Firma → Hesap → Hareket, Tarih → Hareket (hepsi tek yön).

**Veri kontrolleri (2026-10-26, HANA'da SQL ile)**
- 9 firmanın hepsinde hesap planı 7 seviyeli ve kayıt yalnız 7. seviyeye (`Postable='Y'`) atılıyor: boş seviye satırı oluşmaz.
- Yetim (üst hesabı olmayan) veya bozuk `FatherNum` yok.
- Kayıt atılan her hesabın OACT'ta karşılığı var.
- Her firmada toplam Borç = toplam Alacak.
- AYDINLIKORFEZ ve UHGHAZIRGIYIM'de henüz yevmiye kaydı yok; dilimleyicide görünürler ama matrisleri boş kalır.

**Mutabakat için referans: LV 1 toplamları** (tüm firmalar, tüm tarihler, 2026-10-26 öğleden sonra; veri canlı olduğu için değişir, aynı anda SQL ile yeniden alınmalı)

| LV 1 | Borç | Alacak | Bakiye |
|---|---|---|---|
| 100000000000000 - Varlıklar | 2.108.654.349,45 | 1.927.745.543,68 | 180.908.805,77 |
| 200000000000000 - Yabancı Kaynaklar | 94.424.833,11 | 130.429.569,98 | -36.004.736,87 |
| 400000000000000 - Satışlar | 4.975.521,76 | 91.277.825,04 | -86.302.303,28 |
| 600000000000000 - Faaliyet Giderleri | 13.359.279,00 | 34.281,91 | 13.324.997,09 |
| 700000000000000 - Finansal Giderler | 541.600,00 | 1.305.292,33 | -763.692,33 |
| 800000000000000 - Olağandışı Gelir ve Giderler | 9.486.882,74 | 80.649.953,12 | -71.163.070,38 |
| **Toplam** | 2.231.442.466,06 | 2.231.442.466,06 | 0,00 |

**Tasarım (2026-10-26, kurumsal siteden):**

| Öğe | Değer | Sitedeki karşılığı |
|---|---|---|
| Başlık bandı, tablo başlıkları | `#4A5562` | `--color-I` (footer, başlıklar) |
| Metin | `#556270` | `--color-III` (ana yazı ve logo) |
| Vurgu (borç bakiyesi, toplamlar, dilimleyici başlıkları) | `#16A085` / `#1ABC9C` | `--color-VI` / `--color-V` (ikon, hover) |
| Sayfa zemini | `#EEF1F4` (kartlar beyaz) | `--color-IV` `#F8F9FA`'nın bir ton koyusu |
| Yazı tipi | Segoe UI / Segoe UI Semibold | Sitede Poppins / Open Sans var; Power BI'da gömülemediği için en yakın sistem fontu seçildi |
| Logo | `aydinli-logo-beyaz.svg`, `aydinli-logo-gri.svg` | Site başlığındaki satır içi SVG; renk CSS'ten |

- Tema: `DinamikFinans.Report/StaticResources/RegisteredResources/AydinliTema.json`. Kartlar beyaz, kenarlar 10 px yuvarlatılmış, hafif gölgeli.
- Yerleşim (1920×1080):
  - üstte koyu gri başlık bandı;
  - solda dilimleyici paneli;
  - üstte 5 KPI kartı: Devir, Dönem Borç, Dönem Alacak, Kapanış (B/A), Fiş sayısı;
  - ortada mizan matrisi;
  - sağda ana hesap grubu çubuk grafiği, aylık borç/alacak grafiği ve döviz tablosu.
- Dinamik öğeler:
  - `Seçim Özeti` (başlıkta seçili firma ve dönem);
  - `Bakiye Rengi` (Kapanış kartı, matrisin Kapanış sütunu ve çubuk grafik: borç bakiyesi teal, alacak bakiyesi gri);
  - `Kapanış Bakiye Metni` (tutar + B/A).
- Kök hesaplarda (Seviye 1) kod gösterilmez, yalnız ad: "Varlıklar". Bu yüzden yukarıdaki referans tablodaki LV 1 adları raporda kodsuz görünür.

**Firma kırılımı ve seviye filtresi (2026-10-26):**
- Matris satırları: `Hesap[Firma Adı]` + **`Hesap Seviyesi` alan parametresi** (Seviye 1…7 → `Hesap[LV 1…7]`).
- Matrisin üstünde **Hesap seviyesi** dilimleyicisi (çoklu seçim):

  | Seçim | Matris |
  |---|---|
  | yok | Firma → LV 1 → … → LV 7, tam ağaç (+/- ile açılır) |
  | tek seviye (ör. 3) | Firma → yalnız 3. seviye hesaplar, ara satır yok |
  | birden fazla (ör. 2 ve 4) | Firma → LV 2 → LV 4 ağacı |

- Denenip bırakılan yollar (2026-10-26):
  1. Bağlantısız tablo + `ISINSCOPE` ("seviyeye kadar aç"): üst seviyeler hep görünüyordu.
  2. DAX köprü tablosu: döngüsel bağımlılık verdi.
  3. HANA SQL köprü tablosu (`HesapSeviye`): çalıştı ama satır tek sütun olduğu için ağaç kayboldu.
- Matrisin kayıtlı drill durumu (`howCreated: Drill`) temizlendi.
- **Sıralama hesap koduna göre:**
  - Her `LV n` için gizli bir `LV n Kod` sütunu var (`Yol`'dan atanın kodu); `LV n` bu sütuna göre sıralanır (sort by column).
  - Kod metin olarak tutulur, çünkü 81 hesap kodunda harf var (ör. `A00000000000000` kökü).
  - Kontrol (HANA, 2026-10-26): kök hesaplarda her ad 9 firmada da tek koda karşılık geliyor. Sort by column için bu şart.
  - Not: 900… kodunda iki ad var ("Nazım Hesaplar" ve bir firmada "#9"). Bu sıralamayı bozmaz.

**Giriş (kapak) sayfası (2026-10-26):**
- Rapor `Giris` sayfasıyla açılır (`pages.json` → `activePageName`). Sayfada:
  - koyu zemin, beyaz logo, başlık ve açıklama;
  - **Rapora Gir** butonu (→ Dinamik Finans);
  - sağda kartlar: son yenileme, firma sayısı, yevmiye fişi.
- Dinamik Finans sayfası `HiddenInViewMode`: Service'te sayfa listesinde görünmez, yalnız butonla açılır. Başlık bandında **Ana sayfa** butonu var.
- ⚠️ **Kapak sayfası güvenlik değildir.** Rapora erişimi Power BI Service yetkisi belirler (çalışma alanı/uygulama paylaşımı, Entra ID girişi). Kullanıcıya göre firma kısıtı gerekirse RLS eklenmeli (henüz yok).

**Şablondan bilerek alınmayanlar:** `TrialType` ve `LV_M` dilimleyicileri (şablonda ne anlama geldikleri bilinmiyor), kırık gezinme ve yer imi butonları, `Dondurma` filtresi, 2024'e sabitlenmiş tarih aralığı.

## Dinamik Finans ekranı (şablondaki hâli)

Bütün görseller tek bir tabloya bağlı: `BalanceTable`.

| Görsel | Alan | Ayar |
|---|---|---|
| Dilimleyici (üst) | `TrialType` | Görsel filtresi: boş olmayanlar |
| Dilimleyici (açılır) | `FCCurrency` | CAD, EUR, TRY, USD, GBP, AUD önceden seçili |
| Dilimleyici (tarih) | `RefDate` | Arasında; 2024-01-01 – 2024-12-31 sabit |
| Dilimleyici | `LV_M` | |
| Dilimleyici (sol, dikey) | `LV 4` | Başlığı yanlışlıkla "CardType" |
| 3 dilimleyici (sağ) | Hiyerarşi `LV 1`, `LV 2`, `LV 3` | |
| **Matris** | Satır: hiyerarşi `Hesaplar`(LV 1) … `LV 7`; Değer: `Debit_dax` (Borç), `Credit_dax` (Alacak), `Balance_dax` (Bakiye) | Ara toplamlar açık |
| Kart "Bakiye Döviz" | `Test_Seçim` (Para Birimi), `BalanceFC_Slider_Seçim` (seçilen para birimlerinin dövizli bakiyesi) | Görsel filtresinde şablondan kalma, ilgisiz `ItmsGrpNam = 'Dondurma'` |
| Kart | `Min(RefreshDateTable.RefreshDate)` | Son yenileme tarihi |
| Butonlar | Geri, sayfa gezinme, 2 yer imi | Gezinme ve yer imi butonları var olmayan hedeflere gidiyor; yeni raporda kaldırılacak |

## Şablon Dashboard'un ilk incelemesi (PBIX arşivinden, Desktop açılmadan)

PBIX bir ZIP arşividir. `Report/Layout` (UTF-16 JSON) okundu; `DataModel` (550 MB, sıkıştırılmış Import modeli) Desktop olmadan okunamadığı için **veri kaynağı, Power Query adımları, ilişkiler ve ölçü formülleri henüz bilinmiyor.**

### Sayfalar (1920×1110)

| Sayfa | Görsel | Öne çıkanlar |
|---|---|---|
| MasterPage | 8 | Giriş/menü sayfası; Satış ve Cari Ekstre'ye buton |
| Satış | 34 | 7 dilimleyici, 2 matris, çizgi grafik, 3 kart |
| Satış Ekibi | 34 | Satış temsilcisi bazlı; çubuk + çizgi grafik, matris |
| Personel BazlıActivity | 33 | Personel aktiviteleri; tablo, alan grafiği |
| Dinamik Finans | 28 | Mizan/bilanço hiyerarşisi (LV 1–6), 8 dilimleyici, matris |
| Cari Ekstre | 34 | Cari hareket/bakiye, TL/YP bakiye, 6 kart, 2 tablo |
| Yönetici Dashboard | 8 | Pasta grafik, 2 kart |

### Model tabloları (DiagramLayout)

SAP Business One tablo adlarıyla: `1-tableOADM`, `1-tableORTT` (kur), `2-tableOFPR_Dönem`, `3-tableOCRD` (cari), `3-tableOITB`/`3-tableOITM` (kalem grubu/kalem), `3-tableOPRJ` (proje), `4-tableOACT` (hesap planı), `4-tableOINV`/`5-tableINV1` (fatura), `4-tableOSLP` (satış temsilcisi), `4-tableOUSR`; ayrıca `DAX_Sales`, `BalanceTable`, `Finans_CariEkstre`, `Finans_CariHareket`, `OCRname_by_Rank`, `Para Birimi`, `ParaSecim`, `Parameter`, `Parameter1` (alan parametresi), `RefreshDateTable`.

### Şüpheli noktalar (Desktop'ta doğrulanmalı)

1. **Rapor, DiagramLayout'ta olmayan tablolara başvuruyor:** `CariEkstre` (ölçüler `Borc/Alacak`, `Kpi_font_color`; Cari Ekstre sayfasında 2 dilimleyici, 4 kart, 1 tablo) ve `Jira_Personel` (`Period`; Personel BazlıActivity'de 1 çubuk grafik). DiagramLayout her tabloyu içermeyebilir; tablolar modelde yoksa bu görseller hata verir.
2. **Var olmayan sayfaya giden butonlar:** `ReportSection28496e64…` (5 sayfada), `ReportSection23f33557…`, `ReportSection1a6bd7bb…`, `ReportSection0112b54b…`. Satış sayfasında hedefi boş bir buton var.
3. **Var olmayan yer imine giden butonlar:** Dinamik Finans ve Cari Ekstre'de `Bookmark` türünde 2'şer buton var; raporda hiç yer imi tanımlı değil.
4. Model 550 MB: `DAX_Sales` / fatura satırları gibi büyük tablolarda gereksiz sütun veya tarih aralığı olabilir (boyut incelemesi yapılmadı).
