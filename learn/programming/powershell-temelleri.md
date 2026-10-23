# PowerShell temelleri: dağıtım betiği okumak ve yazmak

| | |
|---|---|
| Kategori | programming |
| Seviye | başlangıç → orta |
| Ön koşul | [sql-bilenler-icin-programlama.md](sql-bilenler-icin-programlama.md) |
| Kaynak | SQL dağıtım betiği, test kopyası betiği, model üretim betiği |
| Doğrulama | Örnek beş durumda çalıştırıldı: `-WhatIf`, TEST, CANLI `-Force`, geçersiz ortam, CANLI'da yanlış onay ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)) |

## 1. Öğrenme hedefi

- Bir PowerShell betiğinin başındaki `param(...)` bloğunu okuyup betiğin nasıl çağrılacağını söyleyebileceksin.
- `-WhatIf`, `$ErrorActionPreference = 'Stop'`, `throw` ile güvenli betik yazabileceksin.
- Projedeki dağıtım betiğinin akışını baştan sona anlatabileceksin.

## 2. Hangi problemi çözer?

SQL nesnelerini veritabanına elle tek tek çalıştırmak hataya açık: sıra karışır (view, dayandığı tablodan önce çalışır), biri unutulur, yanlış veritabanı seçilir, kim neyi ne zaman çalıştırdı bilinmez. Dağıtım betiği bunu **tek komuta** indirir ve korumalar ekler:

- Doğru sırayla çalıştırır (`tables → views → procs → functions → data → jobs`).
- İlk hatada durur.
- Canlı ortamda veritabanı adını yazdırarak onay ister.
- `-WhatIf` ile hiçbir şey yapmadan **ne yapacağını** gösterir.
- Hangi dosyanın hangi Git sürümüyle çalıştığını veritabanına kaydeder.

## 3. Temel kavramlar

| Kavram | Örnek | Anlamı |
|---|---|---|
| Değişken | `$hedef = …` | Başında `$` olur |
| Parametre bloğu | `param([string]$Ortam, [switch]$Force)` | Betiğin dışarıdan aldığı değerler |
| `[Parameter(Mandatory = $true)]` | | Verilmezse çalışmaz |
| `[ValidateSet('TEST','CANLI')]` | | Yalnız bu değerler kabul edilir |
| `[switch]` | `-Force` | Değer almayan açma/kapama anahtarı |
| Boru (pipeline) | `Get-ChildItem … \| Sort-Object Name` | Soldakinin çıktısı sağdakine girer; `$_` = o anki öğe |
| Karşılaştırma | `-eq -ne -gt -lt -and -or -not` | `=` atama, karşılaştırma değil |
| `$ErrorActionPreference = 'Stop'` | | Her hata betiği durdurur (varsayılan: hatayı yaz ve **devam et**) |
| `throw '…'` | | Bilerek hata üret ve dur |
| `$PSScriptRoot` | | Betiğin bulunduğu klasör (Node'daki `__dirname`) |
| `$LASTEXITCODE` | | Son çalıştırılan **harici programın** (ör. `sqlcmd`) çıkış kodu; 0 = başarılı |

## 4. Adım adım: dağıtım betiğinin akışı

```mermaid
flowchart TD
  P["param: -Env, -Force, -WhatIf"] --> C["Ortamı JSON'dan oku<br/>(sunucu, veritabanı, canlı mı?)"]
  C --> F["SQL dosyalarını sırala"]
  F --> L["Hedefi ve dosya listesini yaz"]
  L --> W{"-WhatIf?"}
  W -- Evet --> X["Dur (hiçbir şey çalışmadı)"]
  W -- Hayır --> O{"Canlı ve -Force yok?"}
  O -- Evet --> Q["Veritabanı adını yazdır<br/>yanlışsa iptal"]
  O -- Hayır --> R
  Q --> R["Her dosya için sqlcmd"]
  R --> E{"$LASTEXITCODE = 0?"}
  E -- Hayır --> T["throw: DUR, sonrakiler çalışmaz"]
  E -- Evet --> R
  R --> V["Sürüm tablosuna kaydet"]
```

## 5. Açıklamalı örnek

[examples/ornek-dagitim.ps1](../examples/ornek-dagitim.ps1) aynı iskeleti uydurma ortam ve SQL dosyalarıyla kurar; **hiçbir veritabanına bağlanmaz**.

```powershell
[CmdletBinding(SupportsShouldProcess = $true)]     # -WhatIf desteğini açar
param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('TEST', 'CANLI')]
    [string]$Ortam,
    [switch]$Force
)
$ErrorActionPreference = 'Stop'

$ortamlar = Get-Content (Join-Path $PSScriptRoot 'veri\ortamlar.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$hedef = $ortamlar.$Ortam                           # $Ortam='TEST' → $ortamlar.TEST
```

- `[CmdletBinding(SupportsShouldProcess = $true)]` + `$PSCmdlet.ShouldProcess(…)`: `-WhatIf` verilince `ShouldProcess` **false** döner ve betik değişiklik yapmadan çıkar. Tehlikeli işlemden önce "ne olacak?" sorusunu sormanın standart yolu.
- `Get-Content … -Raw | ConvertFrom-Json`: dosyayı tek metin olarak oku, JSON'dan nesneye çevir. (Node'daki `JSON.parse(fs.readFileSync(…))`.)
- `$ortamlar.$Ortam`: nesnenin, adı değişkende duran alanına erişmek.

