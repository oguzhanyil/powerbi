# Çözümler: Yama betiği

Önce kendin dene: [../node-json-yama.md](../node-json-yama.md)

## Alıştırma 1

`gorselYamasi` içine, `jsonYaz`'dan önce:

```js
const renk = hex => ({ solid: { color: lit(`'${hex}'`) } });

v.visual.objects = v.visual.objects || {};
v.visual.objects.labels = [{ properties: { fontSize: lit('20D'), color: renk('#0B1220') } }];
```

- `` `'${hex}'` ``: ters tırnaklı şablon metin; içindeki tek tırnaklar Power BI'ın metin tırnağı. Sonuç: `"'#0B1220'"`.
- Eşitleme olduğu için ikinci çalıştırmada dosya aynı kalır.

**Sık yanlış:** `v.visual.objects.labels.push({ … })`. İlk çalıştırmada iki etiket ayarı olur (eski 28D + yeni 20D), her çalıştırmada bir tane daha eklenir.

## Alıştırma 2

```js
function adetOlcusuEkle(dosya) {
  let t = fs.readFileSync(dosya, 'utf8');
  const nl = t.includes('\r\n') ? '\r\n' : '\n';
  if (t.includes('measure Adet =')) return false;                 // zaten var
  const capa = '\tcolumn Tutar';
  if (!t.includes(capa)) throw new Error('Satis.tmdl beklenen halde degil: "column Tutar" bulunamadi');
  const blok = ['\tmeasure Adet = COUNTROWS(Satis)', '\t\tformatString: #,0',
    '\t\tlineageTag: ' + require('crypto').randomUUID(), '', ''].join(nl);
  fs.writeFileSync(dosya, t.replace(capa, blok + capa), 'utf8');
  return true;
}

// Korumayı sınamak:
const p = path.join(calisma, 'Satis.tmdl');
fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('\tcolumn Tutar', '\tcolumn TUTAR_BOZUK'));
try { adetOlcusuEkle(p); } catch (e) { console.log('HATA:', e.message); }
```

Çıktı (çalıştırılarak doğrulandı): `HATA: Satis.tmdl beklenen halde degil: "column Tutar" bulunamadi`. Dosya değişmedi, çünkü `throw` yazma satırından **önce**.

**Neden önemli?** Koruma olmasaydı `t.replace(capa, …)` çapayı bulamaz, metni **değiştirmeden** döndürür, betik dosyayı aynen yazar ve "ok" der. Ölçü eklenmemiştir ama kimse fark etmez.

## Alıştırma 3

(a) Sayfanın etkileşim listesinden "Parti slicer'ı → Kalem slicer'ı" kaydını (varsa) **çıkarır**, sonra o kaydı istenen hâliyle (`NoFilter`) **ekler**. Sonuç: listede bu ikili için **tam bir** kayıt, doğru türde.

(b) `push` her çalıştırmada bir kayıt daha eklerdi: aynı ikili için iki-üç kayıt, belki farklı türlerle. "Önce çıkar, sonra ekle", listeler için idempotent eklemenin standart yoludur.

(c) `...others` **yayma (spread)** işlecidir: `others` dizisinin elemanlarını yeni dizinin içine tek tek açar. `[...a, x]` = "a'nın bütün elemanları, sonra x" (yeni bir dizi; `a` değişmez).

`(pg.visualInteractions || [])`: sayfada hiç etkileşim kaydı yoksa boş diziyle başla.
