# Veri talebi: SAP Business One ham veri havuzu (SQLite)

**Bu belge kimin için:** Canlı SAP Business One veritabanlarına (HANA ya da SQL Server) erişimi olan yapay zekâ asistanı (ya da kişi).

**Amaç:** SAP B1 üzerinde bir demo Power BI raporu geliştirilecek (önce finans, sonra satış, satınalma, stok ve üretim). Rapor üç kaynakta da **aynı sorgularla** çalışacak:

- sahte veriyle doldurulmuş, SAP B1 ile birebir aynı yapıda bir demo veritabanı,
- müşterinin canlı SAP B1 HANA veritabanı,
- müşterinin canlı SAP B1 SQL Server veritabanı.

Sahte veri, birden çok firmanın gerçek tablolarından oluşan bir **ham veri havuzu** referans alınarak üretilecek.

**Çıktı:** Her şirket için bir SQLite dosyası: `FirmaA.sqlite`, `FirmaB.sqlite`, ...

---

## 1. Kurallar

1. **Yalnızca okuma.** Yalnız `SELECT` çalıştır. Mümkünse salt-okunur bir kullanıcı kullan. Büyük tabloları mesai dışında ve parça parça çek (ör. ay ay, `DocEntry`/`TransId` aralıklarıyla).
2. **Dosya adı etiket olacak.** Dosya adında ve içinde gerçek firma adı yerine `FirmaA`, `FirmaB`... kullan. Etiketler, daha önce teslim edilen dosyalarla çakışmayacak şekilde kullanıcıdan alınır. Etiket–firma eşlemesini kullanıcıya **sohbette** bildir, dosyaya yazma.
3. **Bağlantı bilgisi yazılmaz.** Sunucu, veritabanı/şema adı, kullanıcı adı ve şifre dosyaya, nota ya da log'a yazılmaz.
4. **Asla alınmayacaklar:**
   - `OUSR` tablosundaki parola ve parola özeti kolonları. Bu kolonlar `NULL` bırakılır.
   - İkili veriler (`BLOB`, `VARBINARY`, `IMAGE`): resimler, ekler.
   - Geçmiş/log tabloları: adı `A` ile başlayan arşiv tabloları (`ADOC`, `ACRD`, `AJDT`, ...) ve sistem/onay günlükleri.
5. **Teslim yeri:** Dosyalar kullanıcıya verilir. Kullanıcı onları `powerbi` deposunda `tmp/ham/` klasörüne koyacak. Bu klasör ve `*.sqlite` dosyaları git'e girmez.

## 2. Kapsam

**Dönem:** Belge ve hareket tablolarında son 3 tam yıl + içinde bulunulan yıl (kullanıcı sayımı görünce kısaltabilir).

- **Tarih kolonları:** `OJDT.RefDate`, `OWOR.PostDate`, diğer başlıklarda `DocDate`.
- **Satır tabloları** başlıklarıyla aynı kayıtları kapsar: `JDT1`→`OJDT`, `INV1`→`OINV`, `ILM1`→`OILM`, `IVL1`→`OIVL` vb.
- **Bir tablonun tarih kolonu belirsizse** (ör. `OBVL`), varsaydığın kolonu `_notlar`'a yaz.
- **Ana veri ve tanım tabloları** (`OITM`, `OCRD`, `OACT`, `OWHS`, `OBTN`, `OSRN`, ...) tarihsiz ve eksiksiz alınır.

**Yalnız aşağıdaki tablolar alınır.** Liste, mevcut raporların kullandığı tablolardan çıkarıldı. Bunlara ek olarak, demo finans sayfaları ve satır–başlık bütünlüğü için gereken birkaç tablo da var. Listede olmayan hiçbir tablo alınmaz, belge ailelerinin diğer alt tabloları (`RDR3`, `INV12`, ...) da alınmaz.

| Grup | Tablolar | Neden |
|---|---|---|
| **Tanımlar** (küçük) | `OADM`, `OCRN`, `ORTT`, `OFPR`, `OITB`, `OWHS`, `OUOM`, `OHEM`, `CUFD`, `UFD1` | Para birimi, kur, dönem, kalem grubu, depo, birim, personel, kullanıcı alanı değerleri |
| **Finans** | `OACT`, `OJDT`, `JDT1` | Hesap planı hiyerarşisi, mizan, yevmiye |
| **Finans (demo ek)** | `OCRD`, `OPRC`, `OBGS`, `OBGT`, `BGT1` | Muhatap kırılımı, masraf merkezi, bütçe sayfası |
| **Satış** | `OINV`, `INV1`, `ORIN`, `RIN1`, `ORDR`, `RDR1` | Satış kâr/zarar, açık satış siparişleri |
| **Satınalma** | `OPOR`, `POR1`, `OPDN`, `OPCH` | Açık satınalma, mal girişi ve fatura bağlantısı |
| **Stok** | `OITM`, `OITW`, `OIGN`, `IGN1`, `OIGE`, `IGE1`, `OILM`, `ILM1`, `OIVL`, `IVL1` | Stok durumu, üretim giriş/çıkış, stok hareket ve değerleme günlükleri |
| **Seri / parti** | `OBTN`, `OSRN`, `OBVL` | Parti/seri zinciri |
| **Üretim** | `OWOR`, `WOR1` | Üretim emirleri ve bileşenleri |
| **Firmaya özel** | `@HS_MSRMNTCONTFORM`, `@HS_MSRMNTCONTFORM1` | Ölçü kontrol formu. Yalnız bu tabloların bulunduğu firmada alınır, diğerlerinde atlanır (normal). |

Bulunmayan ya da boş tabloları atla ve `_notlar`'a yaz.

