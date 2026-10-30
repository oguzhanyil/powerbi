# Alıştırmalar: Power Query parametresi

Ders: [power-query-parametre.md](../power-bi/power-query-parametre.md) · Çözümler: [cozumler/power-query-parametre.md](cozumler/power-query-parametre.md)

## Alıştırma 1: Üçüncü şirket (kod, kolay)

[examples/sema-parametre.js](../examples/sema-parametre.js) → `learn/examples/sema-parametre-deneme.js` olarak kopyala.

**Problem:** `FIRMA_D` adlı üçüncü bir şirket eklenecek. Kaç yeri değiştirmen gerekir? Değiştir ve `FIRMA_D` ile sorgu üret.

**Beklenen:** `… FROM "FIRMA_D".OINV T0 JOIN "FIRMA_D".INV1 T1 …`, hata yok.

## Alıştırma 2: Şirkete özgü sabit (düşünme, orta)

Satış kâr/zarar raporunun SQL'inde şu satır var:

```sql
AND T0."CardCode" != '<bir müşteri kodu>'
```

**Problem:** Rapor artık ikinci bir şirketle de çalışıyor. Bu satır ikinci şirkette neden **sessiz** bir hataya yol açabilir? Hangi bilgiyi kimden öğrenmeden düzeltmemelisin? Düzeltmek gerekirse iki farklı çözüm öner.

<details><summary>İpucu 1</summary>

Müşteri kodları şirketten şirkete benzersiz mi? İkinci şirkette aynı kod kime ait olabilir?
</details>

## Alıştırma 3: Hangi yaklaşım? (düşünme, orta)

Bir yönetici şunu istiyor: "Aynı ekranda iki şirketin kâr oranını yan yana görmek istiyorum."

**Problem:** Parametreli yaklaşım bunu karşılar mı? Karşılamıyorsa modelde neyin değişmesi gerekir? Bu değişikliğin bedeli ne?
