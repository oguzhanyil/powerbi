-- rpt.Yon_UretimBilesen: rpt.Yon_UretimEmri emirlerinin bilesen satirlari (WOR1) (Yonetici Paneli).
-- O view'a baglanmaz (deploy dosya adi sirasiyla calisir; Bilesen once olusur).
-- Kullanilabilir: bilesen deposundaki OnHand - IsCommited.
-- Eksik = 1: kalan cikis ihtiyaci (Planlanan - Cikilan) kullanilabilir stoktan fazla.
CREATE OR ALTER VIEW rpt.Yon_UretimBilesen
AS
SELECT
      L.DocEntry                                                          AS DocEntry
    , L.LineNum                                                           AS SatirNo
    , CASE L.ItemType WHEN 4 THEN N'Kalem' WHEN 290 THEN N'Kaynak' WHEN -18 THEN N'Metin' ELSE CAST(L.ItemType AS NVARCHAR(10)) END AS BilesenTuru
    , L.ItemCode                                                          AS KalemKodu
    , L.ItemName                                                          AS KalemAdi
    , L.BaseQty                                                           AS TemelMiktar
    , L.PlannedQty                                                        AS PlanlananMiktar
    , L.IssuedQty                                                         AS CikilanMiktar
    , L.PlannedQty - L.IssuedQty                                          AS KalanMiktar
    , W.OnHand - W.IsCommited                                             AS Kullanilabilir
    , CASE WHEN L.ItemType = 4 AND L.PlannedQty - L.IssuedQty > ISNULL(W.OnHand - W.IsCommited, 0) THEN 1 ELSE 0 END AS Eksik
    , L.UomCode                                                           AS BirimKodu
    , U.UomName                                                           AS BirimAdi
    , L.wareHouse                                                         AS DepoKodu
    , CASE L.IssueType WHEN 'M' THEN N'Manuel' WHEN 'B' THEN N'Geri bildirim' ELSE L.IssueType END AS CikisYontemi
FROM WOR1 L
JOIN OWOR O ON O.DocEntry = L.DocEntry AND O.Warehouse = '04' AND O.Status IN ('P', 'R')   -- rpt.Yon_UretimEmri ile ayni kosul
LEFT JOIN OITW W ON W.ItemCode = L.ItemCode AND W.WhsCode = L.wareHouse
LEFT JOIN OUOM U ON U.UomEntry = L.UomEntry;
GO
