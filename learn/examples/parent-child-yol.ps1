# =====================================================================================
#  ORNEK: Parent-child (father/child) hiyerarsiden mizan
#  Ders : learn/power-bi/parent-child-hiyerarsi.md
#  Calistir:  powershell -File learn/examples/parent-child-yol.ps1
#
#  DAX'taki PATH / PATHITEM / LOOKUPVALUE desenini adim adim PowerShell ile taklit eder:
#    1) Her hesap yalniz UST hesabini bilir (UstKod).
#    2) Her hesap icin kokten kendisine kadar "yol" uretilir:  1|10|100|100001
#    3) Yolun 1., 2., 3. ... elemani = LV 1, LV 2, LV 3 ... sutunlari (duzlestirme).
#    4) Hareketler LV sutunlarina gore toplanir -> her seviyede ara toplam = mizan.
#  Sonunda iki firmanin ayni hesap koduyla neden karisacagini ve '|' ayiracinin tuzagini gosterir.
# =====================================================================================

# ---------------------------------------------------------------- 1) Uydurma hesap plani
# Firma + Kod tekil anahtardir. UstKod bos ise kok hesaptir.
$hesaplar = @(
  [pscustomobject]@{ Firma='A'; Kod='1';      Ad='Varliklar';        UstKod=$null }
  [pscustomobject]@{ Firma='A'; Kod='10';     Ad='Hazir Degerler';   UstKod='1' }
  [pscustomobject]@{ Firma='A'; Kod='100';    Ad='Kasa';             UstKod='10' }
  [pscustomobject]@{ Firma='A'; Kod='100001'; Ad='Kasa TL';          UstKod='100' }
  [pscustomobject]@{ Firma='A'; Kod='102';    Ad='Bankalar';         UstKod='10' }
  [pscustomobject]@{ Firma='A'; Kod='102001'; Ad='Banka X TL';       UstKod='102' }
  [pscustomobject]@{ Firma='A'; Kod='6';      Ad='Gelirler';         UstKod=$null }
  [pscustomobject]@{ Firma='A'; Kod='60';     Ad='Satislar';         UstKod='6' }
  [pscustomobject]@{ Firma='A'; Kod='600001'; Ad='Yurtici Satis';    UstKod='60' }   # 3 seviye: kisa dal
  [pscustomobject]@{ Firma='B'; Kod='1';      Ad='Varliklar';        UstKod=$null }  # B firmasinda da '1' var
  [pscustomobject]@{ Firma='B'; Kod='100001'; Ad='Kasa TL (B)';      UstKod='1' }
  [pscustomobject]@{ Firma='B'; Kod='6';      Ad='Gelirler';         UstKod=$null }
  [pscustomobject]@{ Firma='B'; Kod='600001'; Ad='Satis (B)';        UstKod='6' }
)

# ---------------------------------------------------------------- 2) Uydurma yevmiye satirlari
$hareketler = @(
  [pscustomobject]@{ Firma='A'; Hesap='100001'; Borc=500; Alacak=0 }
  [pscustomobject]@{ Firma='A'; Hesap='102001'; Borc=300; Alacak=0 }
  [pscustomobject]@{ Firma='A'; Hesap='600001'; Borc=0;   Alacak=800 }
  [pscustomobject]@{ Firma='B'; Hesap='100001'; Borc=70;  Alacak=0 }
  [pscustomobject]@{ Firma='B'; Hesap='600001'; Borc=0;   Alacak=70 }
)

# ---------------------------------------------------------------- 3) Anahtar: firma + kod
# Ayni kod iki firmada var. Anahtar yalniz Kod olsaydi B'nin '100001'i A'nin hesabina baglanirdi.
# Ayirac ':' -> PATH '|' kullandigi icin anahtarin icinde '|' OLMAMALI.
function Anahtar($firma, $kod) { if ($null -eq $kod) { return $null } return "${firma}:$kod" }

$sozluk = @{}                                   # anahtar -> hesap (LOOKUPVALUE'nun karsiligi)
foreach ($h in $hesaplar) { $sozluk[(Anahtar $h.Firma $h.Kod)] = $h }

