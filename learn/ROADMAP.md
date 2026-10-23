# Öğrenme Yol Haritası

Konular, depodaki projelerin **gerçekten kullandığı** teknolojilere göre sıralandı. Her konunun ön koşulları var; ön koşulu tamamlanmamış konuya geçilebilir ama eksik olan temel önce kısaca tamamlanır.

Hangi konunun öğrenildiği burada değil, [PROGRESS.md](PROGRESS.md)'de kanıtla takip edilir.

**Proje türleri** (derslerde kaynak olarak bu genel adlar kullanılır):

- *SQL katmanlı üretim takip raporu* — iş mantığı veritabanında (view, fonksiyon, prosedür); rapor DirectQuery ile seçime göre sorgu atar.
- *Yönetici panosu* — aynı SQL katmanından Import ile beslenen çok sayfalı KPI raporu.
- *Satış kâr/zarar raporu* — iş kuralları DAX'ta; veri doğrudan ERP veritabanından ODBC ile Import edilir.

## Genel akış

```
0 Çalışma ortamı ─┬─► 1 Programlama mantığı ─► 2 Veri biçimleri ─────────────────────► 13 Otomasyon
                  │
                  └─► 3 SQL temelleri ─► 4 Belge başlık–satır ─► 5 SQL nesneleri ─┐
                                                                                  ├─► 10 Mimari ─► 12 Performans
                      6 Power Query ─► 7 Veri modelleme ─► 8 DAX ─► 9 Rapor ──────┘
                                                            │
                                                            └──────► 11 Test ve hata ayıklama
```

## Önerilen yol (seviye tespitine göre)

SQL iyi, programlama başlangıç, hedef **yazılımsal taraf** ve Power BI'ı **kodla** yapmak. Bu yüzden konu numarası sırası yerine şu yol öneriliyor. Her adımda ders → alıştırma → proje rotası.

| Adım | Ders | Alıştırma | Konu |
|---|---|---|---|
| 1 | [Kod ile Power BI akışı](architecture/kod-ile-power-bi-is-akisi.md) | [✎](exercises/kod-ile-power-bi.md) | 0, 13 |
| 2 | [SQL bilenler için programlama](programming/sql-bilenler-icin-programlama.md) | [✎](exercises/sql-bilenler-icin-programlama.md) | 1 |
| 3 | [Koşul sırası](programming/kosul-sirasi-ilk-eslesen-kazanir.md) | [✎](exercises/kosul-sirasi.md) | 1 |
| 4 | [Git temelleri](concepts/git-temelleri.md) | [✎](exercises/git-temelleri.md) | 0 |
| 5 | [PBIP, TMDL, PBIR](power-bi/pbip-tmdl-pbir.md) | [✎](exercises/pbip-tmdl-pbir.md) | 0, 2 |
| 6 | [Yama betiği (Node.js)](programming/node-json-oku-degistir-yaz.md) | [✎](exercises/node-json-yama.md) | 2, 13 |
| 7 | [Idempotency](concepts/idempotency.md) | [✎](exercises/idempotency.md) | 5, 13 |
| 8 | [Veriden kod üretmek](programming/veri-ile-kod-uretmek.md) | [✎](exercises/veri-ile-kod-uretmek.md) | 13 |
| 9 | [PowerShell temelleri](programming/powershell-temelleri.md) | [✎](exercises/powershell-temelleri.md) | 13 |
| 10 | [DAX filtre bağlamı](power-bi/dax-filtre-baglami.md) | [✎](exercises/dax-filtre-baglami.md) | 8 |
| 11 | [Toplam mutabakatı](debugging/toplam-mutabakati.md) | [✎](exercises/toplam-mutabakati.md) | 11 |
| 12 | [İş kuralı nerede?](architecture/is-kurali-nerede.md) | [✎](exercises/is-kurali-nerede.md) | 10 |
| 13 | [Test ve canlı ortamları](architecture/test-canli-ortamlari.md) | [✎](exercises/test-canli-ortamlari.md) | 10 |

