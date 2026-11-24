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

## SAP B1 mizan prosedüründen taşınan mantık (2026-11-12)

Kaynak: `HS_TrialBalanceNewHANA` (her şirket şemasında, 21 parametre). Prosedürün tamamı değil, istenen üç mekanizma taşındı. Genel desen: [learn/power-bi/erp-proseduru-modele-tasimak.md](../learn/power-bi/erp-proseduru-modele-tasimak.md).

| Prosedür parametresi | Modeldeki karşılığı | Varsayılan |
|---|---|---|
| `kapanisBakiye` | **Açılış / kapanış belgelerini göster** onay kutusu (`Gösterim` tek satırlık bağımsız tablo). İşaretli → `TransType -2/-3` dahil; boş → hariç | **işaretsiz** (= prosedürün `kapanisBakiye=0` varsayılanı) |
| `devreden` | `Devir Bakiye` ölçüsü (matriste **Açılış Bakiye**) + `Kapanış Bakiye` | devreden=1 karşılığı: dönem öncesi her zaman hesaplanır |
| `Currency` | `Para Birimi` bağlantısız tablosu (tek açılır liste: Tüm PB / Yerel / Sistem / her döviz kodu) + `Borç Ham`/`Alacak Ham` ölçülerinde `SWITCH` | Yerel PB (UPB) |
| `CariDetay` | `Hareket[CariAdi]`, `[CariKodu]`, `[CariTipi]` sütunları + alan parametresinde **Cari** girişi (tek kırılım girişi; para birimi kırılım değil, ölçü kolonu) | kapalı (seçilmezse cari kırılımı yok) |
| `acctcode1` / `acctcode2` | `Hesap Aralığı Başlangıç` / `Hesap Aralığı Bitiş` bağımsız tabloları + iki dilimleyici; `Borç`/`Alacak`/`Para Birimi` ölçülerinde `CALCULATE` filtresi | seçim yok (sınırsız) |
| `DateType` | taşınmadı (yalnız `RefDate` kullanılıyor; veride `TaxDate` farkı 60 satır) | — |
| `KebirMizan`, `negative`, `BAKIYESIZGOSTERME`, `StokDetay`, `enflasyonKayitlari`, `BPLId`, `LVL1/2`, `acctcode1/2`, `checkDuzeltme13`, `journalvoucher`, `HAREKETGORMEMIS`, `ReportType` | taşınmadı | — |

**Para Birimi açılır listesi** — SAP B1 mizan ekranındaki tek listenin karşılığı (`OADM`: MainCurncy = TRY, SysCurrncy = USD; 9 şirkette de aynı)

| Seçim | Kod | Kaynak kolon | Satır filtresi |
|---|---|---|---|
| Tüm PB (TPB) | `TPB` | satır TL ise `Debit`/`Credit`, değilse `FCDebit`/`FCCredit` | yok |
| Yerel PB (UPB) | `UPB` | `Debit` / `Credit` | yok |
| Sistem PB (SPB) | `SPB` | `SYSDeb` / `SYSCred` | yok |
| EUR / GBP / USD | kodun kendisi | `FCDebit` / `FCCredit` | `FCCurrency = kod` |

Döviz satırları sabit değil: `Hareket[ParaBirimi]`'nden üretilir, yeni bir döviz kullanılırsa liste kendiliğinden büyür. (Ekrandaki SEK bu kurulumun verisinde yok.)

Matriste **Para Birimi** kolonu seçime göre değişir: UPB'de `YerelPB`, SPB'de `SistemPB`, TPB'de satırdaki para birimi, tek PB seçiminde kodun kendisi.

### Tüm PB (TPB): karma satırlarda tutar gösterilmez

Bir matris satırı (firma, hesap grubu, hesap, cari…) birden fazla para birimi içeriyorsa **tutarlar boş bırakılır**; farklı para birimleri toplanmaz. `Karma PB` ölçüsü bunu denetler, `Borç`/`Alacak` boş döner, türevleri (Bakiye, Açılış, Kapanış) kendiliğinden boşalır. Para Birimi kolonu nedenini yazar: `Karma: EUR, TRY`.

UPB ve SPB'de bu durum oluşmaz (her satır tek para birimine çevrilmiştir); tek PB seçiminde de satırlar o para birimine süzülür.

**Etkisi (2026-11-12, açılış/kapanış hariç):**

| Kırılım | Karma (boş kalacak) | Toplam |
|---|---|---|
| Genel toplam | 4 para birimi → **boş** | — |
| Firma | **4** | 8 (hareketi olan) |
| Hesap (en alt) | **23** | 301 |

Yani TPB'de üst toplamlar ve 23 hesap boş görünür; 278 hesap tutarını gösterir.

