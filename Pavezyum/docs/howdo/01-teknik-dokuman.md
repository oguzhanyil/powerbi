# Üretim Tarihçe Raporu — Teknik Doküman

**Kapsam:** SAP Business One (PAV-CANLI) üzerinde parti/seri bazlı üretim zincirini gösteren Power BI raporunun mimarisi, proje yapısı, SQL katmanı, Power BI yöntemleri, dağıtım ve işletim.
**Okuyucu:** Raporu geliştirecek / bakımını yapacak teknik ekip.
**Tarih:** 20.10.2026

---

## 1. Özet

| Konu | Karar |
|---|---|
| Veri kaynağı | SAP B1 şirket veritabanı `PAV-CANLI` (SQL Server 2019, sunucu `SAP-SERVER`) |
| SQL nesneleri | Ayrı `rpt` şeması; SAP addon'u değil bu repodaki `.sql` dosyaları tek kaynak |
| Zincir hesabı | Şirket çapında önceden değil, **kullanıcının seçtiği kalem/parti için** istek anında (`rpt.fn_PartiZinciri`) |
| Power BI modu | Bileşik model: zincir **DirectQuery**, seçim listeleri ve ölçü formları **Import** |
| Seçim → SQL | Slicer'lar **dinamik M parametrelerine** bağlı (`pKalem`, `pPartiler`) |
| Bağlantı | On-premises data gateway `PAVEZYUM` (West Europe), Temel (SQL) kimlik doğrulama |
| Proje formatı | PBIP — model TMDL, rapor PBIR; git ile versiyonlanır |

**Neden bu mimari?** İlk tasarım (`HS_URETIM_PARTI_YOLLARI`) şirketteki her üretim yolunu satır satır önceden üretiyordu. Test veritabanında ~238 bin satırdı; PAV-CANLI'de ölçülen tahmin **~3,5 trilyon satır**. Sebep: bir üretim emri onlarca parti tüketip onlarca parti üretiyor ve SAP hangi girdinin hangi çıktıya gittiğini tutmuyor; her girdi her çıktının atası sayılıyor ve bu seviye seviye çarpılıyor. Bu yüzden zincir yalnız seçilen parti için kurulur.

---

## 2. Mimari (Architecture Diagram)

```mermaid
flowchart TB
  subgraph SAP["SAP B1 · SAP-SERVER / PAV-CANLI"]
    direction LR
    T1[("OWOR<br/>Üretim emirleri")]
    T2[("IGE1 / IGN1<br/>Çıkış / Giriş satırları")]
    T3[("OBVL · OIVL · IVL1 · OILM · ILM1<br/>Stok / parti hareketleri")]
    T4[("OBTN · OSRN · OITM<br/>Parti, seri, kalem")]
    T5[("OPCH · OPDN · OHEM<br/>Fatura, mal girişi, personel")]
    T6[("@HS_MSRMNTCONTFORM / 1<br/>Ölçü Kontrol Formu")]
  end

  subgraph RPT["rpt şeması (bu repo)"]
    direction LR
    V1["VIEW<br/>rpt.HS_URETIM_PARTI_KENARLARI"]
    P1["PROC<br/>rpt.UretimKenar_Yenile"]
    K1[("TABLE<br/>rpt.UretimKenar")]
    K2[("TABLE<br/>rpt.UretimParti")]
    F1["TVF<br/>rpt.fn_PartiZinciri(@Kalem, @Partiler)"]
    V2["VIEW<br/>rpt.OlcuKontrolFormu / Satir"]
    KM[("TABLE<br/>rpt.KodMetin")]
    SV[("TABLE<br/>rpt.SchemaVersion")]
  end

  GW{{"On-premises data gateway<br/>PAVEZYUM · West Europe"}}

  subgraph PBI["Power BI Service"]
    direction LR
    SM["Semantik model<br/>uretimtakipraporu"]
    R["Rapor + Uygulama"]
  end

  T1 & T2 & T3 & T4 --> V1
  V1 --> P1
  T3 & T5 --> P1
  T6 --> P1
  P1 --> K1 & K2
  K1 & K2 --> F1
  T6 & T5 & KM --> V2
  F1 -- "DirectQuery" --> GW
  K2 -- "Import (PartiListesi)" --> GW
  V2 -- "Import" --> GW
  GW --> SM --> R
```

**Bileşenler ve sorumlulukları**

