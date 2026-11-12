# Rota: Dinamik finans (çok firmalı mizan)

Proje klasörü: [Aydinli/](../../Aydinli/) · Model dosyaları: `DinamikFinans.SemanticModel/definition/`

## 1. Proje ne yapıyor?

Aynı ERP sunucusundaki birden fazla şirket veritabanının hesap planını ve yevmiye satırlarını tek modelde birleştirir. Tek sayfada şunları gösterir:
- hesap planı hiyerarşisinde (7 seviye) Devir / Borç / Alacak / Dönem Bakiye / Kapanış Bakiye,
- para birimi bazında döviz bakiyeleri,
- firma, tarih aralığı, para birimi ve üst hesap grubu dilimleyicileri.

Ekran tasarımı başka bir rapordan örnek alındı. Model ve rapor dosyaları, Desktop'ın kaydettiği hâlden değil, **doğrudan kodla (TMDL + PBIR)** yazıldı.

## 2. Mimari

```mermaid
flowchart LR
  P1["FirmaListesi<br/>(M listesi)"] --> Q["Power Query<br/>List.Transform + Text.Combine<br/>→ firma başına SELECT, UNION ALL"]
  P2["HanaBaglanti<br/>(M parametresi)"] --> Q
  Q -->|Odbc.Query| F["Firma"]
  Q -->|Odbc.Query| H["Hesap<br/>(hesap planı)"]
  Q -->|Odbc.Query| R["Hareket<br/>(yevmiye satırları)"]
  F -->|1-*| H
  H -->|"1-* HesapKey"| R
  T["Tarih (DAX CALENDAR)"] -->|1-*| R
  H --> L["PATH → LV 1..LV 7<br/>hiyerarşi: Hesaplar"]
```

| Katman | Bu projede |
|---|---|
| Veri | Ham SQL, Power Query'de **üretiliyor** (firma listesinden). SQL katmanı / view yok |
| Hiyerarşi | DAX hesaplanmış sütunlar (`PATH`, `PATHITEM`, `LOOKUPVALUE`) |
| Hesap | DAX ölçüleri; devir için `REMOVEFILTERS` |
| Rapor | 1 sayfa: matris, döviz tablosu, 5 dilimleyici |

Filtre zinciri: **Firma → Hesap → Hareket**. Hareket tablosundaki `Firma` sütunu gizli ve ilişkisiz; ikinci bir yol açılırsa ilişki belirsizleşir.

## 3. Okuma rotası ve dersler

