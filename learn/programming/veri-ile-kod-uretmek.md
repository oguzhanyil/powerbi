# Veriden kod üretmek (üretim betiği)

| | |
|---|---|
| Kategori | programming |
| Seviye | orta |
| Ön koşul | [node-json-oku-degistir-yaz.md](node-json-oku-degistir-yaz.md) |
| Kaynak | Yönetici panosunun model ve raporunu üreten betik; SQL fonksiyonunun tekrarlı kolonlarını üreten betik |
| Doğrulama | Örnek çalıştırıldı: 2 tablo, 6 kolon, 3 ölçü → 64 satırlık TMDL ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)) |

## 1. Öğrenme hedefi

- "Ne istediğimi **veri** olarak, nasıl yazılacağını **fonksiyon** olarak tanımla" fikrini açıklayabileceksin.
- Bir listeyi döngüyle dolaşıp metin (TMDL, SQL, JSON) üreten bir fonksiyon yazabileceksin.
- Aynı kalıbı tekrar eden görselleri bir **fabrika fonksiyonu** ile üretebileceksin.

## 2. Hangi problemi çözer?

Yönetici panosunda 6 tablo, onlarca kolon, 5 sayfada 38 kart var. Hepsini elle yazmak:

- **uzun**: her kolon 6-7 satır TMDL,
- **tutarsız**: bir kartta yazı boyutu 28, öbüründe yanlışlıkla 26,
- **değiştirilemez**: "bütün kartların köşesini yuvarla" = 30 dosyayı tek tek düzeltmek.

Çözüm, tekrar eden şeyi **bir kez** yazmak:

```
VERİ  (ne istiyorum)      →   FONKSİYON (nasıl yazılır)   →   ÇIKTI (dosyalar)
[['BelgeNo','int64'], …]       tabloTmdl(t)                     AcikSatis.tmdl
```

Yeni kolon = listeye bir satır. Biçim değişikliği = fonksiyonda tek satır, bütün çıktılara yansır.

Aynı fikir SQL'de de kullanılıyor: üretim zinciri fonksiyonunda `Lvl1 … Lvl20` gibi 20 kez tekrarlanan kolonları elle yazmak yerine bir PowerShell betiği SQL dosyasını üretiyor. Dosyanın başındaki not bunu açıkça söylüyor: "Fonksiyonu elle DEĞİL bu script üzerinden değiştirin."

## 3. Temel kavramlar

| Kavram | Örnek | Anlamı |
|---|---|---|
| Dizi | `[['BelgeNo', 'int64'], ['Tutar', 'double']]` | Sıralı liste; burada her eleman bir kolon tanımı |
| Şablon metin | `` `table ${t.ad}` `` | Ters tırnak içinde `${…}` yerine değer konur |
| Parçalama (destructuring) | `for (const [ad, tur, o = {}] of t.kolon)` | Dizinin elemanlarına isim ver; eksik olana varsayılan değer |
| Fabrika fonksiyonu | `kart(name, x, y, …)` | Parametrelere göre hep aynı biçimde bir nesne üretir |
| Fonksiyon döndüren veri | `siparisOlculeri('AcikSatis', 'S')` | Aynı ölçü ailesini farklı tablo/önek ile üretir |

## 4. Adım adım çalışma mantığı

1. **Veriyi tanımla:** tablolar, kolonlar, ölçüler birer liste.
2. **Tek öğe için fonksiyon yaz:** `tabloTmdl(t)`: bir tablo tanımı alır, TMDL metni döndürür.
3. **Döngüyle hepsine uygula:** `for (const t of TABLOLAR) yaz(…, tabloTmdl(t))`.
4. **Satırları dizide topla, sonda birleştir:** `s.push(…)` → `s.join('\n')`. Metni parça parça `+` ile eklemekten daha okunaklı.

## 5. Açıklamalı örnek

[examples/tmdl-uret.js](../examples/tmdl-uret.js):

