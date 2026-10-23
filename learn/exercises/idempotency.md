# Alıştırmalar: Idempotency

Ders: [idempotency.md](../concepts/idempotency.md) · Çözümler: [cozumler/idempotency.md](cozumler/idempotency.md)

## Alıştırma 1: Sınıflandır (okuma, kolay)

**Problem:** Her satır için "tekrar çalıştırılabilir mi?" sorusuna **evet / hayır** de ve nedenini bir cümleyle yaz.

| # | Kod |
|---|---|
| a | `CREATE TABLE rpt.Ornek (Id INT);` |
| b | `CREATE OR ALTER VIEW rpt.vOrnek AS SELECT 1 AS X;` |
| c | `o.labels.push({ properties: { show: lit('true') } });` |
| d | `v.visual.objects = v.visual.objects \|\| {};` |
| e | `t = t.replace('SUM(Satis[Tutar])', 'SUM(Satis[Tutar]) + 0');` |
| f | `INSERT INTO rpt.SchemaVersion (ScriptName) VALUES (N'a.sql');` |

<details><summary>İpucu 1</summary>

Her biri için zihninde **ikinci** çalıştırmayı yap: ikinci çalıştırmadan sonra durum birinciden farklı mı?

`e` için dikkat: ikinci çalıştırmada metinde hâlâ `SUM(Satis[Tutar])` geçiyor mu?
</details>

<details><summary>Çözüm yaklaşımı</summary>

`f` bir tuzak sayılmaz: bazen tekrarın **istendiği** durumlar vardır. Kayıt (log) tablosu bunlardan biri.
</details>

## Alıştırma 2: SQL'i tekrar çalıştırılabilir yap (kod, orta)

Bir kod-metin tablosuna sabit değerler ekleyen betik:

```sql
INSERT INTO #KodMetin (Kod, Metin) VALUES ('A', N'Onaylandı');
INSERT INTO #KodMetin (Kod, Metin) VALUES ('R', N'Reddedildi');
```

**Problem:** Betiği iki kez çalıştırınca aynı kod iki kez eklenmesin. Ayrıca bir kodun metni sonradan değişirse (`'R'` → `N'Red'`) betik bunu da güncellesin.

Deneme ortamı (yalnız yerel veritabanı, LocalDB):

```sql
CREATE TABLE #KodMetin (Kod CHAR(1) PRIMARY KEY, Metin NVARCHAR(50));
-- senin betiğin buraya, İKİ KEZ
SELECT * FROM #KodMetin;
```

Çalıştırma: `sqlcmd -S "(localdb)\MSSQLLocalDB" -i dosya.sql`

**Beklenen:** Hata yok; tabloda 2 satır.

<details><summary>İpucu 1</summary>

İki yol var: her kod için `IF NOT EXISTS (…) INSERT … ELSE UPDATE …`, ya da tek bir `MERGE`. İkisini de dene. Hangisi yeni kod eklemeyi daha kolay yapıyor?
</details>