Para birimi **kırılım seviyesi değildir** (hesap seviyesi dilimleyicisinde yer almaz); matriste yalnız ölçü kolonu olarak gösterilir. Karma satırların tutarı boş kalır — amaçlanan davranış budur. Tek bir para biriminin tutarları gerekiyorsa Para Birimi listesinden o kod seçilir (EUR / GBP / USD).

**Kontrol toplamları (2026-11-12, HANA; açılış/kapanış kutusu İŞARETSİZ)**

| Seçim | Borç | Alacak | Net |
|---|---|---|---|
| Yerel PB (UPB) | 4.158.967.882,92 | 4.158.967.882,92 | **0,00** |
| Sistem PB (SPB) | 84.562.959,20 | 84.562.959,20 | **0,00** |
| Tüm PB → TRY | 4.122.518.007,70 | 4.122.487.355,69 | 30.652,01 |
| Tüm PB → USD | 314.664,61 | 314.384,47 | 280,14 |
| Tüm PB → EUR | 534.679,43 | 534.679,43 | **0,00** |
| Tüm PB → GBP | 5.879,97 | 5.879,97 | **0,00** |
| EUR (tek PB) | 534.679,43 | 534.679,43 | **0,00** |
| GBP (tek PB) | 5.879,97 | 5.879,97 | **0,00** |
| USD (tek PB) | 314.664,61 | 314.384,47 | 280,14 |

Kutu **işaretliyken** (açılış/kapanış dahil): UPB 8.344.449.105,73 · SPB 170.148.850,83 (ikisi de dengeli).

Tek PB seçimindeki tutarlar, Tüm PB'deki aynı para biriminin tutarlarıyla birebir aynı — beklenen davranış.

⚠️ **Tüm PB modunda TRY ve USD netleri sıfır değil.** Nedeni veride doğrulandı: 4 karma para birimli fiş (bir satırı dövizli, karşı satırı TL) ve 3 satırda PB kodu girilmiş ama döviz tutarı boş bırakılmış. Prosedür de aynı sonucu verir. Denge kontrolü UPB ve SPB'de yapılır.

Yukarıdaki "Tüm PB → …" satırları para birimine göre gruplanmış **SQL referanslarıdır**; raporda TPB seçiliyken bu dökümün karşılığı yoktur (karma satırlar boş kalır). Raporda tek bir para biriminin toplamını görmek için Para Birimi listesinden o kodu seç: EUR / GBP / USD satırları bu tabloyla birebir tutmalı.

## Bilinen davranış: seviye seçim sırası (2026-11-24)

Hesap seviyesi dilimleyicisi bir **alan parametresidir**. Power BI, seçilen alanları `Hesap Seviyesi[Sıra]` sütununa göre değil, **kullanıcının tıklama sırasına** göre matrise yerleştirir. Önce Seviye 4 sonra Seviye 3 seçilirse kırılım `4 > 3` olur.

Dosyadan doğrulandı: Desktop hem dilimleyicinin kayıtlı seçimini hem matrisin satır alanlarını tıklama sırasıyla yazıyor.

- **Kullanırken:** seviyeleri **artan sırada** seç (önce 3, sonra 4). Yanlış sıraya girdiysen dilimleyiciyi temizleyip doğru sırayla seç.
- **Kullanıcı kararı (2026-11-24):** Bu davranışa dokunulmayacak. Değerlendirilip bırakılan seçenekler: seviye aralığı (başlangıç–bitiş) dilimleyicileri, küçük seviyeleri listeden gizlemek, sabit hiyerarşi.
- Power BI dilimleyicilerinde öğeleri "pasif/gri" yapmak mümkün değil; öğe ya listededir ya değildir.

> ⚠️ **Kayıtlı sırayı dosyadan düzeltmeye kalkma.** 2026-11-24'te denendi ve rapor açılmaz hâle geldi: `Values` / `decomposedIdentities.values` dizileri **dizi içinde dizi** yapısındadır, bir JSON aracından geçirilirken düzleşebilir. Ayrıntı ve doğru yöntem: [learn/programming/node-json-oku-degistir-yaz.md](../learn/programming/node-json-oku-degistir-yaz.md).

## Hesap aralığı (2026-11-24)

Sol panelde iki dilimleyici: **Hesap aralığı — başlangıç** ve **— bitiş**. İkisi de bağımsız tablodur; seçim yoksa o taraf uygulanmaz. Tek seçimli ve **arama kutuludur** (`general.selfFilterEnabled`) — yaklaşık 6.000 hesap kodu arasından yazarak bulunur.

Sıralama: başlangıç **artan** (küçük kod üstte), bitiş **azalan** (`query.sortDefinition` → `Descending`). İki sınır da listenin başındakinden seçilebilsin diye.

