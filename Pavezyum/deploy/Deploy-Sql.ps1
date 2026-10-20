<#
.SYNOPSIS
    sql/ altindaki raporlama nesnelerini (rpt semasi) secilen ortama deploy eder.

.DESCRIPTION
    Calisma sirasi: sql/*.sql -> tables -> views -> procs -> functions -> data -> jobs (her klasorde dosya adina gore).
    Butun scriptler idempotent (CREATE OR ALTER / IF NOT EXISTS) -- tekrar calistirmak guvenlidir.
    Ilk hatada durur. Basarili deploy sonunda rpt.SchemaVersion'a her script icin bir satir yazilir.

    Sifre dosyada TUTULMAZ: ortamda "user" tanimliysa $env:SQLCMDPASSWORD kullanilir,
    yoksa calisirken sorulur. "user" yoksa Windows kimlik dogrulamasi (-E) kullanilir.

.EXAMPLE
    .\deploy\Deploy-Sql.ps1 -Env PAV-CANLI -WhatIf     # sadece ne yapilacagini gosterir
    .\deploy\Deploy-Sql.ps1 -Env PAV-CANLI             # canli ortamda onay sorar
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param(
    [Parameter(Mandatory = $true)][string]$Env,
    # Canli ortam onay sorusunu atlar (otomasyon icin).
    [switch]$Force,
    # sql/jobs (SQL Agent job'lari) atlanir; tazeleme elle: EXEC rpt.UretimKenar_Yenile;
    [switch]$SkipJobs
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

# --- Ortam ---
$envs = Get-Content (Join-Path $PSScriptRoot 'environments.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$target = $envs.$Env
if ($null -eq $target) {
    throw "Ortam bulunamadi: '$Env'. Tanimli ortamlar: $(($envs.PSObject.Properties.Name) -join ', ')"
}

# --- sqlcmd ---
$sqlcmd = (Get-Command sqlcmd -ErrorAction SilentlyContinue).Source
if (-not $sqlcmd) {
    $sqlcmd = Get-ChildItem 'C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\*\Tools\Binn\SQLCMD.EXE' -ErrorAction SilentlyContinue |
        Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $sqlcmd) { throw 'sqlcmd bulunamadi.' }

# --- Script listesi ---
$sqlDir = Join-Path $root 'sql'
$files = @()
$folders = @('tables', 'views', 'procs', 'functions', 'data', 'jobs') | Where-Object { -not ($SkipJobs -and $_ -eq 'jobs') }
foreach ($dir in @($sqlDir) + ($folders | ForEach-Object { Join-Path $sqlDir $_ })) {
    if (Test-Path $dir) { $files += Get-ChildItem $dir -Filter '*.sql' -File | Sort-Object Name }
}
if ($files.Count -eq 0) { throw "sql/ altinda script yok." }

# --- Git commit (izlenebilirlik) ---
$commit = $null
try {
    $commit = (& git -C $root rev-parse --short HEAD 2>$null)
    if ($LASTEXITCODE -ne 0) { $commit = $null }
    elseif (& git -C $root status --porcelain -- sql) { $commit = "$commit-dirty" }
} catch { $commit = $null }
if (-not $commit) { $commit = 'no-commit' }

Write-Host ''
Write-Host "Hedef  : $($target.server) / $($target.database)  [$Env]" -ForegroundColor Cyan
Write-Host "Commit : $commit"
Write-Host 'Scriptler:'
$files | ForEach-Object { Write-Host ('  ' + $_.FullName.Substring($root.Length + 1)) }
Write-Host ''

if (-not $PSCmdlet.ShouldProcess("$($target.server)/$($target.database)", "$($files.Count) script deploy")) { $global:LASTEXITCODE = 0; return }

if ($target.production -and -not $Force) {
    $answer = Read-Host "CANLI ortam. Devam etmek icin veritabani adini yazin ($($target.database))"
    if ($answer -ne $target.database) { Write-Host 'Iptal edildi.' -ForegroundColor Yellow; return }
}

# --- Kimlik ---
$auth = @('-E')
if ($target.user) {
    $auth = @('-U', $target.user)
    if (-not $env:SQLCMDPASSWORD) {
        $sec = Read-Host "$($target.user) sifresi" -AsSecureString
        $env:SQLCMDPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
            [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
    }
}
$common = @('-S', $target.server, '-d', $target.database, '-C', '-b', '-f', '65001') + $auth

# --- Calistir ---
foreach ($f in $files) {
    $rel = $f.FullName.Substring($root.Length + 1)
    Write-Host "-> $rel" -NoNewline
    $out = & $sqlcmd @common -i $f.FullName 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Host '  HATA' -ForegroundColor Red
        $out | ForEach-Object { Write-Host "   $_" }
        throw "Deploy '$rel' adiminda durdu (sonraki scriptler calistirilmadi)."
    }
    Write-Host '  ok' -ForegroundColor Green
}

# --- Gecmis kaydi ---
$values = ($files | ForEach-Object {
    $rel = $_.FullName.Substring($root.Length + 1).Replace('\', '/').Replace("'", "''")
    "(N'$rel', N'$commit', N'$($env:COMPUTERNAME)')"
}) -join ', '
& $sqlcmd @common -Q "SET NOCOUNT ON; INSERT INTO rpt.SchemaVersion (ScriptName, GitCommit, Host) VALUES $values;" | Out-Null
if ($LASTEXITCODE -ne 0) { Write-Warning 'Scriptler calisti ama rpt.SchemaVersion kaydi yazilamadi.' }

Write-Host "Tamamlandi: $($files.Count) script -> $($target.server)/$($target.database)" -ForegroundColor Green
