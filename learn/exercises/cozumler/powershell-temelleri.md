# Çözümler: PowerShell temelleri

Önce kendin dene: [../powershell-temelleri.md](../powershell-temelleri.md)

## Alıştırma 1

1. `.\deploy\Deploy-Sql.ps1 -Env <test ortamı adı> -SkipJobs -WhatIf`
   - Ortam adları `deploy/environments.json`'daki anahtarlardır.
   - `-WhatIf` parametre bloğunda yok; `[CmdletBinding(SupportsShouldProcess = $true)]` onu (ve `-Confirm`'ü) **otomatik** ekler. Betik içinde `$PSCmdlet.ShouldProcess(...)` çağrısı `-WhatIf` verilince `false` döner.
2. `-Env` zorunlu (`Mandatory = $true`). Etkileşimli konsolda PowerShell değeri **sorar**; etkileşimsiz çalıştırmada (ör. zamanlanmış görev) hata verir.
3. `-Force`, canlı ortamdaki "veritabanı adını yazın" onayını atlar (otomasyon için). Test ortamında `production` alanı `false` olduğu için onay zaten sorulmaz; `-Force`'un etkisi yok.

## Alıştırma 2

Dosya listesinden hemen sonra (`-WhatIf` kontrolünden **önce**, çünkü `-WhatIf` de bu hatayı göstermeli):

```powershell
$bos = @($dosyalar | Where-Object { $_.Length -eq 0 })
if ($bos.Count -gt 0) { throw "Bos dosya: $($bos.Name -join ', ')" }
```

- `@( … )`: sonucu her zaman diziye çevir. Tek eleman dönünce de `.Count` güvenle çalışır.
- `$bos.Name -join ', '`: birden fazla boş dosya varsa hepsini tek mesajda göster.
- `$ErrorActionPreference = 'Stop'` sayesinde `throw` betiği gerçekten durdurur.

Doğrulama (çalıştırıldı): boş `03_bos.sql` ile çıktı `Bos dosya: 03_bos.sql`, sonrasında hiçbir `-> … ok` satırı yok. Dosya silinince betik normal çalışıyor.

## Alıştırma 3

1. **`=` atamadır, karşılaştırma değil.** `if ($LASTEXITCODE = 0)` önce `$LASTEXITCODE`'a `0` **atar**, sonra atanan değeri koşul olarak kullanır. `0` "yanlış" sayılır, bu yüzden **her zaman** `else` dalı çalışır. Üstelik gerçek çıkış kodu da silinmiş olur. Doğrusu `-eq`. (Çalıştırılarak doğrulandı: `$LASTEXITCODE = 5` iken `else` dalına gidiyor ve değişken `0` oluyor.)
2. **`sqlcmd` hatayı bildirmiyor.** `-b` olmadan `sqlcmd`, SQL hatasında bile çıkış kodu **0** döner. Doğrulandı: LocalDB'de `SELECT 1/0` → `-b` yokken 0, `-b` varken 1. Karşılaştırma doğru olsa bile ortada okunacak bir hata yoktur. Projedeki dağıtım betiği `sqlcmd`'yi `-b` ile çağırıyor.

Doğru hâli:

```powershell
& sqlcmd -S $sunucu -d $db -b -i $dosya
if ($LASTEXITCODE -ne 0) { throw "HATA: $dosya" }
Write-Host 'ok'
```

Ders: hata kontrolünde iki şey doğru olmalı: **program hatayı bildirmeli** (`-b`) ve **sen bildirimi doğru okumalısın** (`-ne 0`).