| Sıra | Bak | Soru | Ders |
|---|---|---|---|
| 1 | `expressions.tmdl` | Firma listesi neden tek yerde? Yeni şirket nasıl eklenir? | [veri-ile-kod-uretmek](../programming/veri-ile-kod-uretmek.md) (aynı fikir: listeden kod üretmek) |
| 2 | `tables/Hesap.tmdl` → `partition` | `FirmaSql` fonksiyonu ne üretiyor? `List.Transform` + `Text.Combine` hangi SQL'i kuruyor? | SQL `UNION ALL`; [sql-bilenler-icin-programlama](../programming/sql-bilenler-icin-programlama.md) (fonksiyon, liste) |
| 3 | `tables/Hesap.tmdl` → `HesapKey`, `UstHesapKey` | Anahtar neden `firma:kod`? Neden `:` ayıracı? | [parent-child-hiyerarsi §4](../power-bi/parent-child-hiyerarsi.md#4-adım-adım-çalışma-mantığı) |
| 4 | `tables/Hesap.tmdl` → `Yol`, `LV 1..7`, `hierarchy Hesaplar` | Düzleştirme nasıl yapılıyor? | [parent-child-hiyerarsi](../power-bi/parent-child-hiyerarsi.md) |
| 4b | `tables/Hesap Seviyesi.tmdl` (alan parametresi), matrisin `visual.json` → `fieldParameters` | Seçim yokken, tek seviyede ve birden fazla seviyede matris neden farklı görünüyor? | [parent-child-hiyerarsi → seviye filtresi C](../power-bi/parent-child-hiyerarsi.md#ek-seviye-filtresi-erp-mizanlarındaki-seviye-seçeneği) |
| 4c | `tables/Hareket.tmdl` → `Borç`/`Alacak` (`SWITCH`), `tables/Para Birimi Modu.tmdl`, `FisTuru` sütunu | ERP prosedürünün hangi parametresi modelde nereye düştü? Fiş türü dilimleyicisinin varsayılanı neden "Normal hareket"? | [erp-proseduru-modele-tasimak](../power-bi/erp-proseduru-modele-tasimak.md) |
| 5 | `tables/Hareket.tmdl` → ölçüler | `Devir Bakiye` filtreyi nasıl değiştiriyor? `IlkGun` neden `VAR`? | [dax-filtre-baglami](../power-bi/dax-filtre-baglami.md), [alıştırma 3](../exercises/parent-child-hiyerarsi.md#alıştırma-3--devir-bakiyesi) |
| 6 | `relationships.tmdl` | Hangi yönde filtre akıyor? Firma dilimleyicisi hareketi nasıl filtreliyor? | ROADMAP 7 (ilişkiler) |
| 7 | `DinamikFinans.Report/.../visuals/*/visual.json` | Matristeki hiyerarşi alanı PBIR'da nasıl yazılıyor (`HierarchyLevel`)? | [pbip-tmdl-pbir](../power-bi/pbip-tmdl-pbir.md) |

## 4. Bu projeye özgü kararlar

- **Firma listesi açık yazıldı, sunucudan otomatik okunmadı.** Sunucudaki şirket listesi yedek, test, şablon ve açılış veritabanlarını da içeriyor. Bunları ada göre ayıklamak kırılgan olurdu. Yeni şirket eklemek tek satırlık bir değişiklik.
- **Veri satır düzeyinde alındı, toplanmadı.** Hacim şimdilik küçük. Büyüdüğünde SQL'de tarih + hesap + para birimi düzeyinde toplama yapılabilir (fiş ayrıntısı kaybolur).
- **Ragged hiyerarşi yok.** Bütün firmalarda kayıt yalnız en alt (7.) seviyeye atılıyor. Bu, yükleme öncesinde SQL ile kontrol edildi. Kural değişirse boş seviye satırları görünür ([ders §7](../power-bi/parent-child-hiyerarsi.md#7-sık-yapılan-hatalar)).
- **Tutarlar firmalar arasında doğrudan toplanır** (konsolidasyon elemesi yok). Firma dilimleyicisi boşken matris tüm firmaların toplamını gösterir.

## 5. Tasarım: tema dosyası ve ölçüye bağlı renk

Görünüm her görselde tek tek değil, **tek bir tema dosyasında** tanımlı (`StaticResources/RegisteredResources/*Tema.json`, `report.json` → `customTheme`). Böylece yeni bir görsel eklendiğinde de aynı görünümü alır.

| Bak | Soru |
|---|---|
| Tema dosyası → `visualStyles."*"."*"` | Bütün görsellerin ortak kartı (zemin, kenar, gölge) nerede tanımlı? `textbox`/`image`/`shape` için neden kapatılıyor? |
| Tema dosyası → `pivotTable` | Matris başlık rengi, ara toplam ve genel toplam satırları |
| `Hareket.tmdl` → `Bakiye Rengi` | Ölçü bir **renk kodu metni** döndürüyor (`"#16A085"`). Neden sayı değil de metin? |
| Matris, çubuk grafik ve Kapanış kartının `visual.json` dosyaları → `"Measure": … "Bakiye Rengi"` ve `dataViewWildcard` | Renk her satır/çubuk için ayrı ayrı nasıl hesaplanıyor? |
| `Hareket.tmdl` → `Seçim Özeti` | Başlıktaki metin dilimleyiciler değişince neden kendiliğinden güncelleniyor? (`VALUES`, `ALL`, `ISFILTERED`) |

Ana fikir: Bir ölçü, bulunduğu hücrenin filtre bağlamında hesaplanır. Renk ölçüsü de bir ölçü olduğu için her çubukta, o çubuğun hesap grubuna göre ayrı bir renk çıkar. Bu, [dax-filtre-baglami](../power-bi/dax-filtre-baglami.md) dersindeki kuralın görsel tarafta uygulanmasıdır.
