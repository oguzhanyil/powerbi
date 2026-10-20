# Üretim Tarihçe Raporu — Süreç Dokümanı

**Kapsam:** SAP B1'deki üretim ve kalite süreçlerinin rapordaki parti ağacına nasıl dönüştüğü; gerçek PAV-CANLI verisiyle örnekler, karar kuralları ve veride tespit edilen durumlar.
**Okuyucu:** Üretim, kalite ve planlama süreç sahipleri; SAP danışmanları.
**Veri tarihi:** 20.10.2026 (PAV-CANLI)

---

## 1. Süreç: SAP'de bir parti nasıl oluşur, rapor onu nasıl izler?

### 1.1 İş akışı (Flow Diagram)

```mermaid
flowchart TD
  A["Satın alma<br/>Mal girişi (OPDN) / Fatura (OPCH)"] --> B["Hammadde partisi stokta<br/>(Tip H)"]
  B --> C["Üretim emri (OWOR)<br/>Planlandı → Serbest"]
  C --> D["Bileşen çıkışı (IGE1)<br/>hangi partiler tüketildi"]
  D --> E["Üretimden giriş (IGN1)<br/>yeni parti oluştu"]
  E --> F{"Ölçü Kontrol Formu<br/>dolduruldu mu?"}
  F -- Evet --> G["Form: U_DocEntry = OWOR<br/>U_Batch = üretilen parti"]
  F -- Hayır --> H["Raporda Ölçü Kontrol No boş"]
  G & H --> I{"Üretilen parti başka bir<br/>üretimde kullanıldı mı?"}
  I -- Evet --> J["Yarı mamul (YM)<br/>→ C adımına girdi olur"]
  I -- Hayır --> K["Mamul (M)<br/>zincirin tepesi"]
  J --> C
```

Rapor bu akışı **geriye doğru** okur: bir mamul partisinden başlar, onu üreten emre giren partilere, onları üreten emirlere … hammadde partisine ve tedarikçisine kadar iner.

### 1.2 Üretim emri ve parti yaşam döngüsü (State Diagram)

```mermaid
stateDiagram-v2
  state "Üretim emri (OWOR)" as E {
    state "Planlandı" as Plan
    state "Serbest" as Serbest
    state "Kapalı" as Kapali
    state "İptal" as Iptal
    [*] --> Plan
    Plan --> Serbest: onay
    Serbest --> Kapali: tamamlandı
    Plan --> Iptal
    Serbest --> Iptal
  }
  state "Parti" as P {
    state "Stokta" as Stokta
    state "Tüketildi" as Tuketildi
    [*] --> Stokta: mal girişi / üretimden giriş
    Stokta --> Tuketildi: bileşen çıkışı (başka emir)
    Stokta --> Stokta: kısmi tüketim
  }
```

Rapora yalnız **gerçekleşmiş hareketler** girer: bir partiyi tüketen bileşen çıkışı ile aynı emrin üretimden girişi. Planlanmış ama hareketi olmayan emirler zincirde görünmez.

### 1.3 Parti tipi nasıl belirlenir? (Decision Tree)

```mermaid
flowchart TD
  P["Parti"] --> Q{"Herhangi bir üretim emri<br/>bu partiyi üretti mi?"}
  Q -- Hayır --> H["H — Hammadde<br/>köken: ilk stok girişi (tedarikçi, belge, tarih)"]
  Q -- Evet --> R{"Başka bir üretimde<br/>tüketildi mi?"}
  R -- Evet --> YM["YM — Yarı mamul"]
  R -- Hayır --> M["M — Mamul"]
```

> Tip **kalem koduna değil, partinin hareketlerine** bakar. `HM.` ile başlayan bir kalemin partisi bir üretim emriyle oluşmuşsa YM olarak görünür (bkz. örnekteki HM.069 ve bölüm 4).

---

## 2. Veriden tespit edilen yapı

| Ölçü | Değer |
|---|---|
| Üretim zinciri kenarı (tüketilen parti → emir → üretilen parti) | 63.113 |
| Zincire giren üretim emri | 3.597 |
| Parti | 9.268 |
| — Hammadde (H) | 626 |
| — Yarı mamul (YM) | 7.886 |
| — Mamul (M) | 756 |
| Raporda seçilebilen kalem | 244 |
| Ölçü Kontrol No'su bulunan parti | 988 |
| Ölçü Kontrol Formu / ölçüm satırı | 1.223 / 4.340 |