| Bileşen | Sorumluluk |
|---|---|
| `rpt.HS_URETIM_PARTI_KENARLARI` | SAP hareketlerinden **kenar listesi**: tüketilen parti (Parent) → üretim emri → üretilen parti (Child). Parti/seri değerleme motorunun iki dalı (OBVL, ILM1) kullanılır; IGE1 = tüketim, IGN1 = üretim, `DocEntry + LineNum` ile eşlenir |
| `rpt.UretimKenar_Yenile` | View'ı kalıcı tablolara yazar (tek transaction, ~3–5 sn). Parti özelliklerini hesaplar: tip, miktarlar, üreten emir(ler), üretim tarihi, köken (tedarikçi), ölçü kontrol no |
| `rpt.UretimKenar` | Kenarların kalıcı kopyası; `Child` üzerinden indeksli (zincir geriye doğru kurulur) |
| `rpt.UretimParti` | Her parti için tek satır: `Tip` (H/YM/M), `TuketilenMiktar`, `UretilenMiktar`, `UretenOwor`, `UretimTarihi`, `Etiket`, `Koken*`, `OlcuKontrolNo` |
| `rpt.fn_PartiZinciri` | Seçilen kalem/parti için zinciri kurar; Matrix'in okuduğu tek DirectQuery kaynağı |
| `rpt.OlcuKontrolFormu / Satir` | Ölçü Kontrol Formu başlık ve ölçüm satırları (ipucu ve detay sayfası) |
| `rpt.KodMetin` | Form ekranındaki kodların metinleri (SAP'de tanımlı değil) |
| `rpt.SchemaVersion` | Hangi script hangi commit ile ne zaman deploy edildi |

---

## 3. Proje yapısı

Depo firma bazlıdır; bu proje `Pavezyum/` klasöründedir. Depo kökünde yalnız firma listesi (`README.md`), `.gitignore` ve `.mcp.json` (powerbi-modeling MCP sunucusu, Claude Code için) bulunur. Komutlar `Pavezyum/` içinden çalıştırılır.

```
Pavezyum/
├─ README.md                      Kısa kullanım + deploy
├─ sql/
│  ├─ 000_schema.sql              rpt şeması
│  ├─ 001_schema_version.sql      deploy geçmişi tablosu
│  ├─ tables/                     UretimKenar, UretimParti (+ ALTER ile eklenen kolonlar), KodMetin
│  ├─ views/                      kenar view'ı, ölçü kontrol view'ları
│  ├─ procs/                      rpt.UretimKenar_Yenile
│  ├─ functions/                  rpt.fn_PartiZinciri  (ÜRETİLİR — elle düzenlenmez)
│  ├─ data/                       ilk doldurma, KodMetin başlangıç değerleri
│  └─ jobs/                       SQL Agent job'ı (15 dk tazeleme; şu an kurulu değil)
├─ deploy/
│  ├─ environments.json           ortamlar (sunucu/DB/kullanıcı — şifre yok)
│  └─ Deploy-Sql.ps1              sıralı, idempotent deploy
├─ tools/
│  ├─ Gen-FnPartiZinciri.ps1      fonksiyonu üretir (20 seviye × 7 kolon tekrarlı)
│  ├─ Gen-PowerBI.ps1             PBIP'in ilk iskeleti (artık yalnız sıfırdan kurulumda)
│  ├─ patch-*.js                  Desktop'ın kaydettiği dosyalara uygulanan, tekrar çalıştırılabilir yamalar
│  ├─ assets/UretimTarihceIkon.svg Ana Sayfa ikonu
│  └─ docs-pdf/                   docs/howdo/*.md → PDF (npm install && node build.mjs)
├─ uretimtakipraporu.pbip
├─ uretimtakipraporu.SemanticModel/   TMDL (tablolar, ölçüler, parametreler)
├─ uretimtakipraporu.Report/          PBIR (sayfalar, görseller)
└─ docs/                          tarihçe + bu dokümanlar (howdo/, PDF'leri howdo/pdf/)
```

**Bileşen bağımlılıkları (Component Diagram)**

```mermaid
flowchart TB
  subgraph Kaynak["Kaynak kod (git)"]
    GEN1["tools/Gen-FnPartiZinciri.ps1"] -->|üretir| FN["sql/functions/rpt.fn_PartiZinciri.sql"]
    SQL["sql/tables · views · procs · data · jobs"]
    PATCH["tools/patch-*.js"] -->|günceller| PBIP["uretimtakipraporu.*  (TMDL + PBIR)"]
    GEN2["tools/Gen-PowerBI.ps1"] -.->|ilk iskelet| PBIP
  end
  DEP["deploy/Deploy-Sql.ps1"] -->|sırayla çalıştırır| SQL & FN
  DEP -->|kayıt| SV[("rpt.SchemaVersion")]
  DESK["Power BI Desktop"] <-->|açar / kaydeder| PBIP
  DESK -->|Yayımla| SVC["Power BI Service"]
  ENV["deploy/environments.json"] --> DEP
```

---

## 4. Zincir algoritması — `rpt.fn_PartiZinciri`

**Girdi:** `@ItemCode`, `@Partiler` (`|` ile ayrılmış parti listesi; boş / `__TUMU__` = parti seçilmedi).
**Çıktı:** Ağacın her **yaprağı** için bir satır. `Lvl1..Lvl20` yaprağa giden yol (Lvl1 = seçilen parti), `KalemAdiLvlk`, `UretimNoLvlk`, `OlcuKontrolNoLvlk`, `TipLvlk`, `TuketilenMiktarLvlk`, `UretilenMiktarLvlk` o yoldaki k. düğümün özellikleri; yaprağın köken bilgisi; `Derinlik`, `Tekrar`, `KesildiMi`.

### 4.1 Başlangıç partisi seçimi (Decision Tree)

```mermaid
flowchart TD
  A["Kalem + parti parametresi geldi"] --> B{"Parti listesi boş<br/>ya da __TUMU__ mü?"}
  B -- Hayır --> C["Listedeki partiler<br/>(bu kaleme ait olanlar)"]
  C --> D{"En az bir parti<br/>bu kaleme ait mi?"}
  D -- Evet --> OK["Seçilen partiler Lvl1"]
  D -- "Hayır (slicer'da eski seçim kaldı)" --> E
  B -- Evet --> E["Kalemin EN YENİ partisi<br/>(@Yil verilmişse o yıl oluşturulanlar arasından)"]
  E --> F["Sıralama:<br/>1) Üretilmiş partiler önce (Tip ≠ H)<br/>2) OlusturmaTarihi yeni → eski<br/>3) Parti no"]
  F --> Y{"Bu yılda parti<br/>bulundu mu?"}
  Y -- "Hayır" --> E2["Yıl dikkate alınmadan<br/>kalemin en yeni partisi"]
  E2 --> OK
  Y -- Evet --> OK
```

> Fonksiyon `rpt.fn_PartiZinciriYil(@ItemCode, @Partiler, @Yil)`. Eski iki parametreli `rpt.fn_PartiZinciri` bunu `@Yil = NULL` ile çağıran bir sarmalayıcıdır (yayındaki eski rapor sürümü için); rapor yeni sürümle yayımlandıktan sonra kaldırılabilir.

> Parti seçilmeden yalnız kalem seçildiğinde **1 parti** getirilir (`@MaxParti = 1`): 10 partide sorgu ~20 sn sürüyordu. Eski kural alfabetik parti no'ya bakıyordu ve `DVR`, `YOK`, `numune` gibi yer tutucu partileri seçiyordu (düzeltildi).

### 4.2 Ağacı kurma (Flow Diagram)

```mermaid
flowchart TD
  S["Lvl1 düğümleri = seçilen partiler<br/>(Açılacak = 1, Görüldü kümesine eklenir)"] --> L{"Seviye 20'nin altında mı?"}
  L -- Hayır --> OUT
  L -- Evet --> N["Açılacak her düğüm için:<br/>rpt.UretimKenar'da Child = düğüm olan kenarlar<br/>→ Parent partileri bir alt seviyeye ekle"]
  N --> Z{"Yeni düğüm eklendi mi?"}
  Z -- Hayır --> OUT
  Z -- Evet --> T["Her yeni düğüm için"]
  T --> G{"Bu parti aynı seçim altında<br/>daha önce açıldı mı?"}
  G -- Hayır --> A1["Açılacak = 1<br/>(alt ağacı sonraki turda açılır)"]
  G -- Evet --> A2["Açılacak = 0<br/>üretilmiş partiyse Tekrar = 1 → etikette ↻"]
  A1 & A2 --> M{"Toplam düğüm 200.000'i aştı mı?"}
  M -- Evet --> OUT
  M -- Hayır --> L
  OUT["Yapraklar: altında düğüm olmayanlar<br/>Her yaprak için ata zinciri (recursive CTE)<br/>→ Lvl1..Lvl20 ve seviye özelliklerine pivot"]
```

### 4.3 Düğüm durumları (State Diagram)

```mermaid
stateDiagram-v2
  [*] --> Eklendi: kenar bulundu
  Eklendi --> Acilacak: parti bu seçimde ilk kez görüldü
  Eklendi --> Tekrar: parti daha önce açıldı (↻)
  Acilacak --> Acildi: girdileri bir alt seviyeye eklendi
  Acilacak --> Yaprak: girdisi yok (hammadde / hiç üretilmemiş)
  Acilacak --> Kesildi: seviye 20 ya da 200.000 düğüm sınırı
  Tekrar --> Yaprak
  Acildi --> [*]
  Yaprak --> [*]
  Kesildi --> [*]: KesildiMi = 1
```

**Neden "tekrar eden dal bir kez açılır"?** Kullanıcı kararı: hammadde geçtiği her yerde görünmeli (tekrarsız ağaç reddedildi). Ama tam açılım PAV-CANLI'de tek partide milyarlarca satıra çıkıyor. Orta yol: parti her yerde görünür, alt ağacı yalnız ilk yerde açılır. En büyük zincir bu kuralla 6.011 satır / 1,8 sn.

### 4.4 Parti tipi (Decision Tree)

```mermaid
flowchart TD
  P["Parti"] --> Q{"Bir üretim emri<br/>bu partiyi ÜRETTİ mi?"}
  Q -- Hayır --> H["H — Hammadde<br/>(köken: ilk stok girişi → tedarikçi)"]
  Q -- Evet --> R{"Bu parti başka bir<br/>üretimde TÜKETİLDİ mi?"}
  R -- Evet --> YM["YM — Yarı mamul"]
  R -- Hayır --> M["M — Mamul"]
```

### 4.5 Miktarlar

View, bir üretim emrinin her girdisini her çıktısına bağladığı için aynı miktar o emrin her kenarında tekrar eder. Bu yüzden `rpt.UretimParti` miktarları **emir başına bir kez** alınıp toplanır:

- `UretilenMiktar` = partinin üretildiği emirlerdeki giriş miktarı (emir başına MAX, sonra toplam)
- `TuketilenMiktar` = partinin tüketildiği tüm emirlerdeki çıkış miktarı, **şirket çapında** (bu zincire özgü değil)

### 4.6 YM Kalem kökü ve köprü fonksiyonu

Üç fonksiyon aynı üreticiden (`tools/Gen-FnPartiZinciri.ps1`) gelir:

| Fonksiyon | Power BI'da | Ne döndürür |
|---|---|---|
| `rpt.fn_PartiZinciriYil(@Kalem, @Partiler, @Yil)` | (çekirdek) | Seçilen partinin zinciri; yaprak başına satır |
| `rpt.fn_PartiZinciriYM(@Kalem, @Partiler, @Yil)` | `ZincirYM` tablosu → YM Kalem listesi | Zincirdeki her dal × yolundaki her `Tip = YM` kalemi (Lvl2..20 satıra çevrilir) |

M / YM ayrımı (kullanıcı kararı, 2026-11-04) kalem kodu ya da SAP kalem grubuyla değil, `rpt.UretimParti.Tip` ile yapılır: Kalem / Parti / Yıl listesi (`PartiListesi`) `Tip = 'M'`, YM Kalem listesi `Tip = 'YM'`. Sonuç: tüketilmemiş YM partisi Kalem listesinde, demontajla geri kazanılan HM YM listesinde görünebilir.
| `rpt.fn_PartiZinciriKok(@Kalem, @Partiler, @Yil, @YMKalem)` | `UretimZinciri` (Matrix) | YM boşsa çekirdekle aynı; YM seçiliyse o YM'nin bu zincirdeki **tüm partileri kök** olur |

- **Neden filtre değil:** Satırları süzmek Matrix'in ilk seviyesini değiştirmez (ilk seviye her zaman zincirin kökü). YM'den başlamak için zincir YM partilerinden yeniden kurulur; YM seçimi `pYM` dinamik M parametresine bağlıdır (`ZincirYM[YMKalem]`). `ZincirYM` sorgusu `pYM`'yi kullanmaz, liste seçimle daralmaz.
- **Çoklu kök:** Parti listesi verilince en çok 500 kök (`@MaxPartiListe`); tüm kökler **tek tekrar havuzunu** paylaşır, alt ağaç bir kez açılır. Boyut ürün zincirini aşmaz. Kökler etiket sırasıyla eklenir (`ORDER BY ... P.Etiket`): NodeID sırası Matrix'teki sırayla aynı olur, ortak alt parti ekranda ilk görünen kökün altında açılır.
- **Sıralama:** `SiraLvl<k>` = grup (0 açılabilir, 1 hammadde, 2 tekrar ↻) + etiket; modelde `Lvl<k>` `sortByColumn: SiraLvl<k>` (`tools/patch-zincir-tekrar-sirasi.js`). Etiket ↻ işaretini içerdiği için her etiket tek anahtara gider (sortByColumn 1:1 şartı). Sınır: açılan yer BFS'te ilk karşılaşılan (en sığ) yerdir; daha derin ama ekranda daha yukarıdaki bir dalda ↻ görülebilir.
- **↻ satırının hammaddeleri:** ↻ satırına ek (sanal) hammadde satırları eklemek değerlendirildi (canlı PVT.B95: 2.403 satıra ~6.100 ek); performans için **yapılmadı** (kullanıcı kararı, 2026-11-04).
- **TEST → CANLI durumu:** `Test-Kopya.ps1 -Islem CanliyaAktar` sonrası `node tools/canli-durum-koru.js <rapor>`: dilimleyici kayıtlı seçimleri, Matrix açık satırları ve açılış sayfası canlının git'teki hâlinden geri alınır (testte kaydedilen seçimler canlıya taşınmaz).
- **Partiyi etiketten çıkarmak:** Parti no boşluk içerebilir (canlıda 12 parti); kök partiler etiket `rpt.UretimParti.Etiket` ile birebir eşlenerek bulunur.
- **Hammadde formu:** Mal girişi formlarındaki parti no SAP parti no'suyla eşleşmez (ör. form `26116`, SAP `202610`); üretim emri formları emrin ürününe yazılır. Bu yüzden yaprak için `TuketenUretimNo` / `TuketenOlcuKontrolNo` = yaprağı tüketen (bir üst) düğümün üretim emri ve formu. Canlıda hammadde kullanımlarının ~%10,6'sında dolu.
- **Detaya git:** Detay sayfasının drillthrough alanı `Lvl1`; kaynak görselde bu alan yoksa drillthrough çıkmaz. Hammaddeler tablosuna bu yüzden "Seçili Parti" (`Lvl1`) eklendi. `AktifFormNo` önce `TuketenOlcuKontrolNo` filtreli mi (tablodan) diye bakar, değilse Matrix'teki en derin seviyeyi kullanır.

---

## 5. Power BI — kullanılan yöntemler ve nedenleri

| Yöntem | Ne için | Neden bu yöntem |
|---|---|---|
| **Bileşik model** (DirectQuery + Import) | Zincir canlı, listeler hızlı | Zincir her seçimde SQL'de kurulur (DQ); slicer listesi ve form tabloları küçük ve sık değişmez (Import) |
| **Dinamik M parametreleri** `pKalem`, `pPartiler` | Slicer seçimini SQL fonksiyonuna taşımak | Matrix'in ihtiyacı olan veri ancak seçime göre üretilebilir; TMDL'de `parameterValuesColumn` + kolonda `extendedProperty ParameterMetadata` |
| **Yıl seçimi** `PartiListesi[Yil]` → `pYil` | Kalem/Parti listelerini partinin oluşturulduğu yıla göre daraltmak; parti seçilmezse "en yeni parti"yi o yıldan seçmek | Yıl = partinin SAP parti tablosundaki **oluşturma tarihi** (`OBTN/OSRN.CreateDate` → `rpt.UretimParti.OlusturmaTarihi`; üretim emri tarihi değil, yedek tarih yok). Değerler gerçek yıllar (2026, 2025, …), yeni→eski sıralı (`YilSira`). Slicer'da kayıtlı seçim yok; **zorunlu tek seçim** (`strictSingleSelect`) listenin ilkini, yani en yeni yılı kendisi seçer — yıl dönümünde bakım gerekmez. Desktop bir seçimi kaydederse `patch-yil-secimi` onu temizler. **Zincir yıla göre süzülmez** — atalar başka yıllarda oluşmuş olabilir; süzmek izlenebilirliği keser |
| `PartiListesi[Kalem]` = `KOD \| AD` | Slicer'da kod **ya da** adla arama | Slicer araması görünen metinde arar; M tarafı `Text.BeforeDelimiter` ile yalnız kodu fonksiyona gönderir |
| Parti parametresi **çoklu seçim + Tümünü seç** (`__TUMU__`) | Slicer'ın temizlenebilmesi | Tek seçimli ve zorunlu parametrede Power BI temizlemeyi uygulamıyordu; "boş" seçim artık `__TUMU__` olarak gider |
| Görsel etkileşimi **Parti → Kalem: NoFilter** | Kalem değiştirilebilsin | Aynı tablodaki slicer'lar birbirini daraltıyordu; Kalem → Parti filtresi korunur |
| **Lvl1..Lvl20 + gizli seviye kolonları + ISINSCOPE** ölçüleri | Matrix'te her seviyede o düğümün **kendi** değeri | Düz bir kolon her satırda yaprağın değerini taşır; Matrix'in hangi seviyede olduğunu yalnız `ISINSCOPE` söyler (`SWITCH(TRUE(), ISINSCOPE(Lvl20), MAX(XLvl20), … )`) |
| Satır **ara toplamları açık** | Üst seviyelerin değerleri görünsün | Kapalıyken kısa zincirlerde Matrix boş görünüyordu (kademeli düzende üst seviye değeri ara toplamdır) |
| Varsayılan açılım **Lvl1 + Lvl2** | Hızlı ilk açılış | 6 seviye açık kayıt, gateway'e 389 KB / 960 parametreli sorgular gönderiyordu |
| **Rapor sayfası ipucu** (Ölçü Kontrol İpucu) | Form özetini üzerine gelince göstermek | `ISFILTERED(Lvlk)` ile ipucunun hangi satırdan açıldığı bulunur (ipucu sayfasında `ISINSCOPE` çalışmaz) → `AktifFormNo` |
| İpucu yalnız **Ölçü Kontrol No** sütununda | Diğer hücrelerde gürültü olmasın | Resmi destek yok; genel ipucu %100 saydam + beyaz yazı, `OlcuKontrolNo` serisine rapor sayfası ipucu (topluluk yöntemi) |
| **Detaya git** (Ölçü Kontrol Formu sayfası) | Formu kalıcı, tam sayfa açmak | İpucu tıklanamaz; alan `UretimZinciri[Lvl1]`, **Tüm filtreleri koru** açık (Lvl filtreleri taşınsın) |
| **Katmanlı düğme** (şekil + metin + şeffaf düğme) | "Detaya git" düğmesinin metni görünsün | Düğmenin kendi metni Desktop'ta görünmüyordu; Ana Sayfa kartı da aynı yöntemle |
| **Seçimleri temizle** (ClearAllSlicers) | İki slicer'ı birlikte sıfırlamak | Kalem değişince eski parti seçimi kalıyordu |
| **Koşullu biçim** `TipRenk` | Tip sütununu renklendirmek (H yeşil, YM mavi, M mor) | Alan değerine göre yazı rengi |
| **Hammaddeler tablosu** (`Yaprak*` kolonları, `YaprakTip = H`) | Hammaddelere zinciri açmadan ulaşmak; tedarikçi/belge/tarih | Fonksiyon her dalın ucundaki partiyi ayrı kolonlarda döndürür → tek DQ sorgusu. Köken sütunları Matrix'ten çıkarıldı: `CONCATENATEX` + `HASONEVALUE` içeren bu ölçüler katlanamıyor, ekran başına 4 ayrı 389 KB / 960 parametreli sorgu üretiyordu. Tablo ↔ Matrix varsayılan çapraz filtre: hammadde seçilince Matrix o yola daralır |
| **Canlı özet şeridi** (tek çok satırlı kart) | Seçili parti, derinlik, dal, hammadde dalı, tedarikçi, tekrar | Tek görsel = seçim başına tek DQ sorgusu; Matrix'te satır seçilince o dala daralır |
| **PBIP (TMDL + PBIR) + git + yamalar** | Değişikliklerin izlenmesi ve tekrar üretilebilirliği | Dosyalar metin; Desktop'ın kaydettiği hâl esas alınır, değişiklikler `tools/patch-*.js` ile tekrar çalıştırılabilir uygulanır |

### 5.1 Seçimden ekrana (Sequence Diagram)

```mermaid
sequenceDiagram
  autonumber
  actor K as Kullanıcı
  participant R as Rapor (Power BI)
  participant M as Semantik model
  participant G as Gateway PAVEZYUM
  participant S as SQL Server (PAV-CANLI)

  K->>R: Kalem seç ("YM.95.005 | B95 …")
  R->>M: pKalem = seçilen değer (dinamik M parametresi)
  M->>M: M: KalemKodu = metnin "|" öncesi<br/>Sorgu = SELECT * FROM rpt.fn_PartiZinciri(N'…', N'__TUMU__')
  M->>G: DirectQuery (Matrix + özet şeridi)
  G->>S: SQL (fonksiyonu sarmalayan GROUP BY / TOP 1000001)
  S-->>G: satırlar (~0,1–2 sn)
  G-->>M: sonuç
  M-->>R: Matrix Lvl1 + Lvl2, özet şeridi
  K->>R: ▶ ile bir dalı aç
  R->>G: yeni DQ sorgusu (fonksiyon tekrar çalışır)
  G->>S: SQL
  S-->>R: o dalın satırları Matrix'e eklenir
  K->>R: Ölçü Kontrol No üzerine gel
  R->>M: İpucu sayfası ölçüleri (ISFILTERED → AktifFormNo)
  M-->>R: Form başlığı + ölçüm satırları (Import tablolar)
  K->>R: Satırı seç → "Detaya git: Ölçü Kontrol Formu"
  R-->>K: Detay sayfası (Lvl filtreleri taşınır)
```

### 5.2 Veri akışı (Data Flow Diagram)

```mermaid
flowchart LR
  subgraph Kaynak
    A1[("SAP hareketleri")]
    A2[("Ölçü Kontrol Formu")]
  end
  subgraph Hazirlik["Tazeleme (rpt.UretimKenar_Yenile)"]
    B1["Kenar listesi<br/>Parent → OWOR → Child"]
    B2["Parti özellikleri<br/>Tip · miktar · tarih · köken · form no"]
  end
  subgraph Depo["Kalıcı tablolar"]
    C1[("rpt.UretimKenar")]
    C2[("rpt.UretimParti")]
  end
  subgraph Istek["İstek anında"]
    D1["rpt.fn_PartiZinciri<br/>seçime göre ağaç"]
  end
  subgraph PowerBI["Power BI"]
    E1["UretimZinciri (DQ)<br/>Matrix · özet · ipucu seçimi"]
    E2["PartiListesi (Import)<br/>Kalem / Parti slicer"]
    E3["OlcuForm / OlcuFormSatir (Import)<br/>ipucu · detay"]
  end
  A1 --> B1 --> C1
  A1 --> B2
  A2 --> B2 --> C2
  C1 & C2 --> D1 --> E1
  C2 --> E2
  A2 --> E3
```

---

## 6. Dağıtım ve işletim

### 6.1 SQL deploy

```powershell
$env:SQLCMDPASSWORD = '...'
.\deploy\Deploy-Sql.ps1 -Env PAV-CANLI -WhatIf      # ne çalışacağını göster
.\deploy\Deploy-Sql.ps1 -Env PAV-CANLI -SkipJobs   # Agent job'ı olmadan
```

- Sıra: `sql/*.sql → tables → views → procs → functions → data → jobs`. Her dosya idempotent (`CREATE OR ALTER`, `IF NOT EXISTS`, `IF COL_LENGTH … ALTER`). İlk hatada durur.
- Her deploy `rpt.SchemaVersion`'a dosya + git commit ile yazılır. **Kural:** önce commit, sonra deploy.
- `rpt.fn_PartiZinciri.sql` elle değil `tools/Gen-FnPartiZinciri.ps1` ile üretilir.

### 6.2 Veri tazeleme

| Veri | Nasıl tazelenir | Şu anki durum |
|---|---|---|
| `rpt.UretimKenar`, `rpt.UretimParti` | `EXEC rpt.UretimKenar_Yenile;` (~3–5 sn) | **Elle.** SQL Agent servisi kapalı; açılırsa `Deploy-Sql.ps1` (SkipJobs olmadan) 15 dk job'ı kurar |
| Zincir (Matrix) | Her seçimde canlı | Tablolar tazelendikçe güncel |
| `PartiListesi`, `OlcuForm`, `OlcuFormSatir` | Power BI zamanlanmış yenileme | Service'te semantik model ayarlarından |

### 6.3 Power BI dosyalarını değiştirme kuralları

1. **Desktop açıkken dosyalara dokunulmaz** — Desktop kapanırken kendi hâlini diske yazar ve dışarıdan yapılan değişiklikleri siler.
2. Önce Desktop'ın kaydettiği hâl commit'lenir, sonra yama uygulanır, sonra yeniden commit.
3. Yamalar (`tools/patch-*.js`) tekrar çalıştırılabilir ve Desktop'ın kaydettiği görselleri korur (yalnız konum/biçim birleştirir).
4. Desktop raporu kaydederken **açık olan sayfayı açılış sayfası** yapar — yayımlamadan önce Ana Sayfa'da kaydedin.

### 6.4 Test ortamı ve canlıya aktarma

Geliştirmeler önce raporların **TEST kopyalarında** yapılır. TEST kopyası `ZZ_KK_TEST2`'ye bağlanır ve **yalnız Power BI Desktop'ta** kullanılır: yayımlanmaz, gateway gerekmez.

| | CANLI | TEST |
|---|---|---|
| Rapor | `uretimtakipraporu.pbip`, `yoneticipanosu.pbip` | `test/uretimtakipraporu_TEST.pbip`, `test/yoneticipanosu_TEST.pbip` |
| Veritabanı | `PAV-CANLI` | `ZZ_KK_TEST2` |
| SQL deploy ortamı | `-Env PAV-CANLI` | `-Env PAV-TEST` |
| Kullanım | Service (uygulama) | Desktop |

```mermaid
flowchart LR
  C["CANLI rapor"] -->|"Test-Kopya.ps1 -Islem Olustur"| T["TEST kopyası<br/>(ZZ_KK_TEST2)"]
  T -->|"Desktop'ta geliştir + dene<br/>SQL: Deploy-Sql -Env PAV-TEST"| T
  T -->|"Test-Kopya.ps1 -Islem CanliyaAktar"| C2["CANLI rapor"]
  C2 -->|"Desktop'ta kontrol → commit<br/>SQL: Deploy-Sql -Env PAV-CANLI<br/>→ Yayımla"| S["Power BI Service"]
```

```powershell
.\tools\Test-Kopya.ps1 -Islem Olustur                                # TEST kopyalarını canlıdan oluştur (varsa atlar)
.\tools\Test-Kopya.ps1 -Islem Olustur -Rapor yoneticipanosu -Force   # TEST'i canlıdan yeniden al (TEST'teki iş kaybolur)
.\tools\Test-Kopya.ps1 -Islem CanliyaAktar -Rapor uretimtakipraporu  # TEST'teki geliştirmeyi canlıya aktar
node tools/canli-durum-koru.js uretimtakipraporu                       # canlının kayıtlı seçimleri / açılış sayfası geri
```

- İki kopya arasındaki **tek fark veritabanı adıdır** (`SqlDatabase` parametresi ve Ana Sayfa alt bilgisi). Betik bu adı çevirir. Kimlik (`.platform`) ve Desktop önbelleği (`.pbi`) kopyalanmaz.
- Aktarma **aynalamadır**: TEST'te silinen görsel canlıdan da silinir. Canlıda commit'lenmemiş değişiklik varsa betik durur; böylece her aktarma `git` ile geri alınabilir.
- SQL değişiklikleri betikle taşınmaz. Sıra: `sql/` dosyasını değiştir → commit → `Deploy-Sql -Env PAV-TEST` → TEST raporunda dene → aktarırken `Deploy-Sql -Env PAV-CANLI`.
- **Şema farkı:** `ZZ_KK_TEST2`'deki Ölçü Kontrol Formu tablosunda `U_Onay`, `U_AnalizEdn`, `U_SupplyLot` alanları yok (addon sürümü farklı). `rpt.OlcuKontrolFormu` iki veritabanında da derlenecek biçimde yazıldı; TEST'te `Onay` boş gelir. Yeni SQL yazarken iki veritabanında da deploy edilmesi gerekir.

### 6.5 Gateway ve güvenlik

- Gateway `PAVEZYUM`, SAP-SERVER üzerinde, **West Europe**. Bağlantı: SQL Server, `SAP-SERVER` / `PAV-CANLI`, **Temel** kimlik doğrulama, **SSO kapalı** (açıkken `DM_GWPipeline_Gateway_ImpersonationError`), gizlilik **Kuruluş**.
- Bağlantıda şu an `sa` kullanılıyor; şifre Microsoft bulutunda saklanır. **Öneri:** yalnız `rpt` şemasını okuyabilen ayrı bir SQL kullanıcısı.
- West Europe kaydı ilk denemelerde `DMTS_CreateOrReplaceServiceBusRelayErrorCode` (HTTP 500) verdi; Australia Southeast'te kurulan gateway portalda görünmedi ve kullanılamadı. Kalıcı çözüm West Europe kaydı.

---

## 7. Bilinen sınırlar ve açık konular

| Konu | Açıklama |
|---|---|
| Çapraz bağlama | SAP girdi→çıktı eşleşmesini tutmadığı için bir emrin her girdisi her çıktısının atası sayılır (ör. OWOR 3524: 40 girdi × 40 çıktı = 1.600 kenar) |
| Döngüler | 57 parti dolaylı olarak kendi atası; ↻ ile kesilir |
| Tarih tutarsızlığı | Kenarların ~%25'inde girdi partisini üreten emir, tüketen emirden sonra tarihli |
| Demontaj emirleri (Type = D) | Söküm de üretim emri olarak kayıtlı → hammadde partisinin altında yarı mamul görünebilir (ör. HM.001 · 2025-D-1 ← YM.86.001). İşaretleme/hariç tutma kararı bekliyor |
| Mal girişi kontrol formları | Ekran `U_Batch`'e SAP parti no yerine kendi sıra numarasını yazıyor; yalnız birebir eşleşenler gösterilir |
| Kod metinleri | Durum A/I/İ, Giriş türü 1/3, Karar A/B, K/R N/B metinleri bilinmiyor → `rpt.KodMetin`'e eklenmeli |
| Derinlik | 20 seviye; aşan dallar `KesildiMi = 1` |
| Tek seçimde üst sınır | 200.000 düğüm |
