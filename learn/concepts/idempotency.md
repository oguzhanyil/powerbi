# Idempotency: tekrar çalıştırılabilir betik

| | |
|---|---|
| Kategori | concepts |
| Seviye | başlangıç |
| Ön koşul | — |
| Kaynak | SQL dağıtım betikleri (`CREATE OR ALTER`, `IF NOT EXISTS`) ve rapor yama betikleri |
| Doğrulama | Yama örneği iki kez çalıştırıldı, ikincisinde değişiklik olmadı ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)) |

## 1. Öğrenme hedefi

- "Idempotent" kelimesini kendi cümlenle tanımlayabileceksin.
- Bir betiğin idempotent olup olmadığını okuyarak anlayabileceksin.
- Idempotent olmayan bir adımı idempotent hâle getirebileceksin.

## 2. Hangi problemi çözer?

Betikler gerçek hayatta **birden fazla kez** çalışır:

- dağıtım yarıda kesildi, baştan çalıştırıldı;
- yama test kopyasına uygulandı, sonra canlıya;
- iki kişi aynı yamayı habersiz çalıştırdı.

Betik ikinci çalışmada hata verirse ("tablo zaten var") ya da işi iki kez yaparsa (aynı düğme iki kez eklendi), betiği çalıştırmak **korkulan** bir iş olur. Idempotent betik ise "emin değilsen bir daha çalıştır" rahatlığı verir.

## 3. Tanım

> Bir işlem **idempotent**tir, eğer onu bir kez de yapsan on kez de yapsan sonuç aynıysa.

Günlük hayattan: asansörün çağır düğmesine 5 kez basmak 5 asansör getirmez (idempotent). Bankada "100 TL gönder"e 5 kez basmak 500 TL gönderir (idempotent değil).

Anahtar fikir: **"şunu ekle"** yerine **"son hâl şöyle olsun"** demek.

## 4. Üç teknik

| Teknik | SQL | JavaScript yama |
|---|---|---|
| **1. Oluştur ya da değiştir** | `CREATE OR ALTER VIEW …` | Ayarı eklemek yerine istenen değere **eşitle**: `vco.title = [ … ]` |
| **2. Yoksa yap** | `IF OBJECT_ID('dbo.T') IS NULL CREATE TABLE …` | `if (!t.includes('measure X =')) { …ekle… }` |
| **3. Tamamen yeniden yaz** | `DROP` + `CREATE` (veri kaybına dikkat) | Görselin `visual.json`'unu her seferinde baştan yaz |

Hangisi seçilir?

- **Tablo** gibi içinde veri olan nesneler: *2. Yoksa yap.* (Baştan yaratmak veriyi siler.)
- **View, fonksiyon, prosedür** gibi verisiz nesneler: *1. Oluştur ya da değiştir.*
- **Yamanın kendi oluşturduğu dosya** (ör. yeni bir düğme): *3. Baştan yaz.* (Projede düğme ekleyen yamalar böyle.)
- **Desktop'ın da düzenlediği dosya**: *1 veya 2*. Baştan yazmak Desktop'ın eklediği ayarları siler.

## 5. Açıklamalı örnek

```js
// İdempotent DEĞİL: her çalıştırmada bir etiket daha eklenir
o.labels.push({ properties: { fontSize: lit('28D') } });

// İdempotent: son hâli tanımlar
o.labels = [{ properties: { fontSize: lit('28D') } }];
```

```js
// TMDL'e ölçü ekleme: "yoksa yap" + koruma
if (t.includes('measure IadeTutar =')) return false;        // zaten var → dokunma
if (!t.includes('\tcolumn Tutar')) throw new Error('...');  // dosya beklenmedik hâlde → DUR
t = t.replace('\tcolumn Tutar', blok + '\tcolumn Tutar');
```

Çalıştırılabilir hâli: [examples/json-yama.js](../examples/json-yama.js).

## Korumalar

Idempotency'nin kardeşi **hızlı başarısız olmak**tır (fail fast): betik, dosyayı beklediği hâlde bulamazsa **tahmin yürütmez, durur**.

Projedeki bir yama, bir SQL sorgusunu eski hâlinden yeni hâline çevirirken üç durumu ayırır:

```js
if (t.includes(eski)) t = t.replace(eski, yeni);          // eski hâlde → çevir
else if (!t.includes(yeni)) throw new Error('...beklenen halde degil');   // ne eski ne yeni → DUR
// yeni hâlde → hiçbir şey yapma (zaten uygulanmış)
```

Bu üç satır, "bir yama nasıl yazılmalı?" sorusunun kısa cevabıdır.

## 6. Örnek girdi ve çıktı

```
1. calistirma -> visual.json: DEGISTI, Satis.tmdl: DEGISTI
2. calistirma -> visual.json: degisiklik yok, Satis.tmdl: degisiklik yok
```

## 7. Sık yapılan hatalar

| Hata | Belirti |
|---|---|
| `push` / `+=` ile ekleme | Her çalıştırmada kopya artar |
| `CREATE TABLE` korumasız | İkinci dağıtımda "There is already an object named …" |
| `DROP TABLE` + `CREATE TABLE` ile "idempotent yapmak" | Betik tekrar çalışır ama **veri silinir** |
| Koruma var, "beklenmedik hâl" kontrolü yok | Yama çalışır, "ok" der, hiçbir şey yapmaz; hata aylar sonra fark edilir |

## 8. Doğrulama

**İki kez çalıştır testi:** betiği çalıştır, `git diff`'i kaydet; tekrar çalıştır. İkinci çalıştırma yeni bir fark üretmemeli. SQL için: dağıtımı TEST ortamında iki kez çalıştır, ikincisi hatasız bitmeli.

## 9. Alıştırma

[exercises/idempotency.md](../exercises/idempotency.md)

## 10. İlgili konular

- [node-json-oku-degistir-yaz.md](../programming/node-json-oku-degistir-yaz.md)
- [powershell-temelleri.md](../programming/powershell-temelleri.md): dağıtım betiği
- [test-canli-ortamlari.md](../architecture/test-canli-ortamlari.md)