**Yapılandırma koddan ayrı:** sunucu ve veritabanı adları betikte değil, `ortamlar.json`'da. Yeni ortam eklemek için kod değişmez, JSON'a bir satır eklenir. **Şifre ise hiçbir dosyada yok**: gerçek betik ortam değişkeninden (`$env:SQLCMDPASSWORD`) okur ya da çalışırken sorar.

```powershell
if ($hedef.canli -and -not $Force) {
    $cevap = Read-Host "CANLI ortam. Devam etmek icin veritabani adini yazin ($($hedef.veritabani))"
    if ($cevap -ne $hedef.veritabani) { Write-Host 'Iptal edildi.'; return }
}
```

"Emin misiniz? (E/H)" sorusuna insanlar alışkanlıkla "E" der. **Veritabanı adını yazdırmak** dikkat ister; yanlış ortama dağıtımı zorlaştırır.

`"$($hedef.veritabani)"`: çift tırnaklı metin içinde ifade kullanmak için `$( … )`. Yalnız `"$hedef.veritabani"` yazsaydın `$hedef` nesnesi metne çevrilir, ardından `.veritabani` yazısı eklenirdi.

## 6. Örnek girdi ve çıktı

| Komut | Sonuç |
|---|---|
| `-Ortam TEST -WhatIf` | Hedef ve dosyalar yazılır, `What if: Performing the operation "2 dosya calistir"…`, hiçbir şey çalışmaz |
| `-Ortam TEST` | `-> 01_tablo.sql ok`, `-> 02_view.sql ok`, `Tamamlandi` |
| `-Ortam CANLI` + yanlış ad | `Iptal edildi.` |
| `-Ortam CANLI -Force` | Onay sorulmadan çalışır (otomasyon için) |
| `-Ortam URETIM` | `Cannot validate argument on parameter 'Ortam'… does not belong to the set "TEST,CANLI"` |

Çalıştırma: `powershell -ExecutionPolicy Bypass -File learn\examples\ornek-dagitim.ps1 -Ortam TEST -WhatIf`

## 7. Sık yapılan hatalar

| Hata | Ne olur | Düzeltme |
|---|---|---|
| `$ErrorActionPreference = 'Stop'` yok | Bir adım hata verir, betik **devam eder**, sonunda "Tamamlandı" yazar | Betiğin başına ekle |
| Harici programın hatasını kontrol etmemek | `sqlcmd` hata verse de PowerShell bunu hata saymaz | Her çağrıdan sonra `if ($LASTEXITCODE -ne 0) { throw … }` |
| `if ($a = 5)` | Karşılaştırma değil atama; hep doğru | `-eq` |
| Şifreyi betiğe yazmak | Şifre git geçmişine girer, silinse de kalır | Ortam değişkeni veya çalışırken sor |
| `"$nesne.alan"` | Beklenmedik metin | `"$($nesne.alan)"` |

## 8. Doğrulama

Önce her zaman `-WhatIf`; sonra TEST ortamı; canlı en son. Projede bu sıra: `Deploy-Sql.ps1 -Env <test ortamı> -WhatIf` → `-Env <test ortamı>` → `-Env <canlı ortam>` (ortam adları `deploy/environments.json`'da).

## 9. Alıştırma

[exercises/powershell-temelleri.md](../exercises/powershell-temelleri.md)

## 10. İlgili konular

- [idempotency.md](../concepts/idempotency.md): dağıtılan SQL betikleri neden tekrar çalıştırılabilir
- [test-canli-ortamlari.md](../architecture/test-canli-ortamlari.md)
- Projedeki betikler: [Deploy-Sql.ps1](../../Pavezyum/deploy/Deploy-Sql.ps1), [Test-Kopya.ps1](../../Pavezyum/tools/Test-Kopya.ps1)
