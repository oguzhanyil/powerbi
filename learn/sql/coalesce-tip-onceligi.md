# COALESCE ve veri tipi önceliği

| | |
|---|---|
| Kategori | sql |
| Seviye | başlangıç |
| Ön koşul | `COALESCE`, `ISNULL`, `CAST` (biliyorsun) |
| Kaynak | bir ölçü kontrol formu view'ının bir şirkette çalışıp diğerinde "Conversion failed" vermesi |
| Doğrulama | [examples/coalesce-tip-onceligi.sql](../examples/coalesce-tip-onceligi.sql) LocalDB'de çalıştırıldı ([inceleme](../reviews/2026-11-03-filtre-yeniden-kurma-coalesce.md)) |

## 1. Öğrenme hedefi

`COALESCE` sonucunun tipinin nasıl belirlendiğini açıklayabilecek, aynı sorgunun bir veritabanında çalışıp ötekinde patlamasının nedenini bulabileceksin.

## 2. Hangi problemi çözer?

Bir view "teslim eden" bilgisini iki alandan alıyordu: `COALESCE(NULLIF(Ad, ''), Kod)`. Bir şirkette `Kod` metin, öbüründe **INT**. INT olan şirkette Power BI yenilemesi `Conversion failed when converting the nvarchar value '<ad>' to data type int` verdi; aynı yenilemede diğer tablolar da "önceki tablo hata verdi" diye iptal oldu.

## 3. Temel kavramlar

- **Veri tipi önceliği:** SQL Server farklı tipleri birleştirirken öncelik listesinde yüksek olana çevirir. `int`, `nvarchar`'dan önceliklidir.
- **`COALESCE`** = `CASE WHEN a IS NOT NULL THEN a ELSE b END`; sonuç tipi **argümanlardan en yüksek öncelikli olanı**.
- **`ISNULL(a, b)`**: sonuç tipi **ilk argümanın** tipi. İki fonksiyon benzer görünür ama tip kuralı farklıdır.

## 4. Adım adım

1. `COALESCE(nvarchar, int)` → sonuç tipi `int`.
2. İlk argüman doluysa (ad), değer **int'e çevrilmeye** çalışılır.
3. Ad sayı değilse hata. Ad boşsa (NULL) satır sorunsuz geçer. Hata yalnız **dolu adlı bir kayıt** gelince ortaya çıkar; o yüzden view aylarca çalışıp bir gün bozulabilir.

## 5. Açıklamalı örnek

```sql
SELECT COALESCE(NULLIF(TeslimEdenAd, N''), TeslimEdenKod) FROM @Form;                       -- hata
SELECT COALESCE(NULLIF(TeslimEdenAd, N''), CAST(TeslimEdenKod AS NVARCHAR(20))) FROM @Form;  -- doğru
```

## 6. Örnek çıktı (LocalDB)

| Adım | Sonuç |
|---|---|
| `COALESCE(CAST(NULL AS NVARCHAR), 1)` tipi | `int` |
| Ad dolu satır, CAST yok | `Conversion failed ... 'Ayse Kaya' to data type int` |
| CAST ile | `7`, `Ayse Kaya` |
| `ISNULL(N'metin', 1)` tipi | `nvarchar` |

## 7. Sık yapılan hatalar

**Hata:** `COALESCE` yerine `ISNULL` yazıp sorunu "çözmek". **Neden riskli:** İlk argüman metinse çalışır ama ilk argüman kısa bir tipse (`NVARCHAR(10)`) uzun değer **kesilir**. Tipi bilinçli seçmek için `CAST` kullan.

**Hata:** Bir veritabanında test edip "çalışıyor" demek. **Neden:** Aynı adlı kullanıcı alanı (eklenti alanı) şirketten şirkete farklı tipte olabilir. Farklı kaynaklarda çalışacak SQL'de tipleri **açıkça** eşitle.

## 8. Doğrulama

```sql
SELECT TABLE_CATALOG, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = '<tablo>' AND COLUMN_NAME = '<alan>';   -- her veritabanında çalıştır, tipleri karşılaştır
```

## 9. Alıştırma

[exercises/coalesce-tip-onceligi.md](../exercises/coalesce-tip-onceligi.md)

## 10. İlgili konular

- [test-canli-ortamlari.md](../architecture/test-canli-ortamlari.md): test ve canlı şema farkı