**Neden ağaç bu kadar büyüyor?** SAP bir emirde hangi girdi partisinin hangi çıktı partisine gittiğini tutmaz. Rapor bu yüzden bir emrin **her girdisini her çıktısının atası** sayar. Örnek: OWOR 3524, 40 parti tüketip 40 parti üretmiş → 1.600 bağlantı. Bu çarpım seviye seviye büyüdüğü için şirketteki tüm yolları önceden saymak ~3,5 trilyon satır eder; rapor bu yüzden ağacı yalnız **seçilen parti** için kurar.

---

## 3. Örnek: `PVT.Pr67.` — Lastik Parlatıcı 5 kg · parti `20261012`

Raporda Kalem = `PVT.Pr67.`, Parti = `20261012` seçildiğinde kurulan ağaç (9 dal, 8 seviye, 7 hammadde girişi, 4 tedarikçi):

```mermaid
flowchart TD
  L1["<b>Lvl1</b> · PVT.Pr67. · 20261012 · M<br/>Lastik Parlatıcı 5 kg · OWOR 3659"]
  L2["<b>Lvl2</b> · YM.Pr27. · 20261012 · YM<br/>Lastik Parlatıcı Dolum · OWOR 3658"]
  L3["<b>Lvl3</b> · YM.Pr27 · 20261012 · YM<br/>Lastik parlatıcı Karışım · OWOR 3657"]
  H1["HM.061 · 20250318 · H<br/>Teosil 1060<br/>Teokim Kimya · Fatura 2865 · 18.03.2025"]
  H2["HM.067 · 20250617 · H<br/>Gliserin<br/>Yiğitoğlu Kimya · Fatura 3501 · 17.06.2025"]
  L4["<b>Lvl4</b> · HM.069 · 20260818 · YM<br/>Cila (Waks) · OWOR 3518<br/><i>hammadde kodu, ama üretilmiş</i>"]
  L5["<b>Lvl5</b> · YM.Pr27 · 20260818 · YM<br/>Lastik parlatıcı Karışım · OWOR 3508, 3513, 3515"]
  H3["HM.061 · 20250318 · H<br/>Teokim · Fatura 2865"]
  H4["HM.067 · 20250404 · H<br/>Yiğitoğlu · Fatura 3065"]
  H5["HM.067 · 20250617 · H<br/>Yiğitoğlu · Fatura 3501"]
  H6["HM.069 · 20250313 · H<br/>Cila (Waks)<br/>Mıro Kozmetik · Fatura 2870"]
  H7["HM.078 · 20250424 · H<br/>Resin (ithal)<br/>Hong Kong Leyag · Fatura 3224"]
  L6["<b>Lvl6</b> · YM.Pr27. · 20260818 · YM<br/>Lastik Parlatıcı Dolum · OWOR 3509, 3512, 3514"]
  R1["YM.Pr27 · 20260818 ↻<br/><i>yukarıda (Lvl5) açıldı</i>"]
  L7["<b>Lvl7</b> · PVT.Pr67 · 20260818 · YM<br/>Lastik Parlatıcı 25 kg · OWOR 3510, 3511"]
  R2["YM.Pr27. · 20260818 ↻<br/><i>yukarıda (Lvl6) açıldı</i>"]

  L1 --> L2 --> L3
  L3 --> H1 & H2 & L4
  L4 --> L5
  L5 --> H3 & H4 & H5 & H6 & H7 & L6
  L6 --> R1 & L7
  L7 --> R2

  classDef m fill:#EDE9FE,stroke:#7C3AED,color:#1E1B4B
  classDef ym fill:#DBEAFE,stroke:#2563EB,color:#0F172A
  classDef h fill:#D1FAE5,stroke:#059669,color:#064E3B
  classDef tekrar fill:#F1F5F9,stroke:#94A3B8,color:#475569,stroke-dasharray: 4 3
  class L1 m
  class L2,L3,L4,L5,L6,L7 ym
  class H1,H2,H3,H4,H5,H6,H7 h
  class R1,R2 tekrar
```

**Bu ağaç ne söylüyor?**

