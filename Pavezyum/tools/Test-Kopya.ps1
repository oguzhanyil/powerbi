<#
.SYNOPSIS
    Raporlarin TEST kopyalarini olusturur ya da TEST'te yapilan gelistirmeyi CANLI rapora aktarir.

.DESCRIPTION
    Gelistirme akisi:  CANLI rapor --(Olustur)--> test/<rapor>_TEST  --(Desktop'ta gelistir/dene)--> --(CanliyaAktar)--> CANLI rapor

    TEST kopyasi yalniz Power BI Desktop'ta kullanilir (yayimlanmaz, gateway gerekmez); ZZ_KK_TEST2'ye baglanir.
    Iki kopya arasindaki tek fark veritabani adidir: dosyalardaki "PAV-CANLI" <-> "ZZ_KK_TEST2" (SqlDatabase
    parametresi ve Ana Sayfa alt bilgisi). Kimlik dosyalari (.platform) ve Desktop onbellegi (.pbi) kopyalanmaz.

    SQL degisiklikleri bu betikle tasinmaz: once  .\deploy\Deploy-Sql.ps1 -Env PAV-TEST , canliya aktarirken
    .\deploy\Deploy-Sql.ps1 -Env PAV-CANLI .

.EXAMPLE
    .\tools\Test-Kopya.ps1 -Islem Olustur                              # iki raporun TEST kopyasi
    .\tools\Test-Kopya.ps1 -Islem Olustur -Rapor yoneticipanosu -Force  # var olan TEST kopyasini canlidan yeniden al
    .\tools\Test-Kopya.ps1 -Islem CanliyaAktar -Rapor uretimtakipraporu
#>
param(
    [Parameter(Mandatory = $true)][ValidateSet('Olustur', 'CanliyaAktar')][string]$Islem,
    [ValidateSet('uretimtakipraporu', 'yoneticipanosu', 'Hepsi')][string]$Rapor = 'Hepsi',
    # Olustur: var olan TEST kopyasinin ustune yazar (TEST'teki aktarilmamis gelistirme kaybolur).
    [switch]$Force
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
$TestDir = Join-Path $Root 'test'
$CanliDb = 'PAV-CANLI'
$TestDb = 'ZZ_KK_TEST2'
$utf8 = New-Object Text.UTF8Encoding($false)
$metinUzanti = @('.tmdl', '.json', '.pbir', '.pbism', '.pbip')

if (Get-Process PBIDesktop -ErrorAction SilentlyContinue) {
    throw 'Power BI Desktop acik. Kapatin (Desktop kapanirken kendi halini diske yazar).'
}

# Kaynak klasoru hedefe aynalar: hedefte kaynakta olmayan dosyalar silinir. .pbi ve .platform'a dokunulmaz.
function Aynala($kaynak, $hedef) {
    $atla = { param($rel) $rel -match '(^|\\)\.pbi(\\|$)' -or $rel -match '(^|\\)\.platform$' }
    if (Test-Path $hedef) {
        Get-ChildItem $hedef -Recurse -File | ForEach-Object {
            $rel = $_.FullName.Substring($hedef.Length + 1)
            if (-not (& $atla $rel) -and -not (Test-Path (Join-Path $kaynak $rel))) { Remove-Item $_.FullName -Force }
        }
    }
    Get-ChildItem $kaynak -Recurse -File | ForEach-Object {
        $rel = $_.FullName.Substring($kaynak.Length + 1)
        if (& $atla $rel) { return }
        $h = Join-Path $hedef $rel
        New-Item -ItemType Directory -Force (Split-Path $h) | Out-Null
        Copy-Item $_.FullName $h -Force
    }
    # Bos kalan klasorler (silinen gorseller)
    if (Test-Path $hedef) {
        Get-ChildItem $hedef -Recurse -Directory | Sort-Object { $_.FullName.Length } -Descending |
            Where-Object { -not (Get-ChildItem $_.FullName -Force) } | Remove-Item -Force
    }
}

# Metin dosyalarinda veritabani adini ve klasor adlarini degistirir.
function Cevir($klasor, $eskiDb, $yeniDb, $eskiAd, $yeniAd) {
    Get-ChildItem $klasor -Recurse -File | Where-Object { $metinUzanti -contains $_.Extension -and $_.FullName -notmatch '\\\.pbi\\' } | ForEach-Object {
        $t = [IO.File]::ReadAllText($_.FullName, $utf8)
        $y = $t.Replace($eskiDb, $yeniDb).Replace("$eskiAd.SemanticModel", "$yeniAd.SemanticModel").Replace("$eskiAd.Report", "$yeniAd.Report")
        if ($y -ne $t) { [IO.File]::WriteAllText($_.FullName, $y, $utf8) }
    }
}

function Platform($dosya, $tur, $ad) {
    $o = [ordered]@{
        '$schema' = 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json'
        metadata  = [ordered]@{ type = $tur; displayName = $ad }
        config    = [ordered]@{ version = '2.0'; logicalId = [guid]::NewGuid().ToString() }
    }
    [IO.File]::WriteAllText($dosya, ($o | ConvertTo-Json -Depth 5), $utf8)
}

$raporlar = if ($Rapor -eq 'Hepsi') { @('uretimtakipraporu', 'yoneticipanosu') } else { @($Rapor) }
foreach ($r in $raporlar) {
    $t = "${r}_TEST"
    if ($Islem -eq 'Olustur') {
        if ((Test-Path (Join-Path $TestDir "$t.pbip")) -and -not $Force) {
            Write-Warning "$t zaten var; atlandi (TEST'teki gelistirme korunur). Canlidan yeniden almak icin -Force."
            continue
        }
        foreach ($p in 'SemanticModel', 'Report') {
            Aynala (Join-Path $Root "$r.$p") (Join-Path $TestDir "$t.$p")
            $pf = Join-Path $TestDir "$t.$p\.platform"
            if (-not (Test-Path $pf)) { Platform $pf $p $t }
        }
        Copy-Item (Join-Path $Root "$r.pbip") (Join-Path $TestDir "$t.pbip") -Force
        Cevir $TestDir $CanliDb $TestDb $r $t
        Write-Host "TEST kopyasi hazir: test\$t.pbip  ($TestDb)" -ForegroundColor Green
    }
    else {
        if (-not (Test-Path (Join-Path $TestDir "$t.pbip"))) { throw "TEST kopyasi yok: test\$t.pbip" }
        # Geri donus icin canli rapor git'te temiz olmali.
        $kirli = & git -C $Root status --porcelain -- "$r.Report" "$r.SemanticModel" "$r.pbip"
        if ($kirli) { throw "CANLI $r'da commit'lenmemis degisiklik var. Once commit'leyin:`n$($kirli -join "`n")" }
        foreach ($p in 'SemanticModel', 'Report') {
            $hedef = Join-Path $Root "$r.$p"
            Aynala (Join-Path $TestDir "$t.$p") $hedef
            Cevir $hedef $TestDb $CanliDb $t $r
        }
        Write-Host "CANLI rapora aktarildi: $r.pbip" -ForegroundColor Green
        # git satir sonu uyarilarini stderr'e yazar. PowerShell 5.1'de Stop iken 2>$null bile hata kaydi uretip
        # betigi durdurur; bu satir icin tercih Continue yapilir.
        $onceki = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        & git -C $Root diff --stat -- "$r.Report" "$r.SemanticModel" 2>$null
        $ErrorActionPreference = $onceki
        Write-Host 'Sonraki adimlar: Desktop''ta acip kontrol -> commit -> SQL degistiyse Deploy-Sql -Env PAV-CANLI -> Yayimla.' -ForegroundColor Yellow
    }
}
