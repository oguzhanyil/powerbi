-- rpt.Yon_UretimBilesen: rpt.Yon_UretimEmri emirlerinin bilesen satirlari (WOR1) (Yonetici Paneli).
-- O view'a baglanmaz (deploy dosya adi sirasiyla calisir; Bilesen once olusur).
-- Stok alanlari bilesenin kendi deposundan (OITW), SAP uretim siparisi ekranindaki gibi:
--   Stokta = OnHand, Kullanilabilir = OnHand - IsCommited + OnOrder.
-- Eksik = 1: kalan cikis ihtiyaci (Planlanan - Cikilan), BASKA siparislere rezerve edilmemis stoktan fazla.
--   Onaylanan (SAP: Serbest birakildi, Status R) emir kendi kalan ihtiyacini zaten rezerve eder; o pay IsCommited'dan geri eklenir,
--   yoksa stokta olan bilesen eksik gorunur.
CREATE OR ALTER VIEW rpt.Yon_UretimBilesen
AS
SELECT
      L.DocEntry                                                          AS DocEntry
    , L.LineNum                                                           AS SatirNo
    , O.DocNum                                                            AS UretimNo   -- ayni kalem farkli emirlerde: satirlari ayirt eder
    , CASE L.ItemType WHEN 4 THEN N'Kalem' WHEN 290 THEN N'Kaynak' WHEN -18 THEN N'Metin' ELSE CAST(L.ItemType AS NVARCHAR(10)) END AS BilesenTuru
    , L.ItemCode                                                          AS KalemKodu
    , L.ItemName                                                          AS KalemAdi
    , L.BaseQty                                                           AS TemelMiktar
    , L.PlannedQty                                                        AS PlanlananMiktar
    , L.IssuedQty                                                         AS CikilanMiktar
    , K.Kalan                                                             AS KalanMiktar
    , W.OnHand                                                            AS Stokta
    , W.IsCommited                                                        AS Rezerve
    , W.OnOrder                                                           AS Sipariste
    , W.OnHand - W.IsCommited + W.OnOrder                                 AS Kullanilabilir
    , CASE WHEN L.ItemType = 4
            AND K.Kalan > ISNULL(W.OnHand - W.IsCommited, 0) + CASE WHEN O.Status = 'R' AND K.Kalan > 0 THEN K.Kalan ELSE 0 END
           THEN 1 ELSE 0 END                                              AS Eksik
    , L.UomCode                                                           AS BirimKodu
    , U.UomName                                                           AS BirimAdi
    , L.wareHouse                                                         AS DepoKodu
    , CASE L.IssueType WHEN 'M' THEN N'Manuel' WHEN 'B' THEN N'Otomatik çekme (teyit sonrası)' ELSE L.IssueType END AS CikisYontemi
FROM WOR1 L
JOIN OWOR O ON O.DocEntry = L.DocEntry AND O.Status IN ('P', 'R')   -- rpt.Yon_UretimEmri ile ayni kosul
CROSS APPLY (SELECT L.PlannedQty - L.IssuedQty AS Kalan) K
LEFT JOIN OITW W ON W.ItemCode = L.ItemCode AND W.WhsCode = L.wareHouse
LEFT JOIN OUOM U ON U.UomEntry = L.UomEntry;
GO
