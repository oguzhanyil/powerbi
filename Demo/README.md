# Demo: SAP Business One kapsamlı rapor (sahte veri)

Firmalardan bağımsız, **sahte veriyle** çalışan, SAP B1 modüllerini kapsayan interaktif demo raporu. Firma klasörü değildir: firma kodu buraya kopyalanmaz, gerçek veri buraya girmez.

## Kapsam ve öncelik

| Sıra | Ana başlık | Alt başlıklar | Durum |
|---|---|---|---|
| 1 | **Finansallar** | Muhasebe, Finansal, Karşılaştırma, Bütçe | ham veri bekleniyor (havuz bütün modülleri kapsıyor) |
| – | Satış Fırsatları | Fırsat Tahmini, Aşama Analizi, Kazanılan/Kaybedilen | planlanacak |
| – | Satış ve Satınalma | Açık Belgeler, Satış Analizi, Satınalma Analizi | planlanacak |
| – | Muhataplar | Aktivite, Müşteri, Tedarikçi, Tahsilat | planlanacak |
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

## Dosyalar

| Dosya | Ne |
|---|---|
| [tools/package.json](tools/package.json) | Betik bağımlılıkları |
| [docs/veri-talebi.md](docs/veri-talebi.md) | Canlı veriye erişen asistana verilecek talimat: modül bazında SAP B1 tabloları, belge aileleri, dönem, HANA/SQL Server katalogları, şema (`_sema`), SQLite'a tip dönüşümü, kontrol listesi |
