param([int]$MaxLvl = 20)
# uretimtakipraporu PBIP'inin model (TMDL) ve rapor (PBIR) dosyalarini uretir.
# Kullanim: .\tools\Gen-PowerBI.ps1          (Power BI Desktop KAPALIYKEN calistirin)
# Seviye sayisi rpt.fn_PartiZinciri ile ayni olmali (tools\Gen-FnPartiZinciri.ps1 -MaxLvl).
$ErrorActionPreference = 'Stop'
if (Get-Process PBIDesktop -ErrorAction SilentlyContinue) {
    throw 'Power BI Desktop acik. Kapatmadan dosya yazilmaz (Desktop kapanirken kendi hafizasindaki hali diske yazar).'
}
$Root = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object Text.UTF8Encoding($false)
function W($path, $text) {
    $dir = Split-Path $path
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
    [IO.File]::WriteAllText($path, ($text -replace "`r`n", "`n"), $utf8)
}
function G { [guid]::NewGuid().ToString() }
$L  = 1..$MaxLvl
$T  = 'UretimZinciri'
$TL = 'PartiListesi'
$sm = Join-Path $Root 'uretimtakipraporu.SemanticModel\definition'

# ---------------- parametreler ----------------
# pKalem / pPartiler: PartiListesi[Kalem] / [Parti] slicer'larina bagli dinamik M parametreleri.
# Baglanti Desktop'in "Parametreye bagla" ayarinin TMDL karsiligi: parametrede parameterValuesColumn,
# sutunda extendedProperty ParameterMetadata (kind 1). Ikisi de tek secim; parti secilmezse
# pPartiler varsayilan '__TUMU__' kalir ve fonksiyon kalemin en yeni partisini getirir.
W (Join-Path $sm 'expressions.tmdl') @"
expression SqlServer = "SAP-SERVER" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]
	lineageTag: $(G)

	annotation PBI_ResultType = Text

expression SqlDatabase = "PAV-CANLI" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]
	lineageTag: $(G)

	annotation PBI_ResultType = Text

expression pKalem = "YM.95.005" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]
	lineageTag: $(G)
	parameterValuesColumn: $TL.Kalem

	annotation PBI_ResultType = Text

expression pPartiler = "__TUMU__" meta [IsParameterQuery=true, Type="Text", IsParameterQueryRequired=true]
	lineageTag: $(G)
	parameterValuesColumn: $TL.Parti

	annotation PBI_ResultType = Text

"@

