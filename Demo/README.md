# Demo: SAP Business One kapsamlı rapor (sahte veri)

Firmalardan bağımsız, **sahte veriyle** çalışan, SAP B1 modüllerini kapsayan interaktif demo raporu. Firma klasörü değildir: firma kodu buraya kopyalanmaz, gerçek veri buraya girmez.

## Kapsam ve öncelik

| Sıra | Ana başlık | Alt başlıklar | Durum |
|---|---|---|---|
| 1 | **Finansallar** | Mizan, Bilanço, Gelir Tablosu, Cari Ekstre, Yaşlandırma | rapor hazır (bütçe: kaynakta veri yok) |
| 2 | **Satış ve Satınalma** | Satış Analizi, Satınalma Analizi (belge ↔ muhasebe mutabakatı) | rapor hazır |
| 3 | **Satış Fırsatları** | Satış Hunisi, Fırsat Performansı (fırsat → sipariş bağı) | rapor hazır, **sahte veri** (canlıda modül boş) |
| 4 | **Muhataplar** | Müşteri Analizi, Muhatap Kartı (360°, detaya git hedefi), Aktiviteler | rapor hazır, aktiviteler **sahte veri** (ham veride yok) |
| – | Bankacılık İşlemleri | Çekler, Ödemeler, Banka Mutabakatı | planlanacak |
| – | Stok | Stok Durumu, Değerleme, Hareketler, Seri/Parti | planlanacak |
| – | Üretim | Ürün Ağacı, Üretim Siparişleri | planlanacak |
| – | MİP | Malzeme İhtiyaç Planlaması | planlanacak |
| – | Hizmet | Servis Çağrıları, Servis Sözleşmeleri | planlanacak |
| – | İnsan Kaynakları | Çalışanlar, Devamsızlık | planlanacak |

## Veri akışı

```
Canlı SAP B1 (HANA ve SQL Server, birden çok firma)
   │  ayrı bir asistan, docs/veri-talebi.md talimatıyla; bütün modüller (finans, pazarlama belgeleri, stok, üretim, ...)
   ▼
tmp/ham/FirmaA.sqlite, FirmaB.sqlite ...   ← ham veri havuzu, SAP B1 tablo/kolon adlarıyla + özgün şema (_sema); git'e GİRMEZ
   │  üretici betik (bu klasörde, Node.js): yapıyı ve dağılımları korur; ad, kod ve tutarları değiştirir
   ▼
Demo veritabanı (SQL Server / LocalDB): SAP B1 ile birebir aynı tablolar, sahte veri
   │
   ▼
Demo PBIP raporu ── Kaynak parametresi ──► "Demo"        : demo veritabanı (SQL Server)
                                       ├─► "Canlı-HANA"  : müşterinin SAP B1 HANA'sı
                                       └─► "Canlı-MSSQL" : müşterinin SAP B1 SQL Server'ı
```

Rapor sorguları SAP B1 tablo ve kolon adlarını kullanır ve iki platformda da çalışacak biçimde yazılır: tırnaklı tanımlayıcılar (`"DocDate"`), şema ya da veritabanı adı parametreyle. Platforma özgü fonksiyonlar (tarih, metin birleştirme) gerektiğinde platforma göre seçilir.

## Kurallar

- **Ham veri** yalnız `tmp/ham/` altında durur. `tmp/` ve `*.sqlite` dosyaları `.gitignore` ile dışarıda. Ham veri bu klasöre, dokümanlara ve `learn/` içine kopyalanmaz.
- Sahte verideki firma, muhatap ve hesap adları uydurmadır. Gerçek veriden yalnız yapı ve dağılımlar alınır.
- Demo veritabanı yalnız sahte veri içerdiği için demo raporunun `cache.abf` dosyası git'e girebilir.
- Demo, geçmiş projelerdeki **teknikleri** (ör. parent-child hesap hiyerarşisi, çok firmalı model) yeniden kurar, firma kodunu kopyalamaz.

