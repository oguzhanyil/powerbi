# Alıştırmalar: Veriden kod üretmek

Ders: [veri-ile-kod-uretmek.md](../programming/veri-ile-kod-uretmek.md) · Çözümler: [cozumler/veri-ile-kod-uretmek.md](cozumler/veri-ile-kod-uretmek.md)

Çalışma: [examples/tmdl-uret.js](../examples/tmdl-uret.js) → `learn/examples/tmdl-uret-deneme.js`.

## Alıştırma 1: Yeni tablo (kod, kolay)

**Problem:** `TABLOLAR`'a üçüncü bir tablo ekle:

- ad `Stok`, kaynak `rapor.Stok`
- kolonlar: `KalemKodu` (string), `Depo` (string), `Miktar` (double, biçim `#,0.###`)
- ölçü: `K_KalemSayisi` = `DISTINCTCOUNT(Stok[KalemKodu]) + 0`, biçim `#,0`

**Beklenen:** Çıktıda `===== Stok.tmdl  (… satir, 3 kolon, 1 olcu)` başlığı ve geçerli TMDL.

<details><summary>İpucu 1</summary>

Fonksiyona dokunma; yalnız veri ekle. `olcu` bir dizi dizisi: `[[ad, ifade, bicim]]`.
</details>

## Alıştırma 2: Yeni seçenek (kod, orta)

Şu an her kolon `summarizeBy: none` yazılıyor. Sayısal kolonların bazıları toplanabilir olmalı.

**Problem:** Kolon seçeneklerine `ozet` ekle: `['Tutar', 'double', { fmt: '#,0.00', ozet: 'sum' }]` yazılınca o kolon `summarizeBy: sum` alsın, `ozet` verilmeyen kolonlar `none` kalsın.

**Beklenen:** `AcikSatis.tmdl` çıktısında yalnız `Tutar` kolonu `summarizeBy: sum`.

<details><summary>İpucu 1</summary>

Fonksiyonda `'\t\tsummarizeBy: none'` metnini sabit yazmak yerine seçenekten oku. Seçenek yoksa varsayılan değer için `||` kullanabilirsin.
</details>

## Alıştırma 3: Düşün (okuma)

**Problem:** `tmdl-uret.js`'i iki kez çalıştırıp çıktıları karşılaştır. Hangi satırlar farklı? Bu, gerçek bir üretim betiğinin rapor oluştuktan sonra **neden** tekrar çalıştırılmadığıyla nasıl ilişkili?
