# Alıştırmalar: PowerShell temelleri

Ders: [powershell-temelleri.md](../programming/powershell-temelleri.md) · Çözümler: [cozumler/powershell-temelleri.md](cozumler/powershell-temelleri.md)

## Alıştırma 1: Parametre bloğunu oku (okuma, kolay)

[Pavezyum/deploy/Deploy-Sql.ps1](../../Pavezyum/deploy/Deploy-Sql.ps1) dosyasının `param(...)` bloğunu oku.

**Problem:**
1. Betiği test ortamına, SQL Agent job'larını **atlayarak** ve **hiçbir şey çalıştırmadan** (yalnız ne yapacağını görerek) çalıştıracak komutu yaz.
2. `-Env` vermeden çalıştırırsan ne olur?
3. `-Force` ne işe yarar? Test ortamında bir etkisi var mı?

<details><summary>İpucu 1</summary>

`-WhatIf` parametre bloğunda yazmıyor. Nereden geliyor? Bloğun üstündeki `[CmdletBinding(...)]` satırına bak.
</details>

## Alıştırma 2: Boş dosya koruması (kod, orta)

[examples/ornek-dagitim.ps1](../examples/ornek-dagitim.ps1) → `learn/examples/ornek-dagitim-deneme.ps1` olarak kopyala.

**Problem:** Dosya listesi hazırlandıktan sonra, çalıştırmadan **önce**: içi boş (0 bayt) bir `.sql` dosyası varsa betik şu mesajla dursun: `Bos dosya: <dosya adı>`.

Sına: `learn/examples/veri/sql/` altına geçici olarak boş bir `03_bos.sql` dosyası koy, betiği `-Ortam TEST` ile çalıştır, sonra dosyayı sil.

**Beklenen:** Betik `Bos dosya: 03_bos.sql` ile durur; hiçbir `-> … ok` satırı yazılmaz.

<details><summary>İpucu 1</summary>

`Get-ChildItem` ile gelen dosya nesnelerinin `Length` özelliği bayt cinsinden boyuttur. `Where-Object { $_.Length -eq 0 }`.
</details>

<details><summary>Çözüm yaklaşımı</summary>

Kontrolü `-WhatIf`'ten de önce mi koymalısın, sonra mı? `-WhatIf` "ne olacak?" sorusunu cevaplıyor; boş dosya varsa cevap "hata" olmalı.
</details>

## Alıştırma 3: Hatayı bul (okuma, orta)

```powershell
& sqlcmd -S $sunucu -d $db -i $dosya
if ($LASTEXITCODE = 0) { Write-Host 'ok' } else { throw 'HATA' }
```

**Problem:**
1. Bu kod `sqlcmd` **başarılı** olsa bile hep `HATA` veriyor. Neden?
2. Karşılaştırmayı düzelttin. Şimdi `SELECT 1/0` gibi hatalı bir SQL dosyası çalıştırınca betik `ok` yazıyor. Neden? (İpucu: `sqlcmd`'nin `-b` parametresi.)
