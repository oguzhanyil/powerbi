-- rpt.HS_URETIM_PARTI_KENARLARI
-- Uretim zinciri kenarlari: Parent parti (tuketilen) -> OWOR -> Child parti (uretilen).
-- Kaynak: eski addon UretimTakipSql.cs -> GetUretimPartiKenarlariSQL (docs/deneme-pbip-sifirdan-kurulum.md §4).
-- Kolonlar: ParentItemCode, ParentItemName, ParentDistNumber, ParentTakipTipi('B'/'S'), OwrDocEntry,
--           OwrDocNum, OwrPostDate, OwrType, TuketilenMiktar, ChildItemCode, ChildItemName,
--           ChildDistNumber, ChildTakipTipi, UretilenMiktar.
CREATE OR ALTER VIEW rpt.HS_URETIM_PARTI_KENARLARI
AS
WITH BranchRows AS (
    -- A) CostMethod='B' -> OBVL, erken filtre: OBVL'nin kendi DocType'ı
    SELECT T0.ItemCode, ISNULL(T0.DistNumber,'') AS DistNumber, T0.DocLineNum,
           T2.DocEntry, T2.TransType, T0.Quantity AS Quantity, 0 AS QtySigned, T0.InvValue AS TransValue
    FROM OBVL T0
    JOIN OILM T2 ON T0.ILMEntry = T2.MessageID
    WHERE T0.DocType IN (59,60)
        AND NOT (T0.DistNumber IS NULL AND T0.InvValue = 0 AND T0.Quantity = 0)

    UNION ALL

    -- B) ManBtchNum/ManSerNum='Y' AND CostMethod<>'B' -> ILM1 dogrudan, erken filtre:
    -- OILM (TransType sadece burada var) once filtrelenip surucu tablo yapiliyor.
    SELECT T4.ItemCode, ISNULL(OBTN.DistNumber, OSRN.DistNumber) AS DistNumber, T0.DocLineNum,
           T4.DocEntry, T4.TransType,
           (ISNULL(T1.LayerInQty,0) - ISNULL(T1.LayerOutQ,0)) AS Quantity, 1 AS QtySigned, T1.TransValue AS TransValue
    FROM (SELECT * FROM OILM WHERE TransType IN (59,60)) T4
    JOIN OIVL T0 ON T0.MessageID = T4.MessageID
    JOIN IVL1 T1 ON T0.TransSeq = T1.TransSeq
    JOIN ILM1 T5 ON T5.MessageID = T4.MessageID
    LEFT JOIN OBTN ON T5.MdAbsEntry = OBTN.AbsEntry AND T5.SysNumber = OBTN.SysNumber
    LEFT JOIN OSRN ON T5.MdAbsEntry = OSRN.AbsEntry AND T5.SysNumber = OSRN.SysNumber
    WHERE T0.CostMethod <> 'B'
        AND NOT (T1.TransValue = 0 AND (ISNULL(T1.LayerInQty,0) - ISNULL(T1.LayerOutQ,0)) = 0)
),
Gercek AS (
    -- Isaret duzeltmesi [[OINMBatchSql]]'in final SELECT'inden BIREBIR tasindi.
    SELECT BR.ItemCode, BR.DistNumber, BR.DocLineNum, BR.DocEntry, BR.TransType,
           CASE WHEN QtySigned = 1 THEN Quantity ELSE Quantity * (CASE WHEN TransValue <> 0 THEN (CASE WHEN TransValue < 0 THEN -1 ELSE 1 END) WHEN TransType IN (13,15,19,21,60) THEN -1 ELSE 1 END) END AS QuantitySigned
    FROM BranchRows BR
    WHERE BR.DistNumber <> ''
),
Tuketim AS (
    -- Ebeveyn/tuketilen taraf -- IGE1, DocEntry+LineNum (sadece DocEntry DEGIL).
    SELECT G.ItemCode, G.DistNumber, G.QuantitySigned, IGE1.BaseEntry AS OwrDocEntry
    FROM Gercek G
    JOIN IGE1 ON IGE1.DocEntry = G.DocEntry AND IGE1.LineNum = G.DocLineNum AND IGE1.BaseType = 202
    WHERE G.TransType = 60
),
Uretim AS (
    -- Cocuk/uretilen taraf -- IGN1, DocEntry+LineNum (sadece DocEntry DEGIL).
    SELECT G.ItemCode, G.DistNumber, G.QuantitySigned, IGN1.BaseEntry AS OwrDocEntry
    FROM Gercek G
    JOIN IGN1 ON IGN1.DocEntry = G.DocEntry AND IGN1.LineNum = G.DocLineNum AND IGN1.BaseType = 202
    WHERE G.TransType = 59
)
SELECT
      P.ItemCode                                        AS ParentItemCode
    , OITM_P.ItemName                                    AS ParentItemName
    , P.DistNumber                                       AS ParentDistNumber
    , CASE WHEN OITM_P.ManBtchNum = 'Y' THEN 'B' ELSE 'S' END AS ParentTakipTipi
    , W.DocEntry                                         AS OwrDocEntry
    , W.DocNum                                           AS OwrDocNum
    , W.PostDate                                         AS OwrPostDate
    , W.Type                                             AS OwrType
    , SUM(ABS(P.QuantitySigned))                         AS TuketilenMiktar
    , C.ItemCode                                         AS ChildItemCode
    , OITM_C.ItemName                                    AS ChildItemName
    , C.DistNumber                                       AS ChildDistNumber
    , CASE WHEN OITM_C.ManBtchNum = 'Y' THEN 'B' ELSE 'S' END AS ChildTakipTipi
    , SUM(ABS(C.QuantitySigned))                         AS UretilenMiktar
FROM Tuketim P
JOIN Uretim C ON P.OwrDocEntry = C.OwrDocEntry
JOIN OWOR W ON W.DocEntry = P.OwrDocEntry
LEFT JOIN OITM OITM_P ON OITM_P.ItemCode = P.ItemCode
LEFT JOIN OITM OITM_C ON OITM_C.ItemCode = C.ItemCode
GROUP BY P.ItemCode, OITM_P.ItemName, P.DistNumber, OITM_P.ManBtchNum,
         W.DocEntry, W.DocNum, W.PostDate, W.Type,
         C.ItemCode, OITM_C.ItemName, C.DistNumber, OITM_C.ManBtchNum
GO
