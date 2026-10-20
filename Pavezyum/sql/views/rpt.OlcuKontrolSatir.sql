-- rpt.OlcuKontrolSatir: Olcu Kontrol Formu olcum satirlari ([@HS_MSRMNTCONTFORM1]).
-- Sira: form icinde 1..N (ekrandaki # sirasi; VisOrder tekrar edebildigi icin LineId ile tamamlanir).
CREATE OR ALTER VIEW rpt.OlcuKontrolSatir
AS
SELECT
      S.DocEntry                                                          AS FormNo
    , ROW_NUMBER() OVER (PARTITION BY S.DocEntry ORDER BY S.VisOrder, S.LineId) AS Sira
    , S.U_ContZone                                                        AS KontrolAlani
    , S.U_MchineKit                                                       AS MakineTakimi
    , CAST(S.U_NomValue  AS FLOAT)                                        AS NominalDeger
    , CAST(S.U_Toleransp AS FLOAT)                                        AS ToleransArti
    , CAST(S.U_Toleransn AS FLOAT)                                        AS ToleransEksi
    , S.U_unit                                                            AS Birim
    , CAST(S.U_Measure1 AS FLOAT)                                         AS Olcu1
    , COALESCE(K1.Metin, S.U_KR1)                                         AS KR1
    , CAST(S.U_Measure2 AS FLOAT)                                         AS Olcu2
    , COALESCE(K2.Metin, S.U_KR2)                                         AS KR2
    , CAST(S.U_Measure3 AS FLOAT)                                         AS Olcu3
    , COALESCE(K3.Metin, S.U_KR3)                                         AS KR3
    , S.U_KNS                                                             AS KNS
FROM [@HS_MSRMNTCONTFORM1] S
JOIN [@HS_MSRMNTCONTFORM] F ON F.DocEntry = S.DocEntry AND ISNULL(F.Canceled, 'N') <> 'Y'
LEFT JOIN rpt.KodMetin K1 ON K1.Alan = N'U_KR' AND K1.Kod = S.U_KR1 COLLATE DATABASE_DEFAULT
LEFT JOIN rpt.KodMetin K2 ON K2.Alan = N'U_KR' AND K2.Kod = S.U_KR2 COLLATE DATABASE_DEFAULT
LEFT JOIN rpt.KodMetin K3 ON K3.Alan = N'U_KR' AND K3.Kod = S.U_KR3 COLLATE DATABASE_DEFAULT;
GO