**Önce sayım, sonra çekim.** Hiçbir veri çekmeden önce, her firma için yukarıdaki tabloların dönem içindeki satır sayılarını katalogdan ya da `COUNT(*)` ile çıkar ve kullanıcıya **tablo olarak göster**. Kullanıcı onay verdikten sonra çek. Büyük olması beklenen tablolar: `JDT1`, `ILM1`, `OILM`, `IVL1`, `OIVL`, `INV1`. Kullanıcı bunlar için daha kısa bir dönem isteyebilir.

## 3. Platforma göre katalog

| | HANA | SQL Server |
|---|---|---|
| Tablo listesi ve satır sayısı | `SYS.M_TABLES` (`SCHEMA_NAME`, `TABLE_NAME`, `RECORD_COUNT`) | `sys.tables` + `sys.partitions` (`index_id IN (0,1)`) |
| Kolonlar | `SYS.TABLE_COLUMNS` | `INFORMATION_SCHEMA.COLUMNS` |
| Tanımlayıcı | `"SEMA"."OINV"` | `[VeriTabani].[dbo].[OINV]` |

## 4. Şema bilgisi

Sahte veri, canlıdaki tablolarla birebir aynı tiplerde yeniden kurulacak. SQLite tipleri bunun için yetmez, bu yüzden özgün tipleri ayrıca kaydet:

```sql
CREATE TABLE _sema (
  tablo TEXT, kolon TEXT, sira INTEGER,
  veri_tipi TEXT,       -- özgün tip: HANA (NVARCHAR, DECIMAL, TIMESTAMP...) ya da SQL Server (nvarchar, numeric, datetime...)
  uzunluk INTEGER, kesinlik INTEGER, olcek INTEGER,
  bos_olabilir TEXT,    -- 'TRUE'/'FALSE'
  varsayilan TEXT       -- varsa
);
```

Alınan her tablonun bütün kolonları buraya yazılır. Firmaya özel kullanıcı alanları (`U_...`) da dahildir. Atlanan kolonlar (parola, ikili veri) da yazılır ve `_notlar`'da belirtilir.

## 5. Yardımcı tablolar

```sql
CREATE TABLE _meta (
  etiket TEXT, platform TEXT,           -- 'HANA' / 'MSSQL'
  sb1_surumu TEXT,                       -- biliniyorsa (ör. CINF ya da OADM'den)
  cikarim_tarihi TEXT, donem_baslangic TEXT, donem_bitis TEXT
);

CREATE TABLE _sayim (                    -- kaynak ile SQLite arasındaki mutabakat
  tablo TEXT, modul TEXT, kaynak_satir INTEGER, sqlite_satir INTEGER
);

CREATE TABLE _notlar (                   -- atlanan tablolar/kolonlar, tip sorunları, varsayımlar
  konu TEXT, aciklama TEXT
);
```

## 6. Tip dönüşümü (→ SQLite)

| HANA | SQL Server | SQLite | Not |
|---|---|---|---|
| `NVARCHAR`, `VARCHAR`, `NCLOB` | `nvarchar`, `varchar`, `ntext`, `text` | `TEXT` | |
| `INTEGER`, `SMALLINT`, `BIGINT`, `TINYINT` | `int`, `smallint`, `bigint`, `tinyint` | `INTEGER` | |
| `DECIMAL` | `numeric`, `decimal`, `money` | `TEXT` | Kesinlik kaybolmasın diye metin olarak: `'1234.567890'` |
| `DOUBLE`, `REAL` | `float`, `real` | `REAL` | |
| `DATE`, `TIMESTAMP`, `SECONDDATE` | `date`, `datetime`, `datetime2` | `TEXT` | ISO biçimi: `YYYY-MM-DD` ya da `YYYY-MM-DD HH:MM:SS` |
| `BLOB`, `VARBINARY` | `image`, `varbinary` | — | Alınmaz, `NULL`; `_notlar`'a yazılır |

## 7. Teslimden önce kontrol listesi

Her maddeyi çalıştır ve sonucu kullanıcıya bildir:

1. **Satır sayıları:** `_sayim` içinde her tablo için `kaynak_satir = sqlite_satir` (dönem filtresi uygulanmış kaynak sayısıyla).
2. **Yevmiye dengesi:** Her `TransId` için `SUM(Debit) = SUM(Credit)`. Dengesiz fiş varsa sayısını bildir.
3. **Belge bütünlüğü:** Her belge ailesinde, satır tablosundaki her `DocEntry` başlıkta bulunmalı. Örnek: `INV1.DocEntry ⊆ OINV.DocEntry`.
4. **Ana veri bağlantısı:** Belge satırlarındaki `ItemCode` değerleri `OITM`'de, başlıklardaki `CardCode` değerleri `OCRD`'de, `JDT1.Account` değerleri `OACT`'ta bulunmalı. Eksik sayısını bildir.
5. **Şema:** `_sema` içinde her alınan tablonun kolon sayısı, SQLite'taki tablonun kolon sayısına eşit olmalı.
6. **Gizlilik:** `OUSR` parola kolonları `NULL` olmalı. Hiçbir dosyada, notta ya da log'da sunucu, veritabanı/şema adı, kullanıcı adı ya da şifre olmamalı.

## 8. Teslim

Dosyaları kullanıcıya ver ve sohbette şunları bildir:

- etiket–firma eşlemesi ve her firmanın platformu (HANA / SQL Server),
- her dosyanın boyutu, modül bazında tablo ve satır sayıları,
- atlanan ya da bulunamayan tablolar (`_notlar`),
- kontrol listesinin sonuçları,
- kullanıcının onayladığı dönem (sayım tablosundan sonra kısaltıldıysa).