Proje rotaları: [satış kâr/zarar](projects/satis-kar-zarar-raporu.md) (adım 3 ve 10'dan sonra), [yönetici panosu](projects/yonetici-panosu.md) (adım 8'den sonra), [üretim takip](projects/uretim-takip-raporu.md) (adım 9'dan sonra).

## Konular

Konu başlıklarındaki "Planlanan dersler" listesinde yazılmış olanlar bağlantılıdır; bağlantısız olanlar henüz yazılmadı.

### 0. Çalışma ortamı: Git ve proje dosyaları
- **Ön koşul:** yok
- **Alt konular:** depo, klon, branch, commit, push, pull request; `.gitignore` neden var; PBIX ile PBIP farkı; TMDL (model) ve PBIR (rapor) dosyaları; uzun dosya yolu sorunu
- **Projelerde:** tüm projeler PBIP olarak Git'te tutuluyor
- **Planlanan dersler:** [concepts/git-temelleri.md](concepts/git-temelleri.md), [power-bi/pbip-tmdl-pbir.md](power-bi/pbip-tmdl-pbir.md), [architecture/kod-ile-power-bi-is-akisi.md](architecture/kod-ile-power-bi-is-akisi.md)

### 1. Programlama mantığı
- **Ön koşul:** 0
- **Alt konular:** değişken (`const`, `let`), veri türleri (metin, sayı, mantıksal), koşul (`if`/`else`), döngü (`for…of`), fonksiyon ve parametre, **koşul sırası ve "ilk eşleşen kazanır"**
- **Projelerde:** rapor dosyalarını değiştiren JavaScript yama betikleri; DAX `SWITCH(TRUE(), …)` kuralları
- **Mevcut kaynak:** [Kod ile Power BI raporu, bölüm 4](../Pavezyum/docs/howdo/05-egitim-kodla-rapor.md)
- **Planlanan dersler:** [programming/sql-bilenler-icin-programlama.md](programming/sql-bilenler-icin-programlama.md), [programming/kosul-sirasi-ilk-eslesen-kazanir.md](programming/kosul-sirasi-ilk-eslesen-kazanir.md)

### 2. Veri biçimleri: JSON ve TMDL
- **Ön koşul:** 1
- **Alt konular:** nesne ve liste, iç içe yapı, JSON okuma/yazma, TMDL'in girintili yapısı
- **Projelerde:** rapor görselleri (`visual.json`), model dosyaları (`*.tmdl`)
- **Mevcut kaynak:** [Kod ile Power BI raporu, bölüm 5](../Pavezyum/docs/howdo/05-egitim-kodla-rapor.md)
- **Planlanan dersler:** [programming/node-json-oku-degistir-yaz.md](programming/node-json-oku-degistir-yaz.md), [power-bi/pbip-tmdl-pbir.md](power-bi/pbip-tmdl-pbir.md)

### 3. İlişkisel veri ve SQL temelleri
- **Ön koşul:** 0
- **Alt konular:** tablo, satır, sütun, anahtar; `SELECT`, `WHERE`, `JOIN` / `LEFT JOIN` farkı, `UNION ALL`, `CASE WHEN`, `GROUP BY` ve toplama fonksiyonları, `NULL` davranışı
- **Projelerde:** satış ve iade satırlarını birleştiren sorgu; üretim hareketlerini okuyan view'lar
- **Planlanan dersler:** `sql/select-where-join.md`, `sql/union-all-ve-case.md`, `sql/null.md`

### 4. Belge başlık–satır deseni (ERP veri yapısı)
- **Ön koşul:** 3
- **Alt konular:** belge başlığı ve satırları, iptal edilmiş belgeler, iade belgeleri, ana veri (kalem, grup) tabloları
- **Projelerde:** fatura/iade, sipariş, üretim emri tabloları
- **Planlanan dersler:** `sql/belge-baslik-satir-deseni.md`

### 5. SQL nesneleri ve dağıtım
- **Ön koşul:** 3
- **Alt konular:** view, tablo değerli fonksiyon, saklı yordam (procedure), zamanlanmış iş (job); **idempotent betik** (`CREATE OR ALTER`, `IF NOT EXISTS`); şema sürüm tablosu; T-SQL ile HANA SQL farkları
- **Projelerde:** SQL katmanlı üretim takip raporu
- **Planlanan dersler:** `sql/view-fonksiyon-prosedur.md`, [concepts/idempotency.md](concepts/idempotency.md), `sql/sql-lehceleri.md`

### 6. Power Query (M)
- **Ön koşul:** 3
- **Alt konular:** kaynaklar (`Sql.Database`, `Odbc.Query`), parametreler, **Import ile DirectQuery farkı**, slicer'ın parametreye bağlanması
- **Projelerde:** üç projenin hepsi; DirectQuery + parametre yalnızca üretim takip raporunda
- **Planlanan dersler:** `power-bi/power-query-temelleri.md`, `power-bi/import-directquery.md`

### 7. Veri modelleme
- **Ön koşul:** 6
- **Alt konular:** yıldız şema (olgu ve boyut tabloları), ilişki ve yönü, tarih tablosu ve otomatik tarih/saat, **hesaplanmış sütun ile ölçü farkı**, sıralama sütunu (sort by column)
- **Projelerde:** fatura + tarih + yevmiye modeli; ilişkisiz, parametreyle çalışan model
- **Planlanan dersler:** `power-bi/veri-modelleme.md`, `power-bi/hesaplanmis-sutun-ve-olcu.md`

### 8. DAX ve filtre bağlamı
- **Ön koşul:** 7
- **Alt konular:** satır bağlamı ve filtre bağlamı, `CALCULATE`, `REMOVEFILTERS` / `ALL` / `ALLEXCEPT`, genişletilmiş tablo (neden `REMOVEFILTERS(tablo)` tarih filtresini de kaldırır), `SWITCH(TRUE())`, `SELECTEDVALUE`, `DIVIDE`, `FORMAT` metin döndürür, değişken (`VAR`)
- **Projelerde:** kâr/zarar ölçüleri, SMM dağıtım oranı, başlık tablosuyla matris değeri
- **Planlanan dersler:** [power-bi/dax-filtre-baglami.md](power-bi/dax-filtre-baglami.md) (`FORMAT` dahil), `SWITCH(TRUE())`: [programming/kosul-sirasi-ilk-eslesen-kazanir.md](programming/kosul-sirasi-ilk-eslesen-kazanir.md)

### 9. Rapor tasarımı (PBIR)
- **Ön koşul:** 7, 2
- **Alt konular:** matris, slicer, görsel filtresi; **başlık tablosu + SWITCH ölçüsü** deseni; araç ipucu (tooltip) ve detaya git sayfaları; sayfa gezinme düğmeleri
- **Projelerde:** üç projenin hepsi
- **Planlanan dersler:** `power-bi/baslik-tablosu-matris-deseni.md`

### 10. Mimari kararlar
- **Ön koşul:** 5, 8
- **Alt konular:** iş kuralı nerede durmalı (SQL mi DAX mı), katmanlar, test/canlı ortamları, dağıtım betiği, üretim betiği ile yama farkı, parametre ile sabit değer
- **Projelerde:** SQL katmanlı rapor ile DAX ağırlıklı raporun karşılaştırması
- **Planlanan dersler:** [architecture/is-kurali-nerede.md](architecture/is-kurali-nerede.md), [architecture/test-canli-ortamlari.md](architecture/test-canli-ortamlari.md)

### 11. Test ve hata ayıklama
- **Ön koşul:** 8
- **Alt konular:** hata mesajını okumak, doğrulama sorgusu yazmak, **toplam mutabakatı** (değişiklik öncesi/sonrası toplam aynı mı), filtreli/filtresiz karşılaştırma, ölü kod (hiç çalışmayan dal) tespiti
- **Projelerde:** SMM dağıtım hatası ve kural sırası hatasının bulunması
- **Planlanan dersler:** [debugging/toplam-mutabakati.md](debugging/toplam-mutabakati.md) (doğrulama sorgusu dahil)

### 12. Performans
- **Ön koşul:** 10
- **Alt konular:** satır patlaması (kombinasyonların çarpılması), önceden hesaplama ile istek anında hesaplama, DirectQuery maliyeti, indeks
- **Projelerde:** her yolu önceden üreten tasarımdan seçime göre zincir kuran tasarıma geçiş
- **Planlanan dersler:** `architecture/satir-patlamasi.md`

### 13. Otomasyon betikleri
- **Ön koşul:** 1, 2
- **Alt konular:** PowerShell parametreleri ve hata yönetimi, Node.js ile dosya okuma/yazma, betiğin tekrar çalıştırılabilir olması
- **Projelerde:** SQL dağıtım betiği, test kopyası betiği, rapor yama betikleri
- **Planlanan dersler:** [programming/powershell-temelleri.md](programming/powershell-temelleri.md), [programming/node-json-oku-degistir-yaz.md](programming/node-json-oku-degistir-yaz.md), [programming/veri-ile-kod-uretmek.md](programming/veri-ile-kod-uretmek.md)
