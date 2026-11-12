# Deterministik sahte veri

| | |
|---|---|
| Kategori | sql |
| Seviye | orta |
| Ön koşul | [idempotency.md](../concepts/idempotency.md); SQL `CROSS APPLY` (biliyorsun) |
| Kaynak | bir ERP demo raporunda boş modüller (fırsat, aktivite) için üretilen veri |
| Doğrulama | [examples/deterministik-sahte-veri.sql](../examples/deterministik-sahte-veri.sql) LocalDB'de çalıştırıldı: iki çalıştırmada içerik özeti aynı, `NEWID()` ile farklı ([reviews/2026-11-11-muhatap-kur-abc.md](../reviews/2026-11-11-muhatap-kur-abc.md)) |

## 1. Öğrenme hedefi

Bu dersin sonunda rastgele görünen ama her çalıştırmada **aynı** sonucu veren SQL veri üreticisi yazabilecek ve neden `RAND()`/`NEWID()` kullanılmadığını açıklayabileceksin.

## 2. Hangi problemi çözer?

Demo ya da test için gerçek veride olmayan bir modülü doldurman gerekir (ör. aktiviteler). Veri:
- **gerçekçi** olmalı: gerçek siparişlere ve müşterilere bağlı, makul dağılımda,
- **tekrarlanabilir** olmalı: betik yeniden çalıştırılınca rapor rakamları değişmemeli. Yoksa doğrulama sorgularının beklenen değerleri her kurulumda bozulur, git farkı gürültüyle dolar.

## 3. Temel kavramlar

- **Deterministik:** Aynı girdi → hep aynı çıktı.
- **Hash (özet):** Metnin sabit uzunlukta parmak izi. `HASHBYTES('MD5', 'A1-101')` her yerde aynıdır.
- **Tuz (salt):** Anahtara eklenen ek (`A1-`, `A2-`). Aynı kayıttan birbirinden bağımsız birden çok sayı üretir.
- **Tekrar çalıştırılabilirlik:** Betik önce kendi ürettiğini siler, sonra yeniden üretir.

## 4. Adım adım çalışma mantığı

```sql
ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'A2-', S.No, N'-', K.Sira)))) % 14
```

1. `CONCAT(...)`: Kaydı ve amacı tanımlayan anahtar metin ("A2-101-1").
2. `HASHBYTES`: 16 baytlık özet. Girdi bir harf değişse tamamen farklı olur, bu yüzden rastgele görünür.
3. `CHECKSUM`: Özeti `int`'e indirger. `ABS`: işareti atar.
4. `% 14`: 0..13 aralığına sokar (ör. "1-14 gün sonra" için `1 + ... % 14`).

## 5. Açıklamalı örnek

[examples/deterministik-sahte-veri.sql](../examples/deterministik-sahte-veri.sql): 6 siparişe 0–2 takip araması üretir, betiği iki kez çalıştırmayı taklit eder:

```sql
CROSS APPLY (SELECT ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'A1-', S.No)))) % 10000 AS r1,   -- adet için
                    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'A2-', S.No, N'-', K.Sira)))) % 10000 AS r2) R  -- tarih için
WHERE K.Sira <= R.r1 % 3      -- sipariş başına 0, 1 ya da 2 arama
```

`CROSS APPLY` her satıra kendi sayılarını hesaplatır. Sayılar bir kez tanımlanır, birçok kuralda kullanılır.

## 6. Örnek girdi ve çıktı

| Çalıştırma | Arama | İçerik özeti |
|---|---|---|
| 1 | 3 | 555773825 |
| 2 | 3 | 555773825 |
| `NEWID()` ile 1 / 2 | | 14 / 11 (her seferinde farklı) |

## 7. Sık yapılan hatalar

| Hatalı | Ne olur | Neden | Düzeltme |
|---|---|---|---|
| `RAND()` / `NEWID()` | Her çalıştırmada farklı veri | Gerçekten rastgele | Kayda bağlı hash |
| Tüm kurallarda aynı anahtar (`CONCAT(S.No)`) | Kurallar birbirine bağımlı: uzun tarihli olanlar hep aynı konu olur | Tek sayı her yerde kullanılır | Her kurala farklı tuz |
| Önce silmemek | İkinci çalıştırmada veri ikiye katlanır | Betik idempotent değil | `DELETE` + `INSERT` ya da `MERGE` |
| Sırayı satır numarasından almak (`ROW_NUMBER() OVER (ORDER BY (SELECT 1))`) | Çalıştırmalar arasında sıra değişebilir | Sıra garanti değil | Kararlı bir `ORDER BY` (tarih, anahtar) |

## 8. Doğrulama

İçeriğin özetini iki çalıştırmada karşılaştır: `CHECKSUM_AGG(CHECKSUM(kolonlar))` aynı olmalı. Raporun doğrulama sorgularındaki beklenen sayılar (ör. durum başına adet) da sabit kalmalı.

## 9. Alıştırma

[exercises/deterministik-sahte-veri.md](../exercises/deterministik-sahte-veri.md)

## 10. İlgili konular

- [idempotency.md](../concepts/idempotency.md): tekrar çalıştırılabilir betik
- Gerçek projede: [rota: SAP B1 demo raporu](../projects/sap-b1-demo-raporu.md)
