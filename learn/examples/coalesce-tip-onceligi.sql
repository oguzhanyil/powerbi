-- Ders: learn/sql/coalesce-tip-onceligi.md
-- Calistir (yalniz LocalDB):  sqlcmd -S "(localdb)\MSSQLLocalDB" -E -i learn\examples\coalesce-tip-onceligi.sql
-- Uydurma veri: bir formda "teslim eden" iki alanda tutuluyor; ad (metin) ve kod. Bir sirkette kod alani INT.
SET NOCOUNT ON;

DECLARE @Form TABLE (FormNo INT, TeslimEdenAd NVARCHAR(50), TeslimEdenKod INT);
INSERT INTO @Form VALUES (1, NULL, 7), (2, N'Ayse Kaya', 3);

PRINT '1) Sonuc tipi: COALESCE(NVARCHAR, INT) -> INT (en yuksek oncelikli tip)';
-- (Metin bos (NULL) olsa bile sonuc tipi INT; 'metin' yazsaydik bu satir da hata verirdi.)
SELECT SQL_VARIANT_PROPERTY(COALESCE(CAST(NULL AS NVARCHAR(10)), 1), 'BaseType') AS SonucTipi;   -- int

PRINT '2) Hatali: ad dolu satirda metni INT''e cevirmeye calisir';
BEGIN TRY
    SELECT FormNo, COALESCE(NULLIF(TeslimEdenAd, N''), TeslimEdenKod) AS TeslimEden FROM @Form;
END TRY
BEGIN CATCH
    SELECT ERROR_MESSAGE() AS Hata;   -- Conversion failed when converting the nvarchar value 'Ayse Kaya' to data type int.
END CATCH;

PRINT '3) Dogru: tipleri elle esitle (INT -> NVARCHAR)';
SELECT FormNo, COALESCE(NULLIF(TeslimEdenAd, N''), CAST(TeslimEdenKod AS NVARCHAR(20))) AS TeslimEden FROM @Form;

PRINT '4) ISNULL farkli davranir: sonuc tipi ILK argumanin tipi';
SELECT SQL_VARIANT_PROPERTY(ISNULL(N'metin', 1), 'BaseType') AS IsnullSonucTipi;   -- nvarchar
