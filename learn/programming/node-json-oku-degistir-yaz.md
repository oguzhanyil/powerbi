# Node.js ile dosya oku → değiştir → yaz (yama betiği)

| | |
|---|---|
| Kategori | programming |
| Seviye | başlangıç → orta |
| Ön koşul | [sql-bilenler-icin-programlama.md](sql-bilenler-icin-programlama.md), [pbip-tmdl-pbir.md](../power-bi/pbip-tmdl-pbir.md) |
| Kaynak | SQL katmanlı üretim takip raporundaki 13 yama betiği (`tools/patch-*.js`) |
| Doğrulama | Örnek çalıştırıldı; ikinci çalıştırmada "değişiklik yok" sonucu alındı ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)) |

## 1. Öğrenme hedefi

- Bir JSON dosyasını okuyup bir ayarını değiştiren ve geri yazan küçük bir Node.js betiği yazabileceksin.
- Bir metin (TMDL) dosyasına "yoksa ekle" mantığıyla blok ekleyebileceksin.
- Projedeki herhangi bir `patch-*.js` dosyasını açıp ne yaptığını satır satır okuyabileceksin.

## 2. Hangi problemi çözer?

Rapor Desktop'ta oluşturulup kaydedildikten sonra küçük ama kesin değişiklikler gerekir: bir düğme eklemek, bir görselin başlığını açmak, modele bir ölçü eklemek. Bunları fareyle yapmak tekrar edilemez ve izlenemez. Yama betiği bu değişikliği **koda dönüştürür**: dosyayı açar, yalnız ilgili yeri değiştirir, kaydeder. Aynı yama test kopyasına da, canlı rapora da aynı şekilde uygulanabilir.

## 3. Temel kavramlar