1. **Nihai ürün** (Lvl1): 5 kg'lık Lastik Parlatıcı, OWOR 3659 ile 12.10.2026'da üretilmiş.
2. **Ara adımlar**: Dolum (OWOR 3658) ← Karışım (OWOR 3657). Karışım üç girdi kullanmış: iki hammadde (Teosil 1060, Gliserin) ve bir **Cila (Waks)** partisi.
3. **Hammadde kodu, ama üretilmiş**: `HM.069 · 20260818` OWOR 3518 ile **üretilmiş** — bu yüzden tipi YM ve altı açılıyor. Kalem kodu hammadde, ama bu parti bir üretim emrinden çıkmış (yeniden işleme / ambalaj değişimi gibi).
4. **Aynı hammadde iki yerde**: `HM.061 · 20250318` hem Lvl4'te hem Lvl6'da görünür. Hammadde partileri geçtiği **her yerde** gösterilir.
5. **Döngü (↻)**: 18.08.2026 tarihli partilerde `YM.Pr27 → YM.Pr27. → PVT.Pr67 → YM.Pr27.` kalemleri birbirinin girdisi olmuş. Rapor sonsuza inmemek için aynı partinin alt ağacını **yalnız ilk yerde açar**, sonraki yerlerde etiketin sonuna **↻** koyar. Muhtemel neden: tarih bazlı parti numaraları (`20260818`) farklı kalemlerde aynı gün kullanılmış ve aynı emirlerde birlikte hareket görmüş; SAP'deki kayıtların kontrol edilmesi önerilir.
6. **Köken**: 7 hammadde girişi 4 tedarikçiden: Teokim Kimya, Yiğitoğlu Kimya, Mıro Kozmetik, Hong Kong Leyag (hepsi satın alma faturası).

**Raporun Matrix'teki karşılığı** (kısaltılmış):

| Lvl | Parti | Tip | Üretim No | Tedarikçi |
|---|---|---|---|---|
| 1 | PVT.Pr67. · 20261012 | M | 3659 | |
| 2 | └ YM.Pr27. · 20261012 | YM | 3658 | |
| 3 | &nbsp;&nbsp;└ YM.Pr27 · 20261012 | YM | 3657 | |
| 4 | &nbsp;&nbsp;&nbsp;&nbsp;├ HM.061 · 20250318 | H | | Teokim Kimya |
| 4 | &nbsp;&nbsp;&nbsp;&nbsp;├ HM.067 · 20250617 | H | | Yiğitoğlu Kimya |
| 4 | &nbsp;&nbsp;&nbsp;&nbsp;└ HM.069 · 20260818 | YM | 3518 | |
| 5 | &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;└ YM.Pr27 · 20260818 | YM | 3508, 3513, 3515 | |
| … | … | | | |

---

## 4. Özel durumlar

### 4.1 Demontaj (söküm) emri — "hammadde altında yarı mamul"

`HM.001` (Amorf Bor Oksit) seçildiğinde gelen `2025-D-1` partisi **OWOR 1613** ile oluşmuş; emrin türü **D = Demontaj**:

| Hareket | Kalem | Parti | Miktar |
|---|---|---|---|
| Tüketilen (sökülen) | YM.86.001 — B86 SHS Karışım ve Ateşleme | YM.86.001.2025-D-1 | 4.480 |
| Üretilen (geri kazanılan) | **HM.001** — Amorf Bor Oksit | 2025-D-1 | 5.600 |
| Üretilen (geri kazanılan) | HM.002 — Magnezyum Granül | 2025-D-1 | 3.360 |

```mermaid
flowchart LR
  subgraph Normal["Normal üretim (Type P / S)"]
    direction LR
    a1["Hammadde"] -->|tüketilir| a2["OWOR"] -->|üretilir| a3["Yarı mamul"]
  end
  subgraph Demontaj["Demontaj (Type D)"]
    direction LR
    b1["Yarı mamul"] -->|sökülür| b2["OWOR"] -->|geri kazanılır| b3["Hammadde"]
  end
```

Rapor her iki durumu da "tüketilen → üretilen" olarak okur; bu yüzden geri kazanılmış hammadde partisinin altında, söküldüğü yarı mamul görünür. Bu **doğru** bir izlenebilirlik bilgisidir (bu hammadde o yarı mamulden geri kazanıldı), ama ters görünebilir.

- PAV-CANLI'de 3.703 emrin **16'sı** demontaj; hammadde üreten emir **5** tane.
- Bu partilerin raporda ayrıca işaretlenmesi (`DEMONTAJ` etiketi) ya da zincirden çıkarılması kararı açıktır.

### 4.2 Parti seçilmezse hangi parti gelir? (Decision Tree)

