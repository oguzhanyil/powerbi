# Eğitim — Kod ile Power BI Raporu

**Kimin için:** Power BI Desktop kullanan, JavaScript ve Node.js bilmeyen; raporları dosya ve kod üzerinden üretmeyi öğrenmek isteyen kişi.

**Sonunda ne olacak:** Hazır bir betiği (`egitim/ornek-rapor.js`) çalıştırıp Power BI Desktop'ta açılan, gerçek SAP verisi gösteren bir rapor üreteceksiniz. Betiğin her bölümünün hangi rapor dosyasını yazdığını anlayacak, üzerinde değişiklik yapıp sonucunu göreceksiniz.

**Süre:** 1,5–2 saat. Bölümleri sırayla okuyun; uygulama adımlarını atlamayın.

---

## 1. Temel fikir: rapor = metin dosyaları

Power BI raporunu genelde `.pbix` olarak kaydederiz. Bu, içi görünmeyen tek bir paket dosyadır. **PBIP** (Power BI Project) biçiminde ise aynı rapor, bir klasör dolusu **okunabilir metin dosyası** olarak kaydedilir:

- Modeldeki her tablo için bir dosya,
- Her rapor sayfası için bir dosya,
- Sayfadaki her görsel için bir dosya.

Bu dosyalar düz metin olduğu için bir program tarafından **yazılabilir**. Bizim yöntemimiz tam olarak bu: dosyaları elle ya da Desktop'ta tıklayarak değil, **bir tarif (betik) ile** yazdırıyoruz.

```mermaid
flowchart LR
  A["📝 Tarif<br/>ornek-rapor.js"] -->|"node ile çalıştır"| B["📁 Metin dosyaları<br/>.tmdl ve .json"]
  B -->|"Desktop ile aç"| C["📊 Power BI raporu"]
  C -->|"Yayımla"| D["☁️ Power BI Service"]
```

Burada önemli bir nokta: **Power BI, betiği hiç görmez.** Sadece ortaya çıkan dosyaları okur. Aynı dosyaları Not Defteri'nde elle yazsaydınız da sonuç aynı olurdu. Betik, bu yazma işini hızlı, hatasız ve tekrarlanabilir yapan bir araçtır.

**Neden böyle yapıyoruz?**

| Fayda | Açıklama |
|---|---|
| Tutarlılık | 10 kartı aynı boy, renk ve hizada üretmek tek satır |
| Hız | Yeni sayfa / yeni rapor dakikalar içinde |
| İzlenebilirlik | Git ile her değişikliğin ne olduğu satır satır görülür, geri alınabilir |
| Tekrar | Aynı rapor başka firma / veritabanı için parametre değiştirilerek üretilir |

---

## 2. Sözlük

| Terim | Ne demek |
|---|---|
| **PBIP** | Power BI'ın klasör hâlindeki proje biçimi. `.pbip` dosyasına çift tıklayınca Desktop açılır |
| **Semantic Model** (anlamsal model) | Tablolar, kolonlar, ilişkiler, ölçüler (DAX) ve veri kaynağı sorguları |
| **TMDL** | Model dosyalarının dili. Girintili düz metin (`table`, `column`, `measure` …) |
| **PBIR / JSON** | Rapor (sayfa, görsel) dosyalarının dili. `{ "ad": değer }` biçiminde yapı |
| **Betik (script)** | Bilgisayara sırayla ne yapacağını söyleyen metin dosyası. Bizimki `.js` uzantılı |
| **JavaScript (JS)** | Betiğin yazıldığı programlama dili |
| **Node.js** | JS betiğini bilgisayarda çalıştıran program. Excel'in `.xlsx` açması gibi, Node da `.js` çalıştırır |
| **Komut satırı (terminal)** | Yazı ile komut verilen pencere (PowerShell, VS Code terminali) |
| **Git** | Dosya değişikliklerini kayıt altına alan sürüm takip aracı |

---

## 3. Hazırlık (bir kez)