# ---------------------------------------------------------------- 4) PATH: kokten hesaba yol
# Hesaptan baslayip ust hesaba cikilir; dongu koke gelince (UstKod bos) durur.
# Sonra liste ters cevrilir ki yol KOKTEN baslasin. DAX PATH() bunu tek fonksiyonla yapar.
function Yol($anahtar) {
  $zincir = @()
  $adim = 0
  while ($anahtar) {
    if ($adim++ -gt 50) { throw "Dongu: $anahtar kendi atasi olmus (hatali UstKod)" }
    $zincir += $anahtar
    $h = $sozluk[$anahtar]
    if (-not $h) { throw "Ust hesap bulunamadi: $anahtar" }
    $anahtar = Anahtar $h.Firma $h.UstKod
  }
  [array]::Reverse($zincir)
  return ($zincir -join '|')
}

# ---------------------------------------------------------------- 5) Duzlestirme: LV 1..LV 4
# PATHITEM(yol, n) = yolun n. elemani; LOOKUPVALUE ile o anahtarin ADI bulunur.
$SEVIYE = 4
$duz = foreach ($h in $hesaplar) {
  $yol = Yol (Anahtar $h.Firma $h.Kod)
  $parca = $yol -split '\|'
  $satir = [ordered]@{ Anahtar = (Anahtar $h.Firma $h.Kod); Yol = $yol; Derinlik = $parca.Count }
  for ($i = 1; $i -le $SEVIYE; $i++) {
    $satir["LV $i"] = if ($i -le $parca.Count) { $sozluk[$parca[$i-1]].Ad } else { $null }
  }
  [pscustomobject]$satir
}

"=== Duzlestirilmis hesap tablosu ==="
$duz | Format-Table Anahtar, Yol, Derinlik, 'LV 1', 'LV 2', 'LV 3', 'LV 4' -AutoSize | Out-String -Width 200

# ---------------------------------------------------------------- 6) Mizan: her seviyede ara toplam
# Hareket -> hesabin duz satiri (iliski). Sonra LV 1, LV 1+LV 2 ... ile gruplanir.
$birlesik = foreach ($r in $hareketler) {
  $d = $duz | Where-Object Anahtar -eq (Anahtar $r.Firma $r.Hesap)
  [pscustomobject]@{ LV1 = $d.'LV 1'; LV2 = $d.'LV 2'; Borc = $r.Borc; Alacak = $r.Alacak }
}

"=== Mizan: LV 1 ==="
$birlesik | Group-Object LV1 | ForEach-Object {
  $b = ($_.Group | Measure-Object Borc -Sum).Sum; $a = ($_.Group | Measure-Object Alacak -Sum).Sum
  [pscustomobject]@{ 'LV 1' = $_.Name; Borc = $b; Alacak = $a; Bakiye = $b - $a }
} | Format-Table -AutoSize | Out-String

"=== Mizan: LV 1 > LV 2 ==="
$birlesik | Group-Object LV1, LV2 | ForEach-Object {
  $b = ($_.Group | Measure-Object Borc -Sum).Sum; $a = ($_.Group | Measure-Object Alacak -Sum).Sum
  [pscustomobject]@{ Seviye = $_.Name; Borc = $b; Alacak = $a; Bakiye = $b - $a }
} | Format-Table -AutoSize | Out-String

$tb = ($hareketler | Measure-Object Borc -Sum).Sum; $ta = ($hareketler | Measure-Object Alacak -Sum).Sum
"Kontrol: toplam Borc = $tb, toplam Alacak = $ta, esit mi? $($tb -eq $ta)"

# ---------------------------------------------------------------- 7) Tuzak: anahtarda '|'
# Ayirac '|' secilseydi anahtar 'A|1' olurdu; yol 'A|1|A|10' -> 4 parca, derinlik 2 degil 4 gorunur.
$yanlis = @('A|1', 'A|10') -join '|'
"Tuzak: yol '$yanlis' -> parca sayisi $(($yanlis -split '\|').Count) (dogrusu 2)"
