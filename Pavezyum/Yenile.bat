@echo off
chcp 65001 >nul
setlocal
title Rapor verisini yenile
rem ============================================================================================
rem  Yenile.bat - Uretim Tarihce raporunun zincir tablolarini (rpt.UretimKenar / rpt.UretimParti)
rem  SAP'deki son belgelere gore yeniden hesaplar. Cift tiklayin, ortami secin, SQL sifresini girin.
rem  Sonra Power BI Desktop'ta Giris -> Yenile.
rem  Sifre dosyada TUTULMAZ; SQLCMDPASSWORD ortam degiskeni tanimliysa o kullanilir, yoksa sorulur.
rem ============================================================================================

set "SUNUCU=SAP-SERVER"
set "KULLANICI=sa"

set "SQLCMD="
for /f "delims=" %%i in ('where sqlcmd 2^>nul') do if not defined SQLCMD set "SQLCMD=%%i"
if not defined SQLCMD for /d %%d in ("C:\Program Files\Microsoft SQL Server\Client SDK\ODBC\*") do if exist "%%d\Tools\Binn\SQLCMD.EXE" set "SQLCMD=%%d\Tools\Binn\SQLCMD.EXE"
if not defined SQLCMD (
    echo sqlcmd bulunamadi. SQL Server komut satiri araclari kurulu olmali.
    goto :son
)

echo.
echo  ==========================================
echo    Rapor verisini yenile
echo  ==========================================
echo    1  TEST   (ZZ_KK_TEST2)
echo    2  CANLI  (PAV-CANLI)
echo.
set "SECIM="
set /p "SECIM=  Seçiminiz [1/2]: "
if "%SECIM%"=="1" set "DB=ZZ_KK_TEST2"
if "%SECIM%"=="2" set "DB=PAV-CANLI"
if not defined DB (
    echo  Geçersiz seçim.
    goto :son
)
if "%DB%"=="PAV-CANLI" (
    set "ONAY="
    set /p "ONAY=  CANLI veritabanı yenilenecek. Emin misiniz? [E/H]: "
)
if "%DB%"=="PAV-CANLI" if /i not "%ONAY%"=="E" (
    echo  İptal edildi.
    goto :son
)

echo.
echo  %SUNUCU% / %DB% yenileniyor... (birkaç saniye)
echo.
rem Tek sorgu: once tazeleme, sonra ozet. -b: hata olursa cikis kodu 1.
"%SQLCMD%" -S %SUNUCU% -U %KULLANICI% -d %DB% -C -b -W -f 65001 -s " " -Q "SET NOCOUNT ON; EXEC rpt.UretimKenar_Yenile; SELECT COUNT(*) AS Baglanti, (SELECT COUNT(*) FROM rpt.UretimParti) AS Parti, CONVERT(VARCHAR(10), (SELECT MAX(OlusturmaTarihi) FROM rpt.UretimParti), 104) AS EnYeniParti, CONVERT(VARCHAR(16), GETDATE(), 120) AS YenilemeZamani FROM rpt.UretimKenar;"
if errorlevel 1 (
    echo.
    echo  HATA: yenileme tamamlanamadi. Mesajı rapor sorumlusuna iletin.
    goto :son
)

echo.
echo  TAMAM. Şimdi Power BI Desktop'ta: Giriş -^> Yenile
echo  (Yönetici Paneli için bu adım gerekmez; Desktop'ta Yenile yeterli.)

:son
echo.
pause
endlocal
