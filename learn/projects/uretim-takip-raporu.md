# Rota: SQL katmanlı üretim takip raporu

Proje klasörü: [Pavezyum/](../../Pavezyum/) · Projenin kendi dokümanı: [Pavezyum/README.md](../../Pavezyum/README.md), [teknik doküman](../../Pavezyum/docs/howdo/01-teknik-dokuman.md)

## 1. Proje ne yapıyor?

Kullanıcı bir ürün (kalem) ve parti seçer. Rapor o partinin **üretim zincirini geriye doğru** gösterir: bu parti hangi üretimde, hangi partilerden yapıldı; onlar hangi partilerden yapıldı… ta ki hammaddeye ve onu getiren satın alma belgesine kadar. Bir satırın üzerine gelince o partinin ölçü kontrol formu açılır.

## 2. Mimari

```mermaid
flowchart LR
  subgraph ERP["ERP veritabanı"]
    T["Hareket tabloları"]
  end
  subgraph SQL["rpt şeması (bu depodaki .sql dosyaları)"]
    V["View: kenar listesi<br/>(parti → üretim → parti)"]
    P["Prosedür: tabloları yenile"]
    K[("Tablolar: kenarlar,<br/>parti özellikleri")]
    F["Fonksiyon: seçilen<br/>parti için zincir"]
    J["Zamanlanmış iş<br/>(15 dk)"]
  end
  subgraph PBI["Power BI"]
    L["Parti listesi (Import)<br/>→ slicer"]
    Z["Zincir (DirectQuery)<br/>parametreli sorgu"]
    O["Ölçü kontrol formu (Import)<br/>→ ipucu / detay sayfası"]
  end
  T --> V --> P --> K
  J --> P
  K --> F --> Z
  K --> L
  L -- "slicer seçimi → M parametresi" --> Z
```

**Neden böyle?** Eski tasarım şirketteki *her* zinciri önceden satır satır üretiyordu. Bir üretim emri onlarca parti tüketip onlarca parti ürettiği için kombinasyonlar seviye seviye çarpıldı ve tahmini satır sayısı trilyonlara çıktı. Yeni tasarım zinciri yalnız **kullanıcının seçtiği** parti için, **istek anında** kuruyor. Ayrıntı ve ölçümler projenin README'sinde.

## 3. Dosya haritası

| Dosya | Dil | Ne yapar | Ders |
|---|---|---|---|
| [sql/views/rpt.HS_URETIM_PARTI_KENARLARI.sql](../../Pavezyum/sql/views/rpt.HS_URETIM_PARTI_KENARLARI.sql) | T-SQL | ERP hareketlerinden "parti → üretim → parti" kenarları | SQL (biliyorsun) |
| [sql/procs/rpt.UretimKenar_Yenile.sql](../../Pavezyum/sql/procs/rpt.UretimKenar_Yenile.sql) | T-SQL | View'ı geçici tabloya alır, indeksler, iki tabloyu **tek transaction'da** yeniler | [idempotency.md](../concepts/idempotency.md) |
| [sql/functions/rpt.fn_PartiZinciri.sql](../../Pavezyum/sql/functions/rpt.fn_PartiZinciri.sql) | T-SQL | Seçilen partiden geriye doğru zinciri `WHILE` döngüsüyle kurar | §4.2 |
| [tools/Gen-FnPartiZinciri.ps1](../../Pavezyum/tools/Gen-FnPartiZinciri.ps1) | PowerShell | Fonksiyonun 20 kez tekrarlanan kolonlarını **üretir** | [veri-ile-kod-uretmek.md](../programming/veri-ile-kod-uretmek.md) |
| [deploy/Deploy-Sql.ps1](../../Pavezyum/deploy/Deploy-Sql.ps1) | PowerShell | SQL dosyalarını sırayla, ortama göre dağıtır | [powershell-temelleri.md](../programming/powershell-temelleri.md) |
| `uretimtakipraporu.SemanticModel/definition/tables/UretimZinciri.tmdl` | TMDL + M + DAX | DirectQuery bölümü: slicer seçimini SQL fonksiyon çağrısına çevirir | §4.1 |
| [tools/Gen-PowerBI.ps1](../../Pavezyum/tools/Gen-PowerBI.ps1) | PowerShell | Model + raporun ilk iskeleti | [kod-ile-power-bi-is-akisi.md](../architecture/kod-ile-power-bi-is-akisi.md) |
| [tools/patch-*.js](../../Pavezyum/tools/) | Node.js | Sonraki her değişiklik (düğmeler, sayfalar, ipuçları…) | [node-json-oku-degistir-yaz.md](../programming/node-json-oku-degistir-yaz.md) |
| [tools/Test-Kopya.ps1](../../Pavezyum/tools/Test-Kopya.ps1) | PowerShell | Test kopyası oluşturma / canlıya aktarma | [test-canli-ortamlari.md](../architecture/test-canli-ortamlari.md) |

