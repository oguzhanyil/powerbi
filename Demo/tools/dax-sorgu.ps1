# =====================================================================================
#  Acik Power BI Desktop modeline DAX sorgusu gonderir (yalniz okuma).
#
#  Calistir:
#    powershell -ExecutionPolicy Bypass -File Demo\tools\dax-sorgu.ps1 -Sorgu "EVALUATE ROW(""Borc"", [Borç])"
#    powershell -ExecutionPolicy Bypass -File Demo\tools\dax-sorgu.ps1 -Dosya Demo\tools\dogrulama.dax
#
#  Desktop her acilista yerel Analysis Services motorunu rastgele bir portta baslatir; port
#  msmdsrv.port.txt dosyasina yazilir. Betik en yeni port dosyasini bulur, Desktop'in kendi
#  ADOMD istemci DLL'iyle baglanir. Bir dosyada birden fazla sorgu varsa "-- ####" satiriyla ayrilir.
# =====================================================================================
param(
  [string]$Sorgu,
  [string]$Dosya,
  [int]$Port
)
$ErrorActionPreference = 'Stop'

if (-not $Port) {
  $pf = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\Power BI Desktop\AnalysisServicesWorkspaces" -Recurse -Filter msmdsrv.port.txt -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if (-not $pf) { throw 'Acik Power BI Desktop modeli bulunamadi.' }
  $Port = [int](Get-Content $pf.FullName -Encoding Unicode)
}
$dll = Get-ChildItem 'C:\Program Files\Microsoft Power BI Desktop\bin' -Filter 'Microsoft.PowerBI.AdomdClient.dll' -Recurse | Select-Object -First 1
Add-Type -Path $dll.FullName

$c = New-Object Microsoft.AnalysisServices.AdomdClient.AdomdConnection("Data Source=localhost:$Port")
$c.Open()
$katalog = @($c.GetSchemaDataSet('DBSCHEMA_CATALOGS', $null).Tables[0].Rows | ForEach-Object { $_['CATALOG_NAME'] })
if ($katalog.Count -eq 0) { throw "Port $Port acik ama model yuklu degil (Desktop hala aciliyor olabilir)." }
$c.ChangeDatabase($katalog[0])

$sorgular = if ($Dosya) { (Get-Content $Dosya -Raw -Encoding UTF8) -split '(?m)^-- ####.*$' } else { @($Sorgu) }
foreach ($s in $sorgular) {
  if (-not $s.Trim()) { continue }
  $baslik = ($s.Trim() -split "`n")[0]
  if ($baslik -match '^--') { Write-Output "`n$baslik" }
  $cmd = $c.CreateCommand(); $cmd.CommandText = $s
  try {
    $r = $cmd.ExecuteReader()
    $kolonlar = 0..($r.FieldCount - 1) | ForEach-Object { ($r.GetName($_) -replace '^\[|\]$' -replace '^.*\[', '') }
    Write-Output ($kolonlar -join ' | ')
    while ($r.Read()) {
      Write-Output ((0..($r.FieldCount - 1) | ForEach-Object {
        $v = $r.GetValue($_)
        if ($v -is [double] -or $v -is [decimal]) { '{0:N2}' -f $v } elseif ($v -is [datetime]) { $v.ToString('yyyy-MM-dd') } else { "$v" }
      }) -join ' | ')
    }
    $r.Close()
  } catch {
    Write-Output ("HATA: " + $_.Exception.Message)
  }
}
$c.Close()