```mermaid
flowchart TD
  A["Kalem seçildi, Parti boş"] --> B["Kalemin partileri"]
  B --> C{"Üretilmiş parti var mı?<br/>(Tip ≠ H)"}
  C -- Evet --> D["Üretilmiş partiler arasından<br/>en son üretim tarihi"]
  C -- Hayır --> E["Hammadde partileri arasından<br/>en son giriş tarihi"]
  D & E --> F["Bu parti Lvl1 olur"]
```

Önceki kural parti numarasının alfabetik sırasına bakıyordu ve `DVR`, `YOK`, `numune` gibi yer tutucu partileri seçiyordu (ör. HM.001'de tek satırlık zincir). Düzeltmeden sonra HM.001 → 416 satır, YM.AlB.007 → 5.529 satır.

### 4.3 Kalite: Ölçü Kontrol Formu

Formlar üretilen partiye **emir + parti** ile bağlanır (`U_DocEntry` = OWOR DocEntry, `U_Batch` = üretilen parti). Yalnız emirle bağlamak, o emrin ürettiği her partiye emrin bütün formlarını yazardı (OWOR 3523: 36 parti, 36 form).

**Örnek — Rapor No 1224** (YM.95.005 · YM.95.005.26042 · OWOR 3171):

| Alan | Değer |
|---|---|
| Durum / Giriş türü | Kapalı / Proses Kontrol |
| Karar | Kabul — Parti / Numune kusursuz olarak kabul edilmiştir |
| Kabul / Red / Numune | 2 / 0 / 1 |
| Oluşturan / Üretim şefi / Teslim eden | Zeynep DURMAZ / Yakup Belirmiş / OPR.20 |

| # | Kontrol alanı | Nominal | Tol + | Tol − | Ölçü 1 | K/R |
|---|---|---|---|---|---|---|
| 1 | %B | 96,00 | 1,00 | 1,00 | 95,28 | K |
| 2 | %Mg | 0,75 | 0,75 | 0,75 | 0,88 | K |
| 3 | %Nem Tayini | 0,50 | 0,50 | 0,50 | 0,81 | K |
| 6 | pH | 6,00 | 1,00 | 2,00 | 4,00 | K |
| 8 | BET (Yüzey Alanı) | 20,00 | 10,00 | 11,00 | 16,24 | K |

```mermaid
flowchart TD
  F["Ölçü Kontrol Formu"] --> T{"U_Doctype"}
  T -- "Üretim Siparişi" --> P["OWOR + U_Batch ile<br/>üretilen partiye bağlanır<br/>(985 / 987 form eşleşti)"]
  T -- "Mal girişi / diğer" --> G{"U_DistNum ya da U_Batch<br/>SAP parti no ile aynı mı?"}
  G -- Evet --> H["Hammadde partisine bağlanır"]
  G -- Hayır --> X["Bağlanamaz<br/>(ekran U_Batch'e kendi sıra no'sunu yazıyor)"]
```

---

## 5. Veride tespit edilen ve süreç sahiplerine iletilmesi gereken durumlar

| # | Durum | Etki | Öneri |
|---|---|---|---|
| 1 | Bir emrin girdileri ile çıktıları arasında parti eşleşmesi tutulmuyor | Her girdi her çıktının atası görünür; ağaçlar gerçeğinden geniş | Kritik ürünlerde girdi–çıktı eşleşmesini tutan bir alan/süreç değerlendirilebilir |
| 2 | 57 parti dolaylı olarak kendi atası (döngü) | Raporda ↻ | Aynı gün tarihli parti numaralarının farklı kalemlerde kullanımı kontrol edilmeli |
| 3 | Kenarların ~%25'inde girdi partisini üreten emir, tüketen emirden sonra tarihli | Zaman sırası tutarsız | Emir tarihlerinin (PostDate) giriş/çıkış tarihleriyle uyumu kontrol edilmeli |
| 4 | Demontaj emirleri (16) üretim gibi görünüyor | Hammadde altında yarı mamul | Raporda işaretleme kararı |
| 5 | Mal girişi kontrol formunda `U_Batch` SAP parti no değil | Hammadde formları eşleşmiyor (182 formdan 4–5'i) | Ekran, seçilen SAP parti no'sunu `U_DistNum`'a yazmalı |
| 6 | Form kodlarının metinleri (Durum A/I/İ, Giriş türü 1/3, Karar A/B, K/R N/B) bilinmiyor | Raporda kod olarak görünür | Ekranın kod listesi `rpt.KodMetin`'e eklenmeli |
