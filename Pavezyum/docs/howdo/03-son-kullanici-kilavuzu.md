# Üretim Tarihçe Raporu — Kullanıcı Kılavuzu

**Kimin için:** Raporu Power BI uygulamasından kullanan üretim, kalite ve planlama ekipleri.

---

## 1. Rapor ne işe yarar?

Bir ürün partisinin **hangi yarı mamullerden ve hangi hammadde partilerinden** üretildiğini, en baştaki tedarikçiye kadar tek ekranda gösterir.

Tipik kullanım:

- **Müşteri şikâyeti / kalite sorunu:** Şikâyet edilen partinin hangi hammadde partilerinden geldiğini ve tedarikçisini bulmak.
- **Kalite kontrol:** Zincirdeki her ara ürünün **Ölçü Kontrol Formu**na (ölçümler, karar) ulaşmak.
- **Üretim geçmişi:** Bir partinin hangi üretim emirlerinden (OWOR) geçtiğini görmek.

Rapor SAP Business One (PAV-CANLI) verisini kullanır; zincir her seçimde veritabanından **o an** hesaplanır.

---

## 2. Ekranlar

```mermaid
flowchart LR
  A["🏠 Ana Sayfa<br/>Üretim Tarihçe Raporu kartı"] -->|karta tıkla| B["🔗 Parti Zinciri<br/>Kalem / Parti seçimi + Matrix"]
  B -->|"Ölçü Kontrol No üzerine gel"| C["💬 Ölçü kontrol özeti<br/>(ipucu)"]
  B -->|"satırı seç → Detaya git"| D["📄 Ölçü Kontrol Formu<br/>tam sayfa"]
  D -->|Zincire dön| B
  B -->|Ana Sayfa| A
```

### 2.1 Ana Sayfa

- **Üretim Tarihçe Raporu** kartına tıklayın → Parti Zinciri açılır.
- Alttaki sayılar: raporda seçilebilen **kalem**, **mamul partisi** ve **yarı mamul partisi** sayısı.
- Sağdaki **Nasıl kullanılır** paneli bu kılavuzun kısa özetidir.

### 2.2 Parti Zinciri

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Parti Zinciri                                              [← Ana Sayfa] │
├──────────────────────────────────────────────────────────────────────────┤
│ [Yıl▾] [Kalem 🔍▾] [Parti 🔍▾] [YM Kalem 🔍▾] [Temizle] [▸ Detaya git …] │
├──────────────────────────────────────────────────────────────────────────┤
│ Seçili parti │ Zincir derinliği │ Dal │ Hammadde dalı │ Tedarikçi │ ↻   │
├──────────────────────────────────────────────────────────────────────────┤
│ Matrix: Lvl1 → Lvl2 → … (zincir)         │ Hammaddeler (tüm hammadde      │
│                                          │ partileri + tedarikçi, belge)  │
└──────────────────────────────────────────────────────────────────────────┘
```

**Kalem listesi:** Yalnız **mamuller**: zincirin tepesindeki, üretilip hiçbir üretimde kullanılmamış partilerin kalemleri. Mamul / yarı mamul ayrımı kalem kodundan değil, partinin zincirdeki konumundan yapılır; bu yüzden kullanılmamış (stokta ya da satılmış) bir YM partisi de burada çıkabilir.

**YM Kalem:** Seçilen ürünün zincirinde geçen **bütün yarı mamul kalemlerini** listeler (her seviyeden). Yarı mamul = üretilip başka bir üretimde kullanılan parti; demontajla geri kazanılıp tekrar kullanılan hammadde (ör. HM.001) de bu listede görünür. Birini seçince Matrix **o YM'den başlar**: ilk seviyede o YM'nin bu zincirdeki partileri, altında girdileri hammaddeye kadar. Üstteki ürün ve ara kalemler görünmez. Temizleyince zincir yeniden üründen başlar.

**Hammaddeler tablosu:** Seçilen partinin **bütün hammadde girişlerini** zinciri açmadan tek listede gösterir: hammadde, parti, ad, tedarikçi, belge türü/no, tarih, **Tüketen Üretim No** (hammaddeyi kullanan üretim emri), o emrin **Ölçü Kontrol No**'su ve kaç dalda kullanıldığı. Bir satıra tıklayınca Matrix **o hammaddeye giden yollara** daralır; tekrar tıklayınca eski hâline döner. Matrix'te bir satır seçerseniz tablo da o dalın hammaddelerine daralır. Satır seçip **Detaya git** ile tüketen üretim emrinin ölçü kontrol formu açılır.

---

## 3. Adım adım kullanım

```mermaid
flowchart TD
  S(["Başla"]) --> Y["Yıl seçin<br/>(varsayılan: en yeni yıl)"]
  Y --> K["Kalem kutusunda kod ya da ad yazın<br/>ör. 'parlatıcı' veya 'PVT.Pr67'"]
  K --> P{"Belirli bir parti mi<br/>arıyorsunuz?"}
  P -- Evet --> P1["Parti kutusundan partiyi seçin"]
  P -- Hayır --> P2["Boş bırakın:<br/>kalemin seçilen yıldaki<br/>en son oluşturulan partisi gelir"]
  P1 & P2 --> M["Matrix'te ▶ ile dalları açın<br/>(hammaddeye doğru iner)"]
  M --> Q{"Ne görmek istiyorsunuz?"}
  Q -- "Hammadde / tedarikçi" --> T["Sağdaki Hammaddeler tablosu<br/>(açmadan, tek listede)<br/>satıra tıkla → yolu Matrix'te gör"]
  Q -- "Kalite özeti" --> O["Ölçü Kontrol No hücresinin<br/>üzerine gelin"]
  Q -- "Formun tamamı" --> D["Satırı seçin →<br/>'Detaya git: Ölçü Kontrol Formu'"]
  Q -- "Başka kalem" --> C["'Seçimleri temizle' → baştan"]
  C --> K
