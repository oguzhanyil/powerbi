<#
.SYNOPSIS
    ORNEK: Bir dagitim (deploy) betiginin iskeleti. Hicbir veritabanina BAGLANMAZ; ne yapacagini yazar.

.DESCRIPTION
    Ders: learn/programming/powershell-temelleri.md
    Gercek dagitim betiklerindeki desenleri uydurma ortam ve SQL dosyalariyla gosterir:
      - param blogu, zorunlu parametre, ValidateSet, [switch]
      - $ErrorActionPreference = 'Stop' ve throw ile "ilk hatada dur"
      - JSON yapilandirma okuma (ConvertFrom-Json)
      - dosya listeleme, siralama, dongu
      - -WhatIf (SupportsShouldProcess): yalniz ne yapilacagini goster
      - canli ortamda onay sorusu, -Force ile atlama

.EXAMPLE
    powershell -File learn\examples\ornek-dagitim.ps1 -Ortam TEST -WhatIf
    powershell -File learn\examples\ornek-dagitim.ps1 -Ortam TEST
    powershell -File learn\examples\ornek-dagitim.ps1 -Ortam CANLI -Force
#>
[CmdletBinding(SupportsShouldProcess = $true)]          # -WhatIf ve -Confirm destegini acar
param(
    [Parameter(Mandatory = $true)]                       # verilmezse PowerShell sorar / hata verir
    [ValidateSet('TEST', 'CANLI')]                       # yalniz bu degerler kabul edilir
    [string]$Ortam,

    [switch]$Force                                       # varsa $true, yoksa $false (deger almaz)
)

$ErrorActionPreference = 'Stop'                          # her hata betigi durdursun (sessizce devam etmesin)
$kok = $PSScriptRoot                                     # bu betigin bulundugu klasor

# --- 1) Yapilandirma: ortam bilgisi koddan AYRI bir dosyada
$ortamlar = Get-Content (Join-Path $kok 'veri\ortamlar.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$hedef = $ortamlar.$Ortam                                # $Ortam = 'TEST' ise $ortamlar.TEST
if ($null -eq $hedef) { throw "Ortam bulunamadi: $Ortam" }

# --- 2) Calisacak dosyalar: ada gore sirali (01_, 02_ ... calisma sirasini belirler)
$dosyalar = @(Get-ChildItem (Join-Path $kok 'veri\sql') -Filter '*.sql' -File | Sort-Object Name)
if ($dosyalar.Count -eq 0) { throw 'Calistirilacak .sql dosyasi yok.' }

Write-Host "Hedef: $($hedef.sunucu) / $($hedef.veritabani)  [$Ortam]" -ForegroundColor Cyan
$dosyalar | ForEach-Object { Write-Host "  $($_.Name)" }   # | = boru: soldakinin ciktisi sagdakine girer

# --- 3) -WhatIf verildiyse burada dur (ShouldProcess false doner)
if (-not $PSCmdlet.ShouldProcess("$($hedef.sunucu)/$($hedef.veritabani)", "$($dosyalar.Count) dosya calistir")) {
    return
}

# --- 4) Canli ortam korumasi: yanlislikla canliya calistirmayi zorlastir
if ($hedef.canli -and -not $Force) {
    $cevap = Read-Host "CANLI ortam. Devam etmek icin veritabani adini yazin ($($hedef.veritabani))"
    if ($cevap -ne $hedef.veritabani) { Write-Host 'Iptal edildi.' -ForegroundColor Yellow; return }
}

# --- 5) Calistir (bu ornekte yalniz yaziyoruz; gercek betikte burada sqlcmd cagrilir)
foreach ($f in $dosyalar) {
    Write-Host "-> $($f.Name)" -NoNewline
    $ilkSatir = (Get-Content $f.FullName -TotalCount 1)
    Write-Host "  ok  ($ilkSatir)" -ForegroundColor Green
}
Write-Host "Tamamlandi: $($dosyalar.Count) dosya -> $Ortam" -ForegroundColor Green