1. **Node.js var mı?** Komut satırına yazın:
   ```
   node -v
   ```
   `v22.15.0` gibi bir sürüm görünüyorsa hazır. Görünmüyorsa <https://nodejs.org> adresinden **LTS** sürümünü kurun (ileri → ileri → bitir).
2. **Power BI Desktop ayarı:** Dosya → Seçenekler ve ayarlar → Seçenekler → **Önizleme özellikleri**:
   - ☑ Power BI Proje (.pbip) olarak kaydet
   - ☑ Anlamsal modeli TMDL biçiminde depola
   - ☑ Raporu PBIR biçiminde depola
   Desktop'ı kapatıp açın.
3. **VS Code** (önerilir): Dosyaları rahat okumak için. Sol menüden **Extensions** → `TMDL` aratıp Microsoft'un eklentisini kurun.
4. **Veri:** Örnek, PAV-CANLI'deki `rpt.Yon_Stok` view'ını okur. SAP-SERVER'a erişiminiz olmalı.

---

## 4. JavaScript'i okuyabilmek için 9 kavram

Betiği **yazmanız** için değil, **okuyup anlamanız** için bu kadarı yeter. Örnekler doğrudan `ornek-rapor.js`'den.

### 4.1 Açıklama
```js
// Bu satırı bilgisayar okumaz, insan için not
```
`//` ile başlayan her şey açıklamadır. Betikte neredeyse her bloğun üstünde Türkçe açıklama var.

### 4.2 İsim verme: `const` ve `let`
```js
const AD = 'OrnekStok';
```
"Bundan sonra `AD` dediğimde `'OrnekStok'` kastediyorum." Excel'de bir hücreye ad vermek gibi.
`let` aynı şey, ama değeri sonradan değişebilir (ör. metne ekleme yaparken).

### 4.3 Metin ve sayı
```js
'Stok Durumu'      // metin: tırnak içinde
1280               // sayı: tırnaksız
true / false       // evet / hayır
```

### 4.4 Metin birleştirme: `+`
```js
AD + '.pbip'       // → 'OrnekStok.pbip'
```
Excel'deki `&` gibi.

### 4.5 Özel karakterler
```js
'\n'   // satır sonu (Enter)
'\t'   // sekme (Tab)
```
TMDL dosyaları girintiyi sekme ile yaptığı için bunları çok göreceksiniz.

### 4.6 Nesne: `{ }`
```js
{ x: 20, y: 90, width: 300, height: 130 }
```
**Etiketli değerler kutusu.** "x'i 20, y'si 90 …". JSON'un kendisi de bu yapıdır. Nesne içinde nesne olabilir.

### 4.7 Liste: `[ ]`
```js
['KalemKodu', 'string']
```
Sıralı değerler. Liste içinde liste olabilir (kolon listesi böyle).

### 4.8 Fonksiyon: tekrar kullanılan tarif
```js
function renk(hex) {
  return { solid: { color: deger("'" + hex + "'") } };
}
renk('#2563EB')    // fonksiyonu "çağırmak": mavi rengin Power BI yazımını üretir
```
`function` = tarif tanımı, parantez içi = tarife verilen malzeme, `return` = tarifin sonucu. Excel'de `=DÜŞEYARA(...)` yazmak, bir fonksiyonu çağırmaktır; burada fonksiyonu kendimiz tanımlıyoruz.

### 4.9 Döngü: `for ... of`
```js
for (const [ad, tip] of kolonlar) {
  tablo += '\tcolumn ' + ad + '\n';
}
```
"Kolon listesindeki **her** satır için içerideki işi yap." 6 kolon varsa iş 6 kez yapılır.

> **İpucu:** Bir satırı anlamadıysanız sağdan sola değil, **içten dışa** okuyun: önce en içteki parantez, sonra dışı.

---

## 5. JSON'u okumak

Rapor dosyaları JSON'dur. Bir kartın konumu şöyle görünür:

```json
"position": { "x": 20, "y": 90, "z": 0, "width": 300, "height": 130 }
```

