# Alıştırma: "Gösterilen kayıt" deseni ve detaya git

Ders: [power-bi/gosterilen-kayit-deseni.md](../power-bi/gosterilen-kayit-deseni.md)

## Alıştırma 1 — İki müşteri seçilirse

**Problem:** [examples/gosterilen-kayit.dax](../examples/gosterilen-kayit.dax) örneğinde dilimleyicide **iki** müşteri seçildiğini düşün: Akasya ve Çınar (ikinci sorgudaki `TREATAS` listesine `"Cinar"` ekle).

1. Çalıştırmadan önce hangi belgelerin görüneceğini tahmin et. Kullanıcı ne bekler, ölçü ne yapar?
2. `Gosterilen` ölçüsünü öyle değiştir ki varsayılan seçimin içinde değilse **seçimdeki ilk müşteri** gösterilsin.

**Beklenen çıktı:** Tahmin, değiştirilmiş ölçü ve yeni sonuç.

<details><summary>İpucu 1</summary>
İki değer seçiliyken `HASONEVALUE` ne döndürür?
</details>

<details><summary>Çözüm yaklaşımı</summary>
`IF(HASONEVALUE(...), tek değer, IF(varsayılan IN seçim, varsayılan, MIN(seçim)))`. Metin kolonunda `MIN` alfabetik ilk değeri verir.
</details>

Tam çözüm: [cozumler/gosterilen-kayit-deseni.md](cozumler/gosterilen-kayit-deseni.md#alistirma-1)

## Alıştırma 2 — Detaya git hedefi yaz

**Problem:** Bir raporda `Urun` tablosunun `Kod` kolonu için "Ürün Kartı" sayfası detaya git hedefi olacak. Sayfanın `page.json` dosyasına eklenmesi gereken iki parçayı yaz (dersteki örneği kullanabilirsin). Filtre adı ile parametredeki `boundFilter` arasındaki ilişkiyi bir cümleyle açıkla.

**Beklenen çıktı:** `filterConfig` ve `pageBinding` JSON parçaları.

<details><summary>İpucu 1</summary>
Detaya git filtresinin değeri (`filter`) yazılmaz; değeri kullanıcı sağ tıkladığında gelir.
</details>

Tam çözüm: [cozumler/gosterilen-kayit-deseni.md](cozumler/gosterilen-kayit-deseni.md#alistirma-2)