```js
const SIPARIS_KOLON = [
  ['BelgeNo',     'int64',    { fmt: '0' }],
  ['MusteriAdi',  'string'],                       // seçenek yok → o = {} olacak
  ['SatirId',     'int64',    { gizli: true }],
];

const siparisOlculeri = (T, on) => [
  [`${on}_SatirSayisi`, `COUNTROWS(${T}) + 0`, '#,0'],
  [`${on}_ToplamTutar`, `SUM(${T}[Tutar]) + 0`, '#,0'],
];

function tabloTmdl(t) {
  const s = [`table ${t.ad}`, `\tlineageTag: ${randomUUID()}`, ''];
  for (const [ad, ifade, fmt] of t.olcu) {
    s.push(`\tmeasure ${ad} = ${ifade}`);
    if (fmt) s.push(`\t\tformatString: ${fmt}`);
    s.push(`\t\tlineageTag: ${randomUUID()}`, '');
  }
  for (const [ad, tur, o = {}] of t.kolon) {
    s.push(`\tcolumn ${ad}`, `\t\tdataType: ${tur}`);
    if (o.fmt) s.push(`\t\tformatString: ${o.fmt}`);
    if (o.gizli) s.push('\t\tisHidden');
    ...
  }
  return s.join('\n');
}
```

- `siparisOlculeri('AcikSatis', 'S')` → `S_SatirSayisi`, `S_ToplamTutar`… Aynı fonksiyon `('AcikSatinAlma', 'A')` ile satın alma ölçülerini üretir. **Bir kez yazılmış iş kuralı, iki tabloda tutarlı.**
- `+ 0`: DAX'ta boş tabloda `COUNTROWS` `BLANK` döner; `+ 0` kartta "boş" yerine `0` gösterir.
- `\t`: sekme karakteri. TMDL'de girinti sekmedir ([pbip-tmdl-pbir.md](../power-bi/pbip-tmdl-pbir.md#4-tmdl-okumak)).
- `randomUUID()`: her nesneye yeni kimlik. Üretim betiği her çalıştığında **yeni** GUID'ler verir; bu da üretim betiğinin neden tekrar çalıştırılmadığının bir başka nedeni (Desktop nesneleri farklı nesne sanar).

Görseller için aynı fikir **fabrika fonksiyonu**dur. Yönetici panosu betiğinde `kart(name, x, y, w, h, tablo, olcu, etiket)` çağrısı her seferinde aynı stilde bir kart `visual.json`'u üretir. Kartların rengini değiştirmek için tek bir yeri değiştirmek yeter.

## 6. Örnek girdi ve çıktı

```
===== AcikSatis.tmdl  (64 satir, 6 kolon, 3 olcu)
table AcikSatis
	lineageTag: 06085f5a-…

	measure S_SatirSayisi = COUNTROWS(AcikSatis) + 0
		formatString: #,0
		…
	column BelgeNo
		dataType: int64
		formatString: 0
		…
===== AcikSatinAlma.tmdl  (64 satir, 6 kolon, 3 olcu)
```

## 7. Sık yapılan hatalar

| Hata | Sonuç | Düzeltme |
|---|---|---|
| Üretim betiğini rapor oluştuktan sonra tekrar çalıştırmak | Desktop'ta yapılan ayarlar ezilir, GUID'ler değişir | "Varsa dur" kontrolü; sonraki değişiklikler yama ile |
| Üretilen dosyayı elle düzeltmek | Bir sonraki üretimde elle düzeltme kaybolur | Düzeltmeyi üretici betiğe yap, yeniden üret (SQL fonksiyonu örneğindeki kural) |
| Şablon metinde `'` yerine `` ` `` unutmak: `'table ${t.ad}'` | Çıktıda `${t.ad}` aynen yazılır | Şablon metin yalnız ters tırnakla çalışır |
| Veriyi ve kodu karıştırmak (her tablo için ayrı `if`) | Yeni tablo = kod değişikliği | Farkları veriye taşı (`{ gizli: true }`, `{ fmt: … }`) |

## 8. Doğrulama

- Üretilen metni bir kez gözle oku (örnek çıktıyı ekrana yazar).
- Üretilen PBIP'i Desktop'ta aç; hata yoksa model geçerli.
- Aynı veriyle iki kez üret, `git diff`'e bak: yalnız GUID'ler değişiyorsa üretim deterministik (her seferinde aynı) demektir.

## 9. Alıştırma

[exercises/veri-ile-kod-uretmek.md](../exercises/veri-ile-kod-uretmek.md)

## 10. İlgili konular

- [node-json-oku-degistir-yaz.md](node-json-oku-degistir-yaz.md): var olanı değiştirmek (yama)
- [kod-ile-power-bi-is-akisi.md](../architecture/kod-ile-power-bi-is-akisi.md): üretim ve yamanın akıştaki yeri
- Mevcut ders: [Kod ile Power BI raporu](../../Pavezyum/docs/howdo/05-egitim-kodla-rapor.md): küçük bir raporu baştan sona üreten örnek
