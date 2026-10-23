-- =====================================================================================
--  ORNEK: Kosul sirasi — SQL CASE WHEN de "ilk eslesen kazanir"
--  Ders : learn/programming/kosul-sirasi-ilk-eslesen-kazanir.md
--  Calistir (yalniz yerel/test veritabaninda; tablo olusturmaz, veriyi VALUES ile uretir):
--     sqlcmd -S "(localdb)\MSSQLLocalDB" -i learn\examples\kosul-sirasi.sql
-- =====================================================================================
SET NOCOUNT ON;

WITH Satir AS (
    SELECT * FROM (VALUES
          ('U1', 'YAG', 'GUNES',  'KENDI', 'IHRACAT', 100)
        , ('U2', 'YAG', 'YILDIZ', 'KENDI', 'IHRACAT', 250)
        , ('U3', 'YAG', 'DENIZ',  'KENDI', 'IHRACAT', 80)
        , ('U4', 'YAG', 'DENIZ',  'FASON', 'IHRACAT', 40)
        , ('U5', 'YAG', 'GUNES',  'KENDI', 'YURTICI', 60)
        , ('U6', 'UN',  'GUNES',  'KENDI', 'YURTICI', 30)
    ) AS V (Urun, Grup, Marka, Sahip, Pazar, Tutar)
)
SELECT
      Urun
    , Marka
    , CASE                                                         -- YANLIS SIRA: genel kural once
          WHEN Grup = 'YAG' AND Sahip = 'KENDI' AND Pazar = 'IHRACAT' THEN 'Ihracat - kendi markalar (genel)'
          WHEN Grup = 'YAG' AND Marka = 'YILDIZ' AND Pazar = 'IHRACAT' THEN 'Ihracat - YILDIZ'
          WHEN Grup = 'YAG' AND Sahip = 'FASON' AND Pazar = 'IHRACAT' THEN 'Ihracat - fason'
          WHEN Grup = 'YAG' AND Pazar = 'YURTICI'                      THEN 'Yurt ici yag'
          ELSE 'TANIMSIZ'
      END AS YanlisSira
    , CASE                                                         -- DOGRU SIRA: ozelden genele
          WHEN Grup = 'YAG' AND Marka = 'YILDIZ' AND Pazar = 'IHRACAT' THEN 'Ihracat - YILDIZ'
          WHEN Grup = 'YAG' AND Sahip = 'KENDI' AND Pazar = 'IHRACAT' THEN 'Ihracat - kendi markalar (genel)'
          WHEN Grup = 'YAG' AND Sahip = 'FASON' AND Pazar = 'IHRACAT' THEN 'Ihracat - fason'
          WHEN Grup = 'YAG' AND Pazar = 'YURTICI'                      THEN 'Yurt ici yag'
          ELSE 'TANIMSIZ'
      END AS DogruSira
FROM Satir
ORDER BY Urun;