| Kavram | Anlamı |
|---|---|
| `require('fs')` | Node.js'in dosya okuma/yazma aracını kullanıma almak. Kurulum gerekmez. |
| `require('path')` | Klasör yollarını işletim sistemine uygun birleştirmek (`\` / `/` derdi yok). |
| `__dirname` | Çalışan betiğin bulunduğu klasör. Betik nereden çağrılırsa çağrılsın doğru dosyayı bulmak için. |
| `JSON.parse(metin)` | JSON **metnini** JavaScript **nesnesine** çevirir. |
| `JSON.stringify(nesne, null, 2)` | Nesneyi 2 boşluk girintili JSON metnine çevirir. |
| Nesne yolu | `v.visual.objects.labels`: iç içe nesnelerde nokta ile ilerlemek |
| `a = a \|\| {}` | "a varsa kendisi, yoksa boş nesne". Olmayan bir yolu güvenle oluşturmak için. |

## 4. Adım adım: her yamanın iskeleti

```mermaid
flowchart LR
  A["Dosya yolu<br/>path.join(__dirname, ...)"] --> B["Oku<br/>fs.readFileSync"]
  B --> C["Çevir<br/>JSON.parse"]
  C --> D["Değiştir<br/>v.visual... = ..."]
  D --> E["Geri çevir<br/>JSON.stringify"]
  E --> F["Yaz<br/>fs.writeFileSync"]
```

Projedeki en kısa yama (bir matrisin başlık çubuğunu açar) tam olarak bu altı adımdır:

```js
const fs = require('fs');
const path = require('path');
const p = path.resolve(__dirname, '..', '<rapor>.Report/definition/pages/<sayfa>/visuals/<gorsel>/visual.json');
const lit = v => ({ expr: { Literal: { Value: v } } });
const v = JSON.parse(fs.readFileSync(p, 'utf8'));                                 // oku + çevir
v.visual.visualContainerObjects = v.visual.visualContainerObjects || {};          // yol yoksa aç
v.visual.visualContainerObjects.visualHeader = [{ properties: { show: lit('true') } }];  // değiştir
fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n', 'utf8');                   // çevir + yaz
console.log('ok');
```

| Satır | Ne yapıyor | Neden böyle |
|---|---|---|
| `path.resolve(__dirname, '..', …)` | Betiğin klasöründen bir üst klasöre çıkıp rapor dosyasına gider | Betik hangi klasörden çalıştırılırsa çalıştırılsın doğru dosya |
| `lit = v => (…)` | PBIR değer kabuğunu üreten yardımcı | Aynı kabuk onlarca kez yazılıyor; bir kez tanımla |
| `… \|\| {}` | `visualContainerObjects` yoksa oluştur | Olmayan nesnenin içine yazmaya çalışmak hata verir (`Cannot set properties of undefined`) |
| `= [{ … }]` | Ayarı **istenen değere eşitler** | Eklemek yerine eşitlemek: kaç kez çalışırsa çalışsın sonuç aynı ([idempotency.md](../concepts/idempotency.md)) |
| `+ '\n'` | Dosya sonuna satır sonu | Desktop'ın yazdığı biçime uymak; gereksiz git farkı çıkmasın |

### Metin (TMDL) dosyasına ekleme

TMDL JSON değil, metin. Burada `JSON.parse` yok; dosyayı **metin olarak** okur, `includes` / `replace` ile çalışırsın:

```js
let t = fs.readFileSync(dosya, 'utf8');
const nl = t.includes('\r\n') ? '\r\n' : '\n';           // dosyanın satır sonu (Windows/Unix) neyse onu kullan

if (t.includes('measure IadeTutar =')) return;           // KORUMA 1: zaten varsa çık
const capa = '\tcolumn Tutar';
if (!t.includes(capa)) throw new Error('beklenen halde degil');   // KORUMA 2: dosya beklediğimiz gibi değilse DUR

t = t.replace(capa, blok + capa);                        // bloğu "çapa"nın önüne koy
fs.writeFileSync(dosya, t, 'utf8');
```

**Çapa (anchor):** eklemenin yerini belirleyen, dosyada var olduğundan emin olduğun metin. Çapa bulunamazsa betik **sessizce devam etmez**, hata verip durur. Projedeki yamalar da aynı kalıbı kullanır: `throw new Error('PartiListesi sorgusu beklenen halde degil')`.

## 5. Açıklamalı örnek

[examples/json-yama.js](../examples/json-yama.js): örnek bir `visual.json`'a başlık ve gölge ekler, örnek bir TMDL'e ölçü ekler. Depodaki dosyalara **dokunmaz**: kopyaları geçici klasörde değiştirir ve yamayı **iki kez** çalıştırır.

## 6. Örnek girdi ve çıktı

```
1. calistirma -> visual.json: DEGISTI, Satis.tmdl: DEGISTI
2. calistirma -> visual.json: degisiklik yok, Satis.tmdl: degisiklik yok
```

İkinci satır betiğin **tekrar çalıştırılabilir** olduğunun kanıtı.

## 7. Sık yapılan hatalar

| Hata | Ne olur | Düzeltme |
|---|---|---|
| Olmayan yolun içine yazmak: `v.visual.visualContainerObjects.title = …` | `TypeError: Cannot set properties of undefined` | Önce `… = … \|\| {}` |
| `push` ile eklemek: `o.labels.push({…})` | Her çalıştırmada bir kopya daha eklenir | Değeri eşitle ya da önce "var mı?" diye bak |
| Göreli yol: `fs.readFileSync('visual.json')` | Betik başka klasörden çalışınca dosya bulunamaz (`ENOENT`) | `path.join(__dirname, …)` |
| Çapa bulunamayınca devam etmek | Yama "ok" der ama hiçbir şey değişmemiştir | `if (!t.includes(capa)) throw …` |
| Desktop açıkken çalıştırmak | Desktop kapanınca değişiklik kaybolur | Önce Desktop'ı kapat ([kod-ile-power-bi-is-akisi.md](../architecture/kod-ile-power-bi-is-akisi.md#altın-kural-desktop-açıkken-dosyaya-dokunma)) |
| Diziyi yeniden sıralarken **iç dizinin düzleşmesi** | Dosya geçerli JSON kalır ama **yapı bozulur**; Power BI raporu açamaz | Aşağıya bak |

### İç dizinin düzleşmesi

Rapor dosyalarında "dizi içinde dizi" yapısı vardır — dilimleyicinin seçili değerleri böyle saklanır:

```json
"Values": [ [ { "Literal": { "Value": "'A'" } } ], [ { "Literal": { "Value": "'B'" } } ] ]
```

Bu diziyi yeniden sıralamak isteyince PowerShell'in boru hattı iç dizileri **açar** ve yapı tek katmana iner:

```powershell
$v.Values = @(1,0 | ForEach-Object { $v.Values[$_] })    # YANLIŞ -> [ {...}, {...} ]
$v.Values = @(1,0 | ForEach-Object { , $v.Values[$_] })  # DOĞRU  -> [ [{...}], [{...}] ]
```

Baştaki `,` ifadeyi "tek elemanlı dizi" yapar ve açılmayı engeller. Aynı tuzak JavaScript'te `[].concat(...)` ve `flat()` ile, Python'da `sum(listeler, [])` ile kurulur.

**Asıl ders tek satırda:** çıktı **geçerli JSON** olduğu için `JSON.parse` / `ConvertFrom-Json` hata vermez. Hata ancak dosyayı okuyan program (burada Power BI) patlayınca ortaya çıkar. Bu yüzden yamadan sonra **yapıyı** kaynakla karşılaştır, yalnız "geçerli mi" diye bakma:

```powershell
# eleman SAYISI yetmez: bozuk halde de 2 eleman var. Elemanin DIZI olup olmadigina bak.
function YapiOzeti($d) { (@($d) | ForEach-Object { if ($_ -is [Array]) {'dizi'} else {'nesne'} }) -join ',' }
if ((YapiOzeti $yeni.Values) -ne (YapiOzeti $kaynak.Values)) { throw 'yapi bozuldu, yazma' }
```

Çalıştırılabilir örnek: [examples/json-dizi-duzlesmesi.ps1](../examples/json-dizi-duzlesmesi.ps1) — hatayı, iki doğru yöntemi ve yazmadan önceki kontrolü gösterir.

Gerçek bir olay: bir mizan raporunda dilimleyicinin seçim sırasını düzeltmek için dosya bu şekilde yeniden yazıldı; dosya geçerli JSON'du ama rapor açılmaz oldu. Dosya yedekten geri alındı. Bu yüzden **yamadan önce yedek al** — yamanın kendisi kadar önemli.

## 8. Doğrulama

1. Betiği iki kez çalıştır; ikinci çalıştırmada `git diff` değişmemeli.
2. `git diff` yalnız beklediğin satırları göstermeli.
3. Desktop'ta aç: görsel/ölçü beklendiği gibi mi?

## 9. Alıştırma

[exercises/node-json-yama.md](../exercises/node-json-yama.md)

## 10. İlgili konular

- [idempotency.md](../concepts/idempotency.md)
- [veri-ile-kod-uretmek.md](veri-ile-kod-uretmek.md): sıfırdan üretmek (yamanın tersi)
- Projedeki yamalar: [Pavezyum/tools/](../../Pavezyum/tools/) (`patch-matris-baslik.js` en kısası, `patch-slicer-arama.js` hem JSON hem TMDL değiştirir)
