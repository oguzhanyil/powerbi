# Alıştırma: COALESCE ve veri tipi önceliği

Ders: [sql/coalesce-tip-onceligi.md](../sql/coalesce-tip-onceligi.md). Yalnız LocalDB'de dene.

## Alıştırma 1 — Tahmin et

**Problem:** Her ifadenin sonuç **tipini** ve **değerini** (ya da hata vereceğini) çalıştırmadan tahmin et:

1. `COALESCE(NULL, 5, N'x')`
2. `COALESCE(N'12', 5)`
3. `COALESCE(N'12a', 5)`
4. `ISNULL(CAST(NULL AS NVARCHAR(3)), N'uzun metin')`

Sonra `SQL_VARIANT_PROPERTY(<ifade>, 'BaseType')` ile tiplerini kontrol et.

**Beklenen çıktı:** 4 tahmin + gerçek sonuç.

<details><summary>İpucu 1</summary>
COALESCE: tüm argümanlar arasında en yüksek öncelikli tip. ISNULL: ilk argümanın tipi (uzunluğu dahil).
</details>

Tam çözüm: [cozumler/coalesce-tip-onceligi.md](cozumler/coalesce-tip-onceligi.md#alistirma-1)
