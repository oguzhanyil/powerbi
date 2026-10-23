# Alıştırmalar: Yama betiği (oku → değiştir → yaz)

Ders: [node-json-oku-degistir-yaz.md](../programming/node-json-oku-degistir-yaz.md) · Çözümler: [cozumler/node-json-yama.md](cozumler/node-json-yama.md)

Çalışma: [examples/json-yama.js](../examples/json-yama.js) dosyasını `learn/examples/json-yama-deneme.js` olarak kopyala. Örnek, dosyaları geçici klasöre kopyalayıp orada değiştirdiği için depoya zarar vermez.

## Alıştırma 1: Kart yazı boyutu ve rengi (kod, kolay)

**Problem:** Kopyadaki `gorselYamasi` fonksiyonuna ekle: kartın değer etiketinin (`visual.objects.labels`) yazı boyutu `20D`, rengi `#0B1220` olsun.

Renk değeri PBIR'de şöyle yazılır: `{ solid: { color: { expr: { Literal: { Value: "'#0B1220'" } } } } }`.

**Beklenen:** İlk çalıştırma `DEGISTI`, ikinci çalıştırma `degisiklik yok`. Son hâlde `labels` içinde `fontSize` = `20D` ve `color` var.

<details><summary>İpucu 1</summary>

Renk için de `lit` gibi küçük bir yardımcı yaz: `const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });`
</details>

<details><summary>Çözüm yaklaşımı</summary>

`push` kullanma; `labels` dizisini istenen son hâle **eşitle**: `o.labels = [{ properties: { fontSize: …, color: … } }]`. `objects` yoksa önce `|| {}` ile oluştur.
</details>

## Alıştırma 2: Modele ölçü ekle (kod, orta)

**Problem:** `modelYamasi` gibi ikinci bir fonksiyon yaz: `Satis.tmdl`'e `measure Adet = COUNTROWS(Satis)` ölçüsünü (biçim `#,0`) ekle. Aynı iki koruma olsun: varsa ekleme, çapa yoksa hata ver.

Sonra korumayı **sına**: geçici kopyada `column Tutar` satırını başka bir şeye değiştirip fonksiyonu çağır.

**Beklenen:** Normal durumda bir kez eklenir. Çapa bozulunca `Error: … beklenen halde degil` ile durur, dosyayı **değiştirmez**.

<details><summary>İpucu 1</summary>

Hatayı görmek için çağrıyı `try { … } catch (e) { console.log('HATA:', e.message); }` içine al.
</details>

## Alıştırma 3: Projedeki bir yamayı oku (okuma, orta)

[Pavezyum/tools/patch-slicer-arama.js](../../Pavezyum/tools/patch-slicer-arama.js) dosyasında `// 2) Parti slicer'i -> Kalem slicer'i: filtre yok` bölümünü oku:

```js
const others = (pg.visualInteractions || []).filter(x => !(x.source === 'slicerParti' && x.target === 'slicerKalem'));
pg.visualInteractions = [...others, { source: 'slicerParti', target: 'slicerKalem', type: 'NoFilter' }];
```

**Problem:** (a) Bu iki satır ne yapıyor? (b) Neden doğrudan `pg.visualInteractions.push({...})` yazılmamış? (c) `...others` ne demek?