# ---------------- ortak yardimcilar ----------------
function Add-Col($n, $t, [switch]$Hidden, $fmt = $null, $sum = 'none', [switch]$ParamBound, $SelectAll = $null) {
    $s = "`tcolumn $n`n`t`tdataType: $t`n"
    if ($fmt) { $s += "`t`tformatString: $fmt`n" }
    if ($Hidden) { $s += "`t`tisHidden`n" }
    $s += "`t`tlineageTag: $(G)`n`t`tsummarizeBy: $sum`n`t`tsourceColumn: $n`n`n"
    if ($ParamBound) {
        # Desktop'in "Parametreye bagla" ciktisi; SelectAll verilirse coklu secim + "Tumunu sec" (slicer temizlenebilir)
        $multi = if ($SelectAll) { ",`n`t`t`t`t  `"supportsMultipleValues`": true,`n`t`t`t`t  `"selectAllValue`": `"$SelectAll`"" } else { '' }
        $s += "`t`textendedProperty ParameterMetadata =`n`t`t`t`t{`n`t`t`t`t  `"version`": 2,`n`t`t`t`t  `"kind`": 1$multi`n`t`t`t`t}`n`n"
    }
    $s + "`t`tannotation SummarizationSetBy = User`n`n"
}
function Add-Measure($n, $expr, $fmt = $null, [switch]$Hidden) {
    $lines = ($expr -split "`n" | % { "`t`t`t$_" }) -join "`n"
    $s = "`tmeasure $n = ```````n$lines`n`t`t`t```````n"
    if ($fmt) { $s += "`t`tformatString: $fmt`n" }
    if ($Hidden) { $s += "`t`tisHidden`n" }
    $s + "`t`tlineageTag: $(G)`n`n"
}

# ---------------- PartiListesi (Import): slicer kaynagi ----------------
$pl = "table $TL`n`tlineageTag: $(G)`n`n"
$pl += Add-Col 'Kalem' 'string' -ParamBound      # "KOD | AD": slicer'da kod ya da adla aranabilsin
$pl += Add-Col 'KalemKodu' 'string'
$pl += Add-Col 'KalemAdi' 'string'
$pl += Add-Col 'Parti' 'string' -ParamBound -SelectAll '__TUMU__'
$pl += Add-Col 'Tip' 'string'
$pl += @"
	partition $TL = m
		mode: import
		source =
				let
				    Kaynak = Sql.Database(SqlServer, SqlDatabase, [Query = "SELECT ItemCode + N' | ' + ISNULL(ItemName, N'') AS Kalem, ItemCode AS KalemKodu, ItemName AS KalemAdi, DistNumber AS Parti, Tip FROM rpt.UretimParti WHERE Tip <> N'H'"])
				in
				    Kaynak

	annotation PBI_ResultType = Table

"@
W (Join-Path $sm "tables\$TL.tmdl") $pl

# ---------------- UretimZinciri (DirectQuery): secime gore zincir ----------------
# Seviye olculeri: Matrix'te hangi Lvl'de durulduysa o seviyenin KENDI degerini dondurur (ISINSCOPE).
function LvlSwitch($src) {
    $parts = ($L | Sort-Object -Descending) | % { "`tISINSCOPE($T[Lvl$_]), MAX($T[$src$_])" }
    "SWITCH(TRUE(),`n" + ($parts -join ",`n") + ",`n`tBLANK())"
}
$seviye = "SWITCH(TRUE(),`n" + ((($L | Sort-Object -Descending) | % { "`tISINSCOPE($T[Lvl$_]), $_" }) -join ",`n") + ",`n`tBLANK())"
# Koken bilgisi sadece yapraktaki hammadde satirinda (o satirin kendi seviyesinde) gorunur.
function Koken($col) { "IF(HASONEVALUE($T[SatirID]) && MAX($T[Derinlik]) = [_Seviye],`n`tCONCATENATEX(FILTER(DISTINCT($T[$col]), NOT ISBLANK($T[$col])), $T[$col], `", `"))" }

$z = "table $T`n`tlineageTag: $(G)`n`n"
$z += Add-Measure '_Seviye' $seviye -Hidden
$z += Add-Measure 'KalemAdi' (LvlSwitch 'KalemAdiLvl')
$z += Add-Measure 'UretimNo' (LvlSwitch 'UretimNoLvl')
$z += Add-Measure 'OlcuKontrolNo' (LvlSwitch 'OlcuKontrolNoLvl')    # [@HS_MSRMNTCONTFORM].DocEntry
$z += Add-Measure 'Tip' (LvlSwitch 'TipLvl')
$z += Add-Measure 'TuketilenMiktar' (LvlSwitch 'TuketilenMiktarLvl') '#,0.###'
$z += Add-Measure 'UretilenMiktar' (LvlSwitch 'UretilenMiktarLvl') '#,0.###'
$z += Add-Measure 'KokenTedarikciListesi' (Koken 'KokenTedarikci')
$z += Add-Measure 'KokenBelgeNoListesi' (Koken 'KokenBelgeNo')
$z += Add-Measure 'KokenBelgeTuruListesi' (Koken 'KokenBelgeTuru')
$z += Add-Measure 'KokenTarihi' "IF(HASONEVALUE($T[SatirID]) && MAX($T[Derinlik]) = [_Seviye], MAX($T[KokenTarih]))" 'dd.MM.yyyy'
$z += Add-Col 'SatirID' 'int64' -Hidden
$z += Add-Col 'SecilenItemCode' 'string'
$z += Add-Col 'SecilenDistNumber' 'string'
$z += Add-Col 'Derinlik' 'int64'
$z += Add-Col 'Tekrar' 'boolean'
$z += Add-Col 'KesildiMi' 'boolean'
$z += Add-Col 'KokenBelgeTuru' 'string' -Hidden
$z += Add-Col 'KokenBelgeNo' 'int64' -Hidden
$z += Add-Col 'KokenTedarikci' 'string' -Hidden
$z += Add-Col 'KokenTarih' 'dateTime' -Hidden 'dd.MM.yyyy'
foreach ($k in $L) { $z += Add-Col "Lvl$k" 'string' }
foreach ($p in 'KalemAdiLvl', 'UretimNoLvl', 'OlcuKontrolNoLvl', 'TipLvl') { foreach ($k in $L) { $z += Add-Col "$p$k" 'string' -Hidden } }
foreach ($p in 'TuketilenMiktarLvl', 'UretilenMiktarLvl') { foreach ($k in $L) { $z += Add-Col "$p$k" 'double' -Hidden '#,0.###' } }
$z += @"
	partition $T = m
		mode: directQuery
		source =
				let
				    // pPartiler slicer'a coklu secimle baglaninca liste gelir; '|' ile birlestirilir.
				    Partiler = if Value.Is(pPartiler, type list) then Text.Combine(List.Transform(pPartiler, Text.From), "|") else pPartiler,
				    Esc = (t as text) as text => Text.Replace(t, "'", "''"),
				    // Kalem slicer'i "KOD | AD" gosterir; fonksiyona sadece KOD gider.
				    KalemKodu = Text.Trim(if Text.Contains(pKalem, " | ") then Text.BeforeDelimiter(pKalem, " | ") else pKalem),
				    Sorgu = "SELECT * FROM rpt.fn_PartiZinciri(N'" & Esc(KalemKodu) & "', N'" & Esc(Partiler) & "')",
				    Kaynak = Sql.Database(SqlServer, SqlDatabase, [Query = Sorgu])
				in
				    Kaynak

	annotation PBI_ResultType = Table

"@
W (Join-Path $sm "tables\$T.tmdl") $z

# eski tek-tablolu model
$old = Join-Path $sm 'tables\UretimPartiYollari.tmdl'
if (Test-Path $old) { Remove-Item $old }

# ---------------- model.tmdl: tablo referanslari ----------------
$mp = Join-Path $sm 'model.tmdl'
$m = [IO.File]::ReadAllText($mp, $utf8) -replace "`r`n", "`n"
$m = ($m -split "`n" | Where-Object { $_ -notmatch '^(annotation PBI_QueryOrder|ref table )' }) -join "`n"
$m = $m.TrimEnd() + "`n`nannotation PBI_QueryOrder = [`"SqlServer`",`"SqlDatabase`",`"pKalem`",`"pPartiler`",`"$TL`",`"$T`"]`n`nref table $TL`nref table $T`n"
W $mp $m

# ---------------- rapor ----------------
$page = Join-Path $Root 'uretimtakipraporu.Report\definition\pages\5e7cc962024c6e9a60df'
$vis = Join-Path $page 'visuals'
if (Test-Path $vis) { Remove-Item -Recurse -Force $vis }
$schema = 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/visualContainer/2.0.0/schema.json'
function ColF($e, $p) { @{ Column = @{ Expression = @{ SourceRef = @{ Entity = $e } }; Property = $p } } }
function MeaF($e, $p) { @{ Measure = @{ Expression = @{ SourceRef = @{ Entity = $e } }; Property = $p } } }
function Proj($f, $e, $p) { @{ field = $f; queryRef = "$e.$p"; nativeQueryRef = $p } }
function Lit($v) { @{ expr = @{ Literal = @{ Value = $v } } } }
function Slicer($name, $col, $x, $w, $mode, [switch]$Single) {
    $data = @{ mode = (Lit "'$mode'") }
    $sel = @{ singleSelect = (Lit $(if ($Single) { 'true' } else { 'false' })) }
    [ordered]@{
        '$schema' = $schema; name = $name
        position = [ordered]@{ x = $x; y = 20; z = 0; height = 120; width = $w; tabOrder = 0 }
        visual = [ordered]@{
            visualType = 'slicer'
            query = @{ queryState = @{ Values = @{ projections = @( (Proj (ColF $TL $col) $TL $col) ) } } }
            # Her nesne karti bir DIZI olmali ({properties} listesi); aksi halde Desktop ayari yok sayar.
            objects = @{
                data      = @( @{ properties = $data } )
                selection = @( @{ properties = $sel } )
                general   = @( @{ properties = @{ selfFilterEnabled = (Lit 'true') } } )   # arama kutusu
            }
            drillFilterOtherVisuals = $true
        }
    }
}
$meas = 'KalemAdi', 'UretimNo', 'OlcuKontrolNo', 'Tip', 'TuketilenMiktar', 'UretilenMiktar', 'KokenTedarikciListesi', 'KokenBelgeTuruListesi', 'KokenBelgeNoListesi', 'KokenTarihi'
$matrix = [ordered]@{
    '$schema' = $schema; name = 'matrixZincir'
    position = [ordered]@{ x = 20; y = 160; z = 1000; height = 900; width = 1880; tabOrder = 1000 }
    visual = [ordered]@{
        visualType = 'pivotTable'
        query = @{ queryState = [ordered]@{
            Rows   = @{ projections = @($L | % { Proj (ColF $T "Lvl$_") $T "Lvl$_" }) }
            Values = @{ projections = @($meas | % { Proj (MeaF $T $_) $T $_ }) }
        } }
        drillFilterOtherVisuals = $true
    }
}
W (Join-Path $vis 'slicerKalem\visual.json')  ((Slicer 'slicerKalem' 'Kalem' 20 500 'Dropdown' -Single) | ConvertTo-Json -Depth 30)
W (Join-Path $vis 'slicerParti\visual.json')  ((Slicer 'slicerParti' 'Parti' 540 500 'Dropdown' -Single) | ConvertTo-Json -Depth 30)
W (Join-Path $vis 'matrixZincir\visual.json') ($matrix | ConvertTo-Json -Depth 30)
# "Secimleri temizle": yerlesik ClearAllSlicers eylemi (kalem degisince eski parti secimi kalmasin diye).
# Basindaki virgul: PowerShell tek elemanli diziyi donuste acmasin (nesne kartlari dizi olmali).
function Varsayilan($props) { , @( [ordered]@{ properties = $props; selector = @{ id = 'default' } } ) }
$btn = [ordered]@{
    '$schema' = $schema; name = 'btnTemizle'
    position = [ordered]@{ x = 1060; y = 50; z = 2000; height = 60; width = 240; tabOrder = 2000 }
    visual = [ordered]@{
        visualType = 'actionButton'
        objects = [ordered]@{
            icon    = Varsayilan @{ shapeType = (Lit "'blank'") }
            text    = Varsayilan ([ordered]@{ show = (Lit 'true'); text = (Lit ("'Se" + [char]0xE7 + 'imleri temizle' + "'")); fontSize = (Lit '12D'); horizontalAlignment = (Lit "'center'") })
            fill    = Varsayilan @{ show = (Lit 'true') }
            outline = Varsayilan @{ show = (Lit 'true') }
        }
        visualContainerObjects = @{ visualLink = @( @{ properties = [ordered]@{ show = (Lit 'true'); type = (Lit "'ClearAllSlicers'") } } ) }
        drillFilterOtherVisuals = $true
    }
    howCreated = 'InsertVisualButton'
}
W (Join-Path $vis 'btnTemizle\visual.json') ($btn | ConvertTo-Json -Depth 30)
$pg = [IO.File]::ReadAllText((Join-Path $page 'page.json'), $utf8) | ConvertFrom-Json
$pg.displayName = 'Parti Zinciri'
# Parti secimi Kalem listesini daraltmasin (yoksa kalem degistirilemez); Kalem -> Parti filtresi kalir.
$pg | Add-Member -Force -NotePropertyName visualInteractions -NotePropertyValue @(
    [ordered]@{ source = 'slicerParti'; target = 'slicerKalem'; type = 'NoFilter' })
W (Join-Path $page 'page.json') ($pg | ConvertTo-Json -Depth 10)
"ok: $T ($MaxLvl seviye), $TL, 4 gorsel"