Karşılaştırma prosedürdeki gibi **metin sıralamasına** göre yapılır (`AcctCode >= :acctcode1 AND <= :acctcode2`). Hesap kodları farklı uzunlukta olduğu için sonuç sayısal sezgiden ayrılabilir:

| Aralık | Ne gelir |
|---|---|
| `1` → `2` | 1 ile başlayan bütün hesaplar (1.228 hesap) **ve** `2` kodunun kendisi |
| `100` → `200` | `100`, `10001`, `1000100001` … `198…` ve ayrıca `2` ile 15 haneli kök `100000000000000` |

Pratik kullanım: bir ana grubun tamamı için `1` → `2` gibi sınırlar seçilir. Davranış ERP ekranıyla birebir aynıdır (2026-11-24 doğrulandı).

## Ayraç ve kod gösterimi (2026-11-24)

- Hesap adı: `1000100001 > KASA HESABI TL` — ayraç **`-` yerine `>`**. Hesap adlarının 13.633'ünde `-` geçtiği için Excel'de "metni sütunlara böl" yanlış yerden ayırıyordu. `>` hiçbir hesap, cari ya da şirket adında geçmiyor (kontrol edildi).
- Cari adı: `CardCode > CardName` — cari kodu artık ada dahil, aynı ayraçla.
- Kök hesaplarda (Seviye 1) kod gösterilmez, yalnız ad.
- Şirket adı: `6010 > AYDINLI İNŞ.TURZ.SAN.TİC.` — kod `ADM1."GlblLocNum"` alanından.
  - ⚠️ Kolon adı **`GlblLocNum`** (iki `l`), `GlbLocNum` değil; `OADM`'de değil **`ADM1`**'de. Her şema için ADM1 tek satır, `OADM` ile `CROSS JOIN` edilir.
  - 2026-11-24 kontrolü: 9 şirkette de dolu, kodlar tekil (1020, 1052, 3010, 6010, 6020, 6030, 6040, 6060, 6080).
  - `Firma[FirmaAdi]`, `FirmaKodu` sütununa göre sıralanır. Kod boş kalırsa yalnız ad gösterilir.
  - Matristeki firma seviyesi, firma dilimleyicisi ve başlıktaki seçim özeti aynı biçimi kullanır.

## Varsayılan tarih aralığı

Tarih dilimleyicisinin kayıtlı varsayılanı: **yılın başı → bulunulan ayın başı** (şu an 01.01.2026 → 01.11.2026).

⚠️ Bu **kayıtlı bir değer**, kendiliğinden ilerlemez. Yıl ya da ay değişince raporu açıp dilimleyiciyi güncellemek ve kaydetmek gerekir. Gerçekten dinamik olması istenirse tarih tablosuna yenilemede hesaplanan bir "varsayılan dönem" bayrak sütunu eklenebilir; o durumda ikinci bir dilimleyici gerekir.

**Veri kontrolleri (2026-11-12, HANA)**
- Açılış fişi (`TransType = -2`): 1.924 satır. Dahil edildiğinde toplam borç 8,34 milyar; prosedürün varsayılanıyla (hariç) 4,16 milyar. `TransType = -3` (kapanış) veride henüz yok.
- `SYSDeb`/`SYSCred` dolu ve dengeli; sistem PB toplamı 169,2 milyon USD.
- Dövizli satır: 207 (EUR 53, USD 152, GBP 2).
- Cari: `JDT1.ShortName` yalnız `OCRD`'de karşılığı varsa gerçek caridir; kalan satırlarda muhasebe hesap kodudur ve cari sütunları boş kalır.
- Hesapların tamamı tek tip: **31 hesap tamamen carili, 270 hesap tamamen carisiz, karma hesap yok.**

**Cari kırılımında boş satır (düzeltildi, 2026-11-12)**

Cari seviyesi seçiliyken carisi olmayan hesapların altında adı boş bir satır çıkıyordu (hesabın kendisini tekrarlıyordu). `Cari Dışı Satır` ölçüsü bunu engelliyor:

```dax
Cari Dışı Satır = ISINSCOPE ( Hareket[CariAdi] ) && ISBLANK ( SELECTEDVALUE ( Hareket[CariAdi] ) )
```

`ISINSCOPE` cari gerçekten bir satır seviyesiyse doğru döner; değer de boşsa `Borç`, `Alacak` ve `Para Birimi` boş döner. Matris bütün değer kolonları boş olan satırı göstermez. `Bakiye` ve `Açılış Bakiye` bunlardan türediği için kendiliğinden boşalır.

Karma hesap olmadığı için **hiçbir tutar gizlenmez**: carisiz hesaplar zaten cari alt satırı üretmemeli.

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
