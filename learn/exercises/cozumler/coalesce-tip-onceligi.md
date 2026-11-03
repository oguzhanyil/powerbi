# Çözüm: COALESCE ve veri tipi önceliği

Alıştırma: [../coalesce-tip-onceligi.md](../coalesce-tip-onceligi.md)

## Alıştırma 1

Doğrulama: LocalDB'de çalıştırıldı.

| İfade | Tip | Değer |
|---|---|---|
| `COALESCE(NULL, 5, N'x')` | int | 5 (ilk dolu değer; `N'x'`'e hiç gelinmez, hata yok) |
| `COALESCE(N'12', 5)` | int | 12 (`'12'` sayıya çevrilebilir) |
| `COALESCE(N'12a', 5)` | int | **hata**: `'12a'` int'e çevrilemez |
| `ISNULL(CAST(NULL AS NVARCHAR(3)), N'uzun metin')` | nvarchar(3) | `uzu` (**kesildi**: tip ilk argümandan) |

**Neden:** COALESCE'in tipi bütün argümanlardan belirlenir; değer çevrilemezse ancak o satıra gelince hata olur. ISNULL'un tipi ve uzunluğu ilk argümandan gelir; ikinci argüman sessizce kesilebilir.
