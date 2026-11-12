# Çözüm: Deterministik sahte veri

## Alıştırma 1

14 çift sayı olduğu için `r2 % 14`, `r2` ile aynı teklik/çiftliğe sahiptir. Bu yüzden konu tarihe bağlanır: siparişten **tek** sayıda gün sonraki (`1 + çift`) aramaların hepsi "Teslimat bilgisi", **çift** sayıda gün sonrakilerin hepsi "Memnuniyet aramasi" olur. Veri rastgele görünür ama raporda "teslimat aramaları hep tek günlerde" gibi yapay bir desen çıkar. Her kurala ayrı tuz bu bağımlılığı kırar.

## Alıştırma 2

Çalıştırılarak doğrulandı (LocalDB, 200 sipariş):

```sql
CROSS APPLY (SELECT ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'A4-', S.No)))) % 10000 AS r4) R   -- yeni kural, yeni tuz
...
CASE WHEN R.r4 % 5 = 0 THEN N'Yüksek' ELSE N'Normal' END AS Oncelik
```

| Çalıştırma | Yüksek | Toplam | Özet |
|---|---|---|---|
| 1 | 34 | 200 | 30080 |
| 2 | 34 | 200 | 30080 |

34 / 200 = %17. Hash "rastgele" dağıldığı için oran %20 civarında olur, tam %20 olmaz. Tam oran gerekiyorsa `ROW_NUMBER()` ile kararlı bir sıraya göre her beşinci kayıt seçilir.

**Sık yanlış:** `r1`'i (adet sayısını) yeniden kullanmak. O zaman tek aramalı siparişlerin önceliği ile iki aramalılarınki ilişkili olur.