Power BI'ın görsel ayarlarında **her değer** aynı uzun kalıpla yazılır:

```json
"fontSize": { "expr": { "Literal": { "Value": "32D" } } }
```

Bu kalıbı her seferinde yazmamak için betikte kısaltma fonksiyonu var: `deger('32D')`. Değerlerin yazım kuralları (Desktop'ın kaydettiği dosyalardan öğrenildi):

| Tür | Yazım | Örnek |
|---|---|---|
| Metin | tek tırnak içinde | `"'Dropdown'"` |
| Sayı | sonuna `D` | `"32D"` |
| Evet / hayır | düz | `"true"` |
| Renk | `renk('#hex')` kalıbı | `renk('#2563EB')` |

---

## 6. Uygulama — raporu üretin

### 6.1 Betiği çalıştırın
VS Code'da `Pavezyum` klasörünü açın → üst menü **Terminal → New Terminal** → yazın:

```
node egitim/ornek-rapor.js
```

Çıktı:
```
yazildi: OrnekStok.SemanticModel/definition/tables/Stok.tmdl
yazildi: OrnekStok.Report/definition/pages/StokSayfasi/visuals/kartKalem/visual.json
...
TAMAM. Simdi Power BI Desktop ile acin: ...\egitim\OrnekStok.pbip
```

### 6.2 Desktop'ta açın
1. `egitim/OrnekStok.pbip` dosyasına çift tıklayın.
2. Veritabanı bilgisi sorulursa: **Veritabanı** sekmesi → kullanıcı / şifre.
3. Üst menü **Giriş → Yenile**. Tablo ve kartlar dolar.

Göreceğiniz sayfa:

```
┌──────────────────────────────────────────────────────────┐
│ Stok Durumu — eğitim örneği                              │
├────────────┬────────────┬────────────────────────────────┤
│    322     │     5      │  Kalem Grubu  [ Tümü       ▾ ] │
│ Kalem sayısı│ Depo sayısı│                                │
├────────────┴────────────┴────────────────────────────────┤
│ Kalem                    │ Kalem Grubu │ Depo           │ Miktar   │ Birim    │
│ HM.001 | AMORF BOR OKSİT │ Hammadde    │ 02 Hammadde D. │ 4.808,80 │ Kilogram │
│ ...                                                       │
└──────────────────────────────────────────────────────────┘
```

Kalem Grubu'ndan **Hammadde** seçin: kartlar ve tablo süzülür.

### 6.3 Ne oldu?
Betik 19 dosya yazdı, Desktop bunları okuyup raporu kurdu. Şimdi dosyalara bakalım.

---

## 7. Betiğin bölümleri ve yazdığı dosyalar

```mermaid
flowchart TB
  subgraph Betik["ornek-rapor.js"]
    S1["1 Hazır araçlar"]
    S2["2 Yardımcı fonksiyonlar"]
    S3["3 Veri modeli"]
    S4["4 Rapor"]
    S5["5 Kimlik kartları"]
    S6["6 Açılış dosyası"]
  end
  S3 --> M["OrnekStok.SemanticModel/<br/>model.tmdl · expressions.tmdl · tables/Stok.tmdl"]
  S4 --> R["OrnekStok.Report/<br/>pages.json · page.json · visuals/*/visual.json"]
  S5 --> P1[".platform (iki adet)"]
  S6 --> P2["OrnekStok.pbip"]
  R -->|"definition.pbir: hangi model?"| M
```

### Bölüm 1 — Hazır araçlar
```js
const fs = require('fs');
```
Node.js'in içinde hazır gelen araçları çağırır: dosya yazma (`fs`), klasör yolu birleştirme (`path`), benzersiz kimlik üretme (`crypto`). Ek kurulum yok.

### Bölüm 2 — Yardımcı fonksiyonlar
Betiğin "alet çantası". Her biri küçük bir iş yapar:

| Fonksiyon | Ne yapar |
|---|---|
| `dosyaYaz(yol, metin)` | Klasörü oluşturup metni dosyaya yazar |
| `jsonYaz(yol, nesne)` | Nesneyi JSON'a çevirip yazar |
| `deger('32D')` | Power BI'ın uzun değer kalıbını üretir |
| `renk('#hex')` | Renk kalıbını üretir |
| `kolon('Stok','Depo')` | Görselin bir kolona bağlanması |
| `olcu('Stok','KalemSayisi')` | Görselin bir ölçüye bağlanması |
| `gorsel(ad, x, y, gen, yük, içerik)` | Her görselin ortak kabuğu: ad + konum + içerik |

### Bölüm 3 — Veri modeli
Üretilen `tables/Stok.tmdl` dosyasını açın. Şuna benzer:

```
table Stok
	measure KalemSayisi = DISTINCTCOUNT(Stok[KalemKodu])
		formatString: #,0
	column Kalem
		dataType: string
		sourceColumn: Kalem
	partition Stok = m
		mode: import
		source =
				let
				    Kaynak = Sql.Database(SqlServer, SqlDatabase, [Query = "SELECT ... FROM rpt.Yon_Stok"])
				in
				    Kaynak
```

| Satır | Desktop'taki karşılığı |
|---|---|
| `measure ... = DAX` | Yeni ölçü |
| `column` + `dataType` | Kolon ve veri türü |
| `partition ... source` | Power Query'deki sorgu (Gelişmiş Düzenleyici) |
| `mode: import` | İçeri aktarma modu |

`expressions.tmdl` sunucu ve veritabanı **parametreleri**dir. Başka veritabanına geçmek için yalnızca orayı değiştirirsiniz.

> **Önemli:** TMDL'de girinti **sekme** ile yapılır ve anlamlıdır (`column` tablonun içinde, `dataType` kolonun içinde). Betikteki `'\t'`'ler bu yüzden var.

### Bölüm 4 — Rapor
- `definition.pbir`: Rapor **hangi modeli** kullanacak (yan klasördeki model).
- `report.json` ve tema: Sıfırdan yazılmadı, çalışan rapordan (`uretimtakipraporu`) **kopyalandı**. Kural: *bilmediğiniz bir dosyayı uydurmayın, Desktop'ın yazdığını alın.*
- `pages.json`: Sayfa sırası. `page.json`: Sayfa boyutu (1280×720) ve arka plan rengi.
- `visuals/<ad>/visual.json`: Her görsel ayrı klasör.

Bir görselin anatomisi (kart):

```mermaid
flowchart LR
  V["visual.json"] --> N["name<br/>kartKalem"]
  V --> P["position<br/>x · y · width · height"]
  V --> T["visualType<br/>card"]
  V --> Q["query<br/>hangi ölçü / kolon"]
  V --> O["objects<br/>görselin kendi ayarları<br/>(yazı rengi, boyut)"]
  V --> C["visualContainerObjects<br/>çerçeve ayarları<br/>(arka plan, kenarlık)"]
```

Görsel türleri ve betikteki adları:

| Desktop'ta | `visualType` |
|---|---|
| Kart | `card` |
| Tablo | `tableEx` |
| Matris | `pivotTable` |
| Dilimleyici | `slicer` |
| Yatay çubuk grafik | `clusteredBarChart` |
| Metin kutusu | `textbox` |
| Şekil | `shape` |
| Düğme | `actionButton` |

**Konum:** Sayfanın sol üst köşesi `x=0, y=0`. `x` sağa, `y` aşağıya doğru artar. Betiğin içinde yerleşim bir çizimle gösterilmiştir.

### Bölüm 5 ve 6 — Kimlik ve açılış
`.platform` dosyaları model ve raporun kimlik kartıdır (tür, ad, benzersiz kimlik). `OrnekStok.pbip`, çift tıkladığınız dosyadır ve sadece rapor klasörünü gösterir.

---

## 8. Alıştırmalar

Her alıştırmada aynı döngü:

```mermaid
flowchart LR
  K["Desktop'ı KAPAT"] --> D["Betiği değiştir"] --> C["node egitim/ornek-rapor.js"] --> A["Desktop'ta aç<br/>+ Yenile"] --> B{"Doğru mu?"}
  B -- Hayır --> K
  B -- Evet --> G["git commit"]
```

**Alıştırma 1 — Başlık.** `'Stok Durumu — eğitim örneği'` metnini değiştirin. Boyutu `'20pt'`'den `'28pt'`'ye çıkarın.

**Alıştırma 2 — Kart rengi.** `kart` fonksiyonundaki `renk('#2563EB')`'yi `renk('#0CA30C')` (yeşil) yapın. İki kart **birden** değişir. Neden? Çünkü ikisi de aynı fonksiyondan üretiliyor. Tutarlılığın kaynağı budur.

**Alıştırma 3 — Tabloya kolon ekleyin.** Tablo görselinde listeye ekleyin:
```js
kolon('Stok', 'KalemKodu'),
```
(Kolon modelde zaten var.)

**Alıştırma 4 — Yeni ölçü ve kart.** İki adım:
1. Model bölümüne ölçü ekleyin:
   ```js
   tablo += '\tmeasure ToplamMiktar = SUM(Stok[Miktar])\n\t\tformatString: #,0\n\t\tlineageTag: ' + crypto.randomUUID() + '\n\n';
   ```
2. Kart ekleyin (dilimleyiciyi daraltmanız gerekir; yerleşimi hesaplayın):
   ```js
   jsonYaz(sayfaKlasoru + 'kartMiktar/visual.json', kart('kartMiktar', 660, 'ToplamMiktar', 'Toplam miktar'));
   ```
   Dilimleyicinin `x`'ini 980, genişliğini 280 yapın.

**Alıştırma 5 — Yeni kolon (SQL'den).** Sorguya `Kullanilabilir` kolonunu ekleyin. Üç yer değişir: SQL sorgusu (`SELECT ...`), `kolonlar` listesi (`['Kullanilabilir', 'double']`), tablo görseli. Birini unutursanız ne olduğunu gözlemleyin; hata mesajını okumak da eğitimin parçası.

---

## 9. Bilmediğiniz bir özelliği nasıl öğrenirsiniz?

Bu yöntemin **asıl becerisi** budur. Bir ayarın dosyada nasıl yazıldığını bilmiyorsanız tahmin etmeyin; **Desktop'a yaptırıp farka bakın.**

```mermaid
sequenceDiagram
  participant S as Siz
  participant D as Power BI Desktop
  participant G as Git
  S->>G: git commit (temiz başlangıç)
  S->>D: Tek bir değişiklik yap (ör. karta gölge) + Kaydet
  S->>G: git diff
  G-->>S: Değişen satırlar = o ayarın tarifi
  S->>S: O satırları betikteki fonksiyona ekle
  S->>G: git checkout (Desktop değişikliğini geri al)
```

Örnek: karta gölge eklediniz. `git diff` şunu gösterir:
```json
"dropShadow": [{ "properties": { "show": { "expr": { "Literal": { "Value": "true" } } } } }]
```
Betikteki karşılığı, `kart` fonksiyonunda `visualContainerObjects` içine:
```js
dropShadow: [{ properties: { show: deger('true') } }],
```

Git kullanmıyorsanız aynı işi VS Code'un **Compare** özelliğiyle ya da dosyanın kopyasını alıp karşılaştırarak yapabilirsiniz.

**Hazır örnekler:** Proje içindeki iki rapor (`uretimtakipraporu`, `yoneticipanosu`) yüzlerce çalışan görsel dosyası içerir. Bir görselin nasıl yapıldığını merak ediyorsanız ilgili `visual.json`'u açın.

---

## 10. Kurallar ve sık hatalar

| Durum | Neden | Çözüm |
|---|---|---|
| Betiği çalıştırdım ama Desktop'ta değişiklik yok / kayboldu | Desktop açıktı; kapanırken **kendi hâlini** diske yazdı | Önce Desktop'ı kapatın, sonra betiği çalıştırın |
| Desktop "dosya açılamadı" diyor | JSON'da eksik virgül/parantez veya bilinmeyen bir ayar adı | Hata mesajındaki dosya ve satıra bakın; son değişikliği geri alın |
| "Döngüsel bağımlılık algılandı" | Hesaplanan kolon, kendisine göre sıralanan kolondan türetilmiş | Hesaplamayı SQL view'a taşıyın (sıralama kolonu kaynaktan gelsin) |
| Kolon boş geliyor | `sourceColumn` adı SQL'deki kolon adıyla aynı değil | Büyük/küçük harf dahil aynı yazın |
| Görsel "alan bulunamadı" uyarısı veriyor | Görseldeki kolon/ölçü adı modelde yok | `kolon('Stok', 'Ad')` adını modelle eşleştirin |
| TMDL hatası | Girinti boşlukla yapılmış | Girinti **sekme** olmalı (`'\t'`) |

**Altın kurallar**

1. **Dosyaya dokunmadan önce Desktop kapalı.**
2. **Her başarılı adımdan sonra `git commit`.** Bozulursa bir önceki hâle dönersiniz.
3. **Bilmediğiniz ayarı uydurmayın**, Desktop'tan öğrenin (Bölüm 9).
4. **Hesaplama SQL'de, gösterim Power BI'da.** View'lar veriyi hazırlar; modelde yalnız ölçüler kalır.
5. Bu eğitim betiği raporu **her seferinde baştan yazar**. Gerçek projede ilk üretimden sonra Desktop'ın kaydettiği hâl esas alınır; değişiklikler küçük **yama betikleri** ile yapılır (ör. `tools/patch-hammadde-tablosu.js`): "dosyayı oku → tek bir şeyi değiştir → geri yaz".

---

## 11. Gerçek projeye geçiş

Eğitim betiği ile gerçek proje betikleri **aynı yapıdadır**; sadece daha fazla fonksiyon ve sayfa içerirler:

| Eğitim (`egitim/ornek-rapor.js`) | Gerçek proje (`tools/Gen-YoneticiPanosu.js`) |
|---|---|
| `deger`, `renk`, `kolon`, `olcu` | `lit`, `renk`, `kol`, `olc` (aynı işler, kısa adlar) |
| `kart` fonksiyonu | `kart`, `durumKart`, `tablo`, `cubuk`, `dilimleyici`, `gezinti`, `ustBant` |
| 1 tablo, 2 ölçü | 6 tablo, ~30 ölçü, ilişki |
| 1 sayfa | 5 sayfa + sayfalar arası düğmeler |
| SQL: hazır view | SQL: `sql/views/rpt.Yon_*.sql`, `deploy/Deploy-Sql.ps1` ile kurulur |

Yeni bir rapor için önerilen yol:

1. Veriyi SQL view olarak hazırlayın ve test edin.
2. `egitim/ornek-rapor.js`'i kopyalayın, `AD` ve sorguyu değiştirin.
3. İlk görselleri ekleyin, Desktop'ta açın, kontrol edin, commit'leyin.
4. Eksik bir ayar için Bölüm 9'daki yöntemi kullanın.
5. Rapor oturunca bundan sonraki değişiklikleri yama betikleriyle yapın.

---

## 12. Kontrol listesi

- [ ] `node -v` sürüm gösteriyor
- [ ] Desktop'ta PBIP / TMDL / PBIR önizleme ayarları açık
- [ ] `node egitim/ornek-rapor.js` çalıştı, `TAMAM` yazdı
- [ ] `OrnekStok.pbip` açıldı, Yenile sonrası kartlar ve tablo doldu
- [ ] Alıştırma 1–4 yapıldı
- [ ] Bölüm 9 yöntemiyle en az bir yeni ayar (ör. gölge) Desktop'tan öğrenilip betiğe eklendi
- [ ] Değişiklikler commit'lendi