## Kurulum

| Araç | Ne için | Kurulum |
|---|---|---|
| `Demo/tools` Node paketleri | Betiklerin SQLite okuması (`better-sqlite3`) | `cd Demo\tools` → `npm install` |
| `sqlite3` komut satırı | Ham dosyalara elle sorgu | `winget install SQLite.SQLite` |
| SQL Server LocalDB + `sqlcmd` | Demo veritabanı | SQL Server Express LocalDB |

`better-sqlite3` **11.10.0** sürümüne sabitlendi. Daha yeni sürümlerde Node 20 için hazır derlenmiş paket yok ve kurulum C++ derleyicisi istiyor. Node 22+'ya geçilirse sürüm yükseltilebilir.

Neden `sql.js` değil: `sql.js` dosyanın tamamını belleğe yükler, GB boyutundaki ham dosyalarda çalışmaz.

## Demo veritabanını kurma sırası

Depo kökünden, Power BI Desktop **kapalıyken**:

```powershell
node Demo/tools/yukle-demo-db.js --kaynak tmp/ham/Firma1.sqlite --db DEMO_FIRMA1            # ham veriyi LocalDB'ye yükle
node Demo/tools/yukle-demo-db.js --kaynak tmp/ham/Firma1.2.sqlite --db DEMO_FIRMA1 --ekle   # ek tablolar
sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -f 65001 -d DEMO_FIRMA1 -i Demo/sql/maskele.sql          # adları maskele
sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -f 65001 -d DEMO_FIRMA1 -i Demo/sql/sahte-firsatlar.sql  # sahte fırsatlar
sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -f 65001 -d DEMO_FIRMA1 -i Demo/sql/sahte-aktiviteler.sql # sahte aktiviteler (fırsatlardan sonra)
node Demo/tools/uret-rapor.js                                                              # PBIP'yi üret
```

`-f 65001` şart: `.sql` dosyaları UTF-8; verilmezse Türkçe harfler bozuk yazılır. Rapor açıldıktan sonra Desktop'ta **Yenile → Kaydet**.
Doğrulama sorguları: `powershell -File Demo/tools/dax-sorgu.ps1 -Dosya Demo/tools/dogrulama.dax` (Desktop açıkken).

## Dosyalar

| Dosya | Ne |
|---|---|
| [tools/package.json](tools/package.json) | Betik bağımlılıkları |
| [tools/uret-rapor.js](tools/uret-rapor.js) | Model (TMDL) + rapor (PBIR) üreticisi; tek kaynak |
| [tools/yukle-demo-db.js](tools/yukle-demo-db.js) | Ham SQLite → LocalDB yükleyici |
| [sql/maskele.sql](sql/maskele.sql) | Muhatap, personel, açıklama adlarını sahte adlarla değiştirir (tekrar çalıştırılabilir) |
| [sql/sahte-firsatlar.sql](sql/sahte-firsatlar.sql) | Satış fırsatları sahte verisi (OOST, OOSR, OOIR, OOPR, OPR1); kazanılanlar gerçek siparişlerden; deterministik |
| [sql/sahte-aktiviteler.sql](sql/sahte-aktiviteler.sql) | Aktivite sahte verisi (OCLT, OCLS, OCLG): fırsat aşamalarına, açık fırsatların sonraki adımına ve satış faturalarına (teslimat, vade hatırlatma, tahsilat) bağlı; deterministik |
| [tools/dax-sorgu.ps1](tools/dax-sorgu.ps1), [tools/dogrulama.dax](tools/dogrulama.dax) | Açık Desktop modeline DAX doğrulama sorguları |
| [docs/veri-talebi.md](docs/veri-talebi.md) | Canlı veriye erişen asistana verilecek talimat: modül bazında SAP B1 tabloları, belge aileleri, dönem, HANA/SQL Server katalogları, şema (`_sema`), SQLite'a tip dönüşümü, kontrol listesi |
