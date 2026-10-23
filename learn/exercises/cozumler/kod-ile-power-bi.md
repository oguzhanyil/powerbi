# Çözümler: Kod ile Power BI çalışma akışı

Önce kendin dene: [../kod-ile-power-bi.md](../kod-ile-power-bi.md)

## Alıştırma 1

1. Desktop raporu açarken dosyaları **hafızaya** okudu.
2. Yama diskteki dosyayı değiştirdi; `git diff` diski gösterdiği için değişiklik göründü.
3. Desktop kapanırken **hafızadaki** (yamasız) hâli diske yazdı ve yamanın değişikliğinin üzerine yazdı.
4. `git diff` boş: disk, yamadan önceki hâline döndü.

Buna **yarış durumu** denir: aynı dosyaya iki yazar yazıyor, son yazan kazanıyor.

Kodla önlem (projedeki PowerShell betiklerinin yaptığı):

```js
const { execSync } = require('child_process');
const calisan = execSync('tasklist /FI "IMAGENAME eq PBIDesktop.exe"', { encoding: 'utf8' });
if (calisan.includes('PBIDesktop.exe')) throw new Error('Power BI Desktop acik. Once kapatin.');
```

`tasklist` Windows'ta çalışan işlemleri listeler (doğrulandı: Desktop kapalıyken `false`). Projede bu kontrol PowerShell betiklerinde ve yönetici panosunun **üretim** betiğinde (`Gen-YoneticiPanosu.js`, satır 16) var. `patch-*.js` yamalarında **yok**: kural yalnız yorum satırında yazılı ("Desktop KAPALIYKEN"). Aynı kontrolü yamalara da koymak, insan hafızasına güvenmek yerine iyi bir iyileştirme olur.

## Alıştırma 2

| İş | Seçim | Neden |
|---|---|---|
| a | **Yama** | Toplu ve tekrarlı; elle 5 sayfa × N başlık hem uzun hem tutarsızlık riski |
| b | **Önce elle, sonra betik** | Desktop'ta bir kez yap, `git diff` ile tarifini öğren, yamaya yaz |
| c | **Elle** | Tek seferlik deneme; kalıcı olacaksa sonra yamaya dönüştür |
| d | **Yama** (ya da test kopyası aktarım betiği) | Aynı değişikliği iki yere tekrar edilebilir biçimde uygulamak |
| e | **Elle de olur, dosyada da olur** | Tek bir ölçüyü düzeltmek için Desktop ya da TMDL'i doğrudan düzenlemek yeterli; önemli olan sonrasında doğrulama ve commit. |

Kod "her zaman" değil, **tekrar, tutarlılık ve izlenebilirlik** gerektiğinde değerli.

## Alıştırma 3

(a) **Yeni dosya** yazıyor: `visuals/btnTemizle/visual.json`. Klasörü yoksa `mkdirSync(…, { recursive: true })` ile oluşturuyor.

(b) **Evet.** Dosyayı her seferinde **baştan, aynı içerikle** yazıyor (teknik 3: tamamen yeniden yaz). Bedeli: Desktop'ta bu düğmeye elle yapılan bir ayar, yama tekrar çalışınca kaybolur.

(c) Muhtemelen Desktop'ta bir düğme ekleyip kaydettikten sonra oluşan dosyaya bakarak ("Desktop'a yaptır, farka bak"). `$schema` satırındaki şema adresi de alanların resmi tanımını gösterir.