```

**İpuçları**

- **Yıl** kutusu, partinin SAP'de **oluşturulduğu yıla** göre Kalem ve Parti listelerini daraltır. Her zaman bir yıl seçilidir; rapor **en yeni yıl** seçili açılır (yıl değişince kendiliğinden yeni yıla geçer).
- Yıl **zinciri süzmez**: seçtiğiniz partinin hammaddeleri önceki yıllarda alınmış olsa da Matrix'te görünür.
- Kalem kutusu **kodu ve adı birlikte** gösterir (`YM.95.005 | B95 …`); ikisiyle de arayabilirsiniz.
- Başka kaleme geçerken önce **Seçimleri temizle**'ye basın. Basmazsanız ve eski parti yeni kaleme ait değilse rapor yeni kalemin en son partisini gösterir.
- Matrix ilk açıldığında **iki seviye** görünür. Daha derini ▶ ile açın; her açılım kısa bir yükleme yapar (genelde 0,5 sn'nin altında).
- Masaüstü Power BI'da düzenleme modundaysanız düğmelere **Ctrl + tıklama** ile basın.

---

## 4. Matrix'teki bilgiler ne anlama gelir?

### 4.1 Satırlar (Lvl1, Lvl2, …)

| Gösterim | Anlamı |
|---|---|
| **Lvl1** | Seçtiğiniz parti (zincirin tepesi) |
| **Lvl2, Lvl3, …** | Bir üst satırdaki partiyi üreten üretim emrine **giren** partiler |
| `YM.Pr27 · 20261012` | Kalem kodu ve parti numarası |
| `(OWOR 3657)` | Bu partiyi **üreten** üretim emri no'su. Birden fazlaysa virgülle (`3508, 3513, 3515`) |
| `↻` | Bu parti zincirde daha önce (yukarıda) açıldı; tekrar açılmaz. Detayı ilk geçtiği yerde görün |

**Sıralama:** Bir satırın altındaki kırılım şu sırayla gelir: önce **açılabilir** yarı mamuller (altı burada açık), sonra **hammaddeler**, en sonda **↻ tekrarlar**. Her grup kendi içinde alfabetiktir. Böylece altı açık olan parti kırılımın en üstündedir.

```
YM.95.001 · 767
├─ YM.86.008 · 24249 (OWOR 1522)      ← açılabilir
├─ YM.86.008 · 24254 (OWOR 1526)
├─ HM.006 · 20241108                  ← hammadde
└─ YM.86.008 · 24244 (OWOR 1501) ↻    ← tekrar: altı yukarıda açık
```

Bir parti birden fazla yerde geçiyorsa altı, zincirde **ilk karşılaşılan** yerde açılır; YM Kalem seçiliyken bu, ekranda ilk görünen YM partisidir. ↻ satırına tıklamak Hammaddeler tablosunu doldurmaz (o satırın altı yoktur); hammaddeler için partinin açık olduğu yere tıklayın.

### 4.2 Sütunlar

| Sütun | Anlamı | Örnek |
|---|---|---|
| **Kalem Adı** | Satırdaki partinin kalem adı | Lastik parlatıcı Karışım |
| **Üretim No** | Partiyi üreten üretim emri no'su; hammaddede boş | 3657 |
| **Ölçü Kontrol No** (mavi) | Partinin Ölçü Kontrol Formu rapor no'su; üzerine gelince özeti açılır | 1224 |
| **Tip** | **H** (yeşil) hammadde · **YM** (mavi) yarı mamul · **M** (mor) mamul | YM |
| **Tüketilen Miktar** | Bu partiden **tüm üretimlerde** toplam tüketilen miktar | 5.000 |
| **Üretilen Miktar** | Bu partinin üretimde elde edilen miktarı | 5.000 |
| **Tedarikçi** | Hammaddenin satın alındığı firma (yalnız hammadde satırında) | Teokim Kimya |
| **Belge Türü / Belge No** | Hammaddenin ilk giriş belgesi | Satın Alma Faturası / 2865 |
| **Köken Tarihi** | O belgenin tarihi | 18.03.2025 |

> **Tüketilen Miktar** yalnız bu zincire değil, partinin **bütün** üretimlerdeki kullanımına aittir. Bir hammadde partisi birçok ürüne girmişse buradaki sayı hepsinin toplamıdır.

### 4.3 Özet şeridi

| Kutu | Anlamı |
|---|---|
| Seçili parti | Lvl1'deki parti |
| Zincir derinliği | Hammaddeye kadar en uzun yolun seviye sayısı |
| Dal sayısı | Ağacın uç noktası (satır) sayısı |
| Hammadde dalı | Hammaddeyle biten dal sayısı |
| Tedarikçi | Zincirdeki farklı tedarikçi sayısı |
| Tekrar eden (↻) | Daha önce açıldığı için tekrar açılmayan dal sayısı |

Matrix'te bir satırı **seçerseniz** şerit yalnız o dalın sayılarını gösterir; seçimi kaldırınca tüm zincire döner.

---

## 5. Ölçü Kontrol Formu

**Özet (üzerine gelince):** Ölçü Kontrol No hücresinin üzerine gelin. Rapor no, ürün/parti, giriş türü, durum, karar, kabul/red sayıları, oluşturan, üretim şefi, tarih ve ölçüm satırları (kontrol alanı, nominal değer, toleranslar, ölçümler, K/R) görünür. Formu olmayan partide "ölçü kontrol formu yok" yazar.

**Tam form:** Matrix'te satırı seçip **Detaya git: Ölçü Kontrol Formu**'na basın (ya da satıra sağ tık → *Detaya git*). Sayfada ayrıca **kabul / tamir / hata miktarları** ve **açıklama** bulunur. **Zincire dön** ile geri gelirsiniz.

| Kısaltma | Anlamı |
|---|---|
| K/R | Ölçüm sonucu: **K** = Kabul. Diğer kodlar ekrandaki kod olarak görünür |
| Nom. Değeri | Hedef değer |
| Tolerans (+) / (−) | Hedefin üstünde / altında kabul edilen sapma |
| KNS | Kontrol numune sınıfı (örn. İnce Toz) |

---

## 6. Sık sorulan sorular

**Matrix'te başlıklar var ama satır yok.**
Seçimi temizleyip kalemi yeniden seçin. Devam ederse sayfayı yenileyin. Kalemin hiç üretim hareketi yoksa zincir yalnız tek satırdır.

**Aynı hammadde partisi birkaç yerde görünüyor.**
Doğru: o parti zincirin birden fazla adımında kullanılmış. Hammaddeler geçtiği her yerde gösterilir.

**Bazı satırların sonunda ↻ var, altı açılmıyor.**
O parti zincirde daha yukarıda zaten açıldı. Aynı alt ağaç tekrar gösterilmez; ilk geçtiği yere bakın.

**Hammadde seçtim, altında yarı mamul çıktı.**
Bu parti bir **demontaj (söküm)** emriyle, bir yarı mamul sökülerek geri kazanılmış. Altında görünen, söküldüğü yarı mamuldür.

**Ölçü Kontrol No boş.**
O parti için Ölçü Kontrol Formu doldurulmamış ya da (mal girişi formlarında) form SAP parti numarasıyla eşleşmiyor.

**Hammaddeler tablosundaki Ölçü Kontrol No neden hammaddenin kendi formu değil?**
Mal girişi formlarına yazılan parti numarası SAP'deki parti numarasıyla aynı değil, bu yüzden hammadde partisi kendi formuna bağlanamıyor. Tabloda, hammaddeyi **tüketen üretim emrinin** formu gösterilir; o emir için form girilmemişse boştur.

**YM Kalem seçince Matrix'te çok sayıda parti var.**
Doğru: seçilen ürünün zincirinde o YM'nin kaç partisi kullanıldıysa hepsi ilk seviyede görünür. Aynı alt parti birden fazla YM partisinin altında geçerse yalnız ilk yerde açılır (↻).

**Tedarikçi neden yalnız bazı satırlarda var?**
Tedarikçi bilgisi yalnız **hammadde** satırlarında olur; ara ürünlerin tedarikçisi yoktur, kendi üretim emirleri vardır.

**Veriler ne zaman güncellenir?**
Zincir her seçimde veritabanından hesaplanır. Yeni üretim emirlerinin zincire girmesi için veritabanındaki hazırlık tablolarının tazelenmesi gerekir; kalem/parti listesi ve ölçü kontrol formları raporun yenileme saatlerinde güncellenir. Yeni bir partiyi göremiyorsanız rapor sorumlusuna bildirin.