## 4. Kodu okuma rotası

### 4.1 Slicer seçimi nasıl SQL'e dönüşüyor? (Power Query / M)

`UretimZinciri.tmdl` dosyasında `partition UretimZinciri` bölümünü aç. Okurken şu soruları cevapla:

1. `pKalem`, `pPartiler`, `pYil` nereden geliyor? (İpucu: `expressions.tmdl` ve `parameterValuesColumn`.)
2. `Esc = (t as text) as text => Text.Replace(t, "'", "''")` satırı ne işe yarıyor?
3. `Sorgu = "SELECT * FROM … (N'" & Esc(KalemKodu) & "', …"` satırında `Esc` olmasaydı ne olurdu?

**Öğrenilecek kavram: kullanıcı girdisini SQL metnine güvenle koymak.** Kullanıcının seçtiği değer doğrudan SQL metnine yapıştırılıyor. Değerin içinde `'` varsa SQL metni bozulur. Kötü niyetli bir değer ise sorguya **komut ekleyebilir** (SQL injection). `Esc`, SQL'in kuralına göre tek tırnağı ikiye katlar (`'` → `''`). Bu yüzden değer her zaman **metin** olarak kalır. Projede ayrıca kullanıcı yalnız listeden seçim yapabildiği için risk düşük, ama alışkanlık doğru.

### 4.2 Zincir nasıl kuruluyor? (SQL fonksiyonu: graf dolaşma)

`rpt.fn_PartiZinciri.sql` içinde `WHILE @lvl < @MaxLvl` döngüsünü bul.

```
seviye 1: seçilen partiler
seviye 2: seviye 1'deki her partiyi üreten üretimlerin tükettiği partiler
seviye 3: …
yeni satır gelmezse BREAK
```

**Öğrenilecek kavramlar:**

- **Graf:** düğümler (partiler) ve kenarlar (üretim ilişkisi). Zincir, bir grafın içinde yürümektir.
- **Seviye seviye dolaşma (genişlik öncelikli arama, BFS):** her turda bir alt seviyenin tamamı eklenir.
- **Ziyaret edilenler listesi:** bir parti zincirde ikinci kez geçerse alt ağacı **yeniden açılmaz**, etiketine `↻` konur. Bu olmasaydı aynı alt ağaç defalarca kopyalanır, satır sayısı patlardı.
- **Döngü sonlandırma:** `IF @@ROWCOUNT = 0 BREAK` (yeni satır yoksa çık) ve `@MaxLvl` üst sınırı. Her döngünün **kesin bir çıkışı** olmalıdır.

SQL'i biliyorsun; burada yeni olan şey SQL'in **buyurgan** kullanımı: `DECLARE`, `WHILE`, tablo değişkenleri. Programlama dillerindeki döngünün aynısı. Karşılaştır: [sql-bilenler-icin-programlama.md](../programming/sql-bilenler-icin-programlama.md).

### 4.3 Rapor dosyaları nasıl değiştiriliyor? (Node.js yamaları)

Şu sırayla oku (kısadan uzuna):

1. `patch-matris-baslik.js` (13 satır): tek ayarı eşitleyen en basit yama.
2. `patch-temizle-dugmesi.js`: yeni bir görsel dosyasını baştan yazan yama.
3. `patch-slicer-arama.js`: hem JSON (görsel, sayfa) hem metin (TMDL, M) değiştiren; "beklenen hâlde değil" kontrolü olan yama.
4. `patch-olcu-detay.js`: modele ölçü ekleyen ve yeni bir sayfa kuran yama.

Her birinde şunları bul: dosya yolu nasıl kuruluyor, hangi koruma var, tekrar çalıştırılınca ne olur?

### 4.4 Dağıtım ve ortamlar

`Deploy-Sql.ps1`'i [powershell-temelleri.md](../programming/powershell-temelleri.md#4-adım-adım-dağıtım-betiğinin-akışı) dersindeki akış şemasıyla yan yana oku. Sonra `Test-Kopya.ps1`'de `Aynala` ve `Cevir` fonksiyonlarını bul.

## 5. Kendin dene (güvenli)

Hepsi **Desktop kapalıyken** ve **test kopyası** üzerinde. Canlı rapor dosyalarına ve canlı veritabanına dokunma.

1. `Deploy-Sql.ps1`'i yalnız `-WhatIf` ile, test ortamı için çalıştır. Çıktıdaki dosya sırasını [ROADMAP](../ROADMAP.md) konu 5 ile ilişkilendir: neden önce tablolar, sonra view'lar?
2. `patch-matris-baslik.js`'i test kopyasına uygulayacak şekilde kopyala (yolu değiştir), çalıştır, `git diff` ile farkı oku, sonra `git checkout` ile geri al.

## 6. Anlama soruları

Cevapları kendin yaz; asistana "kontrol et" diyebilirsin.

1. Zincir neden önceden hesaplanıp tabloya yazılmıyor da her seçimde yeniden kuruluyor?
2. Parti listesi neden Import, zincir neden DirectQuery?
3. Prosedür iki tabloyu neden **tek transaction** içinde yeniliyor? Ayrı ayrı yenileseydi kullanıcı ne görebilirdi?
4. Fonksiyonun SQL'i neden elle değil bir PowerShell betiğiyle üretiliyor?
5. Bir yama betiği "beklenen hâlde değil" hatası verdi. Bu ne anlama gelir, ne yaparsın?

## 7. Gerçek bir istek: YM'den başlayan zincir

**İstek:** Ürün seçildikten sonra zincirdeki bir ara mamulü (YM) seçip Matrix'i **o YM'den** başlatmak; üst kalemler görünmesin. Ayrıca Hammaddeler tablosundan ölçü kontrol formuna gitmek.

**Gelişim (üç deneme):**

1. Fonksiyona "2. seviyedeki kalem" sütunu: yalnız doğrudan girdiler listelendi. Kullanıcı "tüm YM'ler" dedi.
2. Köprü fonksiyonu ([rpt.fn_PartiZinciriYM](../../Pavezyum/tools/Gen-FnPartiZinciri.ps1)) + iki yönlü ilişki: tüm YM'ler listelendi ama seçim **filtre** olduğu için Matrix hâlâ üründen başlıyordu.
3. Seçim dinamik parametreye (`pYM`) bağlandı; Matrix `rpt.fn_PartiZinciriKok` ile **o YM'nin partilerinden yeniden kuruluyor**. Liste sorgusu parametreyi kullanmıyor.

Ders: [power-bi/filtre-mi-yeniden-kurma.md](../power-bi/filtre-mi-yeniden-kurma.md). Rapor yaması: [tools/patch-zincir-ymkalem-hmform.js](../../Pavezyum/tools/patch-zincir-ymkalem-hmform.js).

**Yan bulgular:**

- Hammadde ölçü formları SAP partisine bağlanamıyordu (formdaki parti numarası farklı numaralama). Veriye bakılarak "hammaddeyi tüketen üretim emrinin formu" seçildi; bir ağaçta düğümün **bir üst düğümünü** bulmak (`LF.ParentID`) gerekti.
- Test veritabanında bir form alanının tipi farklıydı; `COALESCE` tip önceliği yenilemeyi kırdı: [sql/coalesce-tip-onceligi.md](../sql/coalesce-tip-onceligi.md).
- Detay sayfasının drillthrough alanı tabloda yoktu; tabloya "Seçili Parti" kolonu eklendi.