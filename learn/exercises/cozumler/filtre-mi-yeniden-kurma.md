# Çözüm: Filtrelemek mi, yeniden kurmak mı?

Alıştırma: [../filtre-mi-yeniden-kurma.md](../filtre-mi-yeniden-kurma.md)

## Alıştırma 1

1. **Filtre.** İstanbul müşterilerinin satırları filtresiz tabloda aynen var; yalnız diğerleri gizlenir.
2. **Yeniden kurma.** Tutarların kendisi değişir; filtresiz sonuçta "seçilen kurla hesaplanmış" satır yoktur.
3. **Yeniden kurma.** Ara üründen başlayan ağaçta 1. seviye ara üründür; ürün ağacının hiçbir satırında 1. seviye ara ürün değildir.
4. **Filtre.** Gecikme günü her satırda zaten hesaplı; koşula uyanlar gösterilir.

**Kural:** İstenen satırlar filtresiz sonuçta aynı içerikle varsa filtre; içerik (değer, seviye, kök) değişiyorsa yeniden kurma.

## Alıştırma 2

Eklenen satır: `yaz('Kok B', yollar('B'));`

Doğrulama: kopyada çalıştırıldı.

```
Kok B
  Lvl1=B  Lvl2=H2
```

1 satır, Lvl1 = B. B'nin tek girdisi H2.
