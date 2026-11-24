# =====================================================================================
#  ORNEK: JSON'u araçtan geçirirken dizi içinde dizinin düzleşmesi
#  Ders : learn/programming/node-json-oku-degistir-yaz.md (bölüm 7)
#  Çalıştır:  powershell -File learn/examples/json-dizi-duzlesmesi.ps1
#
#  Rapor dosyalarında "dizi içinde dizi" yapısı vardır (her seçili değer kendi dizisinde).
#  PowerShell dizileri boru hattında ACAR: tek elemanli bir diziyi yeniden atadiginda
#  ic dizi kaybolur, yapi bozulur ve dosyayi okuyan program hata verir.
#  Asagida once hata, sonra iki dogru yontem gosterilir.
# =====================================================================================

# ---------------------------------------------------------------- 1) Kaynak yapi
# "Values": [ ["a"], ["b"] ]  -> iki secili deger, her biri kendi dizisinde
$kaynak = '{ "Values": [ [ { "V": "a" } ], [ { "V": "b" } ] ] }'
$j = $kaynak | ConvertFrom-Json

function Yapi($etiket, $deger) {
    $icDizi = $deger[0] -is [System.Collections.IEnumerable] -and $deger[0] -isnot [string]
    "{0,-28} eleman={1}  ilk eleman dizi mi={2}" -f $etiket, @($deger).Count, $icDizi
}
Yapi "kaynak" $j.Values

# ---------------------------------------------------------------- 2) YANLIS: dogrudan atama
# Amac: sirayi ters cevirmek. ForEach-Object her ic diziyi boru hattina ACAR.
$yanlis = $kaynak | ConvertFrom-Json
$yanlis.Values = @(1, 0 | ForEach-Object { $yanlis.Values[$_] })
Yapi "YANLIS (dizi acildi)" $yanlis.Values
"  cikti: " + ($yanlis | ConvertTo-Json -Depth 10 -Compress)

# ---------------------------------------------------------------- 3) DOGRU-1: virgul operatoru
# Bastaki ',' ifadeyi "tek elemanli dizi" yapar; boru hatti ic diziyi acamaz.
$dogru1 = $kaynak | ConvertFrom-Json
$dogru1.Values = @(1, 0 | ForEach-Object { , $dogru1.Values[$_] })
Yapi "DOGRU-1 (virgul)" $dogru1.Values
"  cikti: " + ($dogru1 | ConvertTo-Json -Depth 10 -Compress)

# ---------------------------------------------------------------- 4) DOGRU-2: hic acmadan indeksle
# Boru hatti kullanmazsan acilma da olmaz.
$dogru2 = $kaynak | ConvertFrom-Json
$yeni = New-Object System.Collections.ArrayList
foreach ($i in 1, 0) { [void]$yeni.Add($dogru2.Values[$i]) }
$dogru2.Values = $yeni.ToArray()
Yapi "DOGRU-2 (foreach)" $dogru2.Values

# ---------------------------------------------------------------- 5) YAZMADAN ONCE KONTROL
# Asil ders: ciktiyi diske yazmadan once YAPISINI kaynakla karsilastir.
# DIKKAT: eleman SAYISI yetmez - iki durumda da 2 eleman var. Elemanin DIZI olup
# olmadigina bakilmali; yoksa kontrol bozuk ciktiyi "gecti" diye isaretler.
function YapiOzeti($d) {
    $tipler = @($d) | ForEach-Object { if ($_ -is [Array]) { 'dizi' } else { 'nesne' } }
    return (@($d).Count.ToString() + '|' + ($tipler -join ','))
}
$beklenen = YapiOzeti $j.Values
foreach ($ad in 'yanlis', 'dogru1', 'dogru2') {
    $v = (Get-Variable $ad).Value.Values
    $bulunan = YapiOzeti $v
    $durum = if ($bulunan -eq $beklenen) { 'GECTI' } else { 'KALDI - diske YAZMA' }
    "kontrol {0,-8} beklenen={1}  bulunan={2}  -> {3}" -f $ad, $beklenen, $bulunan, $durum
}
