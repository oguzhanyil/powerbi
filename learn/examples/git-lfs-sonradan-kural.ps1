# =====================================================================================
#  ORNEK: Git LFS kurali sonradan eklenirse ne olur?
#  Ders : learn/concepts/git-temelleri.md (bolum 6)
#  Calistir:  powershell -ExecutionPolicy Bypass -File learn\examples\git-lfs-sonradan-kural.ps1
#  Gerekenler: git ve git-lfs (git lfs version)
#
#  Gecici klasorde iki kucuk depo kurar (bu depoya dokunmaz, sonunda siler):
#    Senaryo A: Dosya once LFS'siz commit edilir, kural SONRA eklenir.
#               -> Eski commit'te dosyanin kendisi kalir; yalniz sonraki commit LFS isaretcisi olur.
#    Senaryo B: Ayni hata push'tan ONCE fark edilir; son commit geri alinip dogru yapilir.
#               -> Gecmiste LFS'siz kopya kalmaz.
# =====================================================================================

$kok = Join-Path $env:TEMP ("lfs-ornek-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
$kural = '**/.pbi/cache.abf filter=lfs diff=lfs merge=lfs -text'

function Yeni-Depo($ad) {
  $yol = Join-Path $kok $ad
  New-Item -ItemType Directory -Force (Join-Path $yol 'Model\.pbi') | Out-Null
  Set-Location $yol
  git init -q
  git config user.email ornek@ornek
  git config user.name ornek
  git config core.autocrlf false
  git lfs install --local | Out-Null
}

# Bir commit'teki cache.abf nasil saklaniyor? Ilk satira bakmak yeter:
# LFS isaretcisi "version https://git-lfs..." ile baslar, degilse dosyanin kendisidir.
function Saklama($commit) {
  # @(...) sart: cikti tek satirsa PowerShell dizi degil metin dondurur ve [0] ilk HARFI verir.
  $ilk = @(git show "${commit}:Model/.pbi/cache.abf")[0]
  if ($ilk -like 'version https://git-lfs*') { 'LFS isaretcisi' } else { "dosyanin kendisi ('$ilk')" }
}

try {
  # ---------------------------------------------------------------- Senaryo A
  Yeni-Depo 'A'
  Set-Content Model\.pbi\cache.abf 'uydurma-veri-v1'
  git add -A; git commit -qm '1: kural yok'

  Set-Content .gitattributes $kural
  git add .gitattributes; git commit -qm '2: kural eklendi'
  $lfsKuraldanSonra = @(git lfs ls-files).Count     # dosya degismedi -> hala 0 bekleriz

  Set-Content Model\.pbi\cache.abf 'uydurma-veri-v2'  # "Desktop'ta yenile + kaydet"
  git add -A; git commit -qm '3: veri yenilendi'

  Write-Host "== Senaryo A: kural sonradan eklendi"
  Write-Host ("  commit 1 (kural yok)           : " + (Saklama 'HEAD~2'))
  Write-Host ("  commit 2 (kural, dosya ayni)   : LFS'teki dosya sayisi = $lfsKuraldanSonra")
  Write-Host ("  commit 3 (kuraldan sonra add)  : " + (Saklama 'HEAD'))

  # ---------------------------------------------------------------- Senaryo B
  Set-Location $kok
  Yeni-Depo 'B'
  Set-Content README 'baslangic'
  git add -A; git commit -qm '0: baslangic'

  Set-Content Model\.pbi\cache.abf 'uydurma-veri-v1'
  git add -A; git commit -qm '1: yanlislikla LFS-siz'
  Write-Host "`n== Senaryo B: hata push'tan once fark edildi"
  Write-Host ("  kontrol (git lfs ls-files) bos mu? " + (@(git lfs ls-files).Count -eq 0))

  git reset -q --soft HEAD~1                    # commit'i geri al, degisiklikler hazirlik alaninda kalsin
  git rm -q --cached Model/.pbi/cache.abf       # dosyayi hazirliktan cikar (diskte kalir)
  Set-Content .gitattributes $kural             # once kural
  git add -A; git commit -qm '1: dogru, LFS ile' # sonra yeniden ekle

  Write-Host ("  duzeltilmis commit             : " + (Saklama 'HEAD'))
  $kopyalar = git rev-list --all --objects | Where-Object { $_ -like '*cache.abf' } |
    ForEach-Object { @(git cat-file -p ($_ -split ' ')[0])[0] }
  Write-Host ("  gecmisteki tum cache.abf kopyalari LFS mi? " + (@($kopyalar | Where-Object { $_ -notlike 'version https://git-lfs*' }).Count -eq 0))
}
finally {
  Set-Location $env:TEMP
  Remove-Item -Recurse -Force $kok -ErrorAction SilentlyContinue
}
