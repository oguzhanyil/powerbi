-- rpt.Yon_UretimEmri: 04 Yari Mamul deposunun acik uretim emirleri (OWOR Status P/R) (Yonetici Paneli).
-- GecikmeGun: bitis tarihi ile bugun arasi gun; > 0 gecikmis.
CREATE OR ALTER VIEW rpt.Yon_UretimEmri
AS
SELECT
      O.DocEntry                                                          AS DocEntry
    , O.DocNum                                                            AS UretimNo
    , CASE O.Status WHEN 'P' THEN N'Planlandı' WHEN 'R' THEN N'Serbest bırakıldı' ELSE O.Status END AS Durum
    , CASE O.Type WHEN 'S' THEN N'Standart' WHEN 'P' THEN N'Özel' WHEN 'D' THEN N'Demontaj' ELSE O.Type END AS Tur
    , O.ItemCode                                                          AS KalemKodu
    , O.ProdName                                                          AS KalemAdi
    , O.PlannedQty                                                        AS PlanlananMiktar
    , O.CmpltQty                                                          AS TamamlananMiktar
    , O.PlannedQty - O.CmpltQty                                           AS KalanMiktar
    , O.Uom                                                               AS Birim
    , CAST(O.PostDate AS DATE)                                            AS SiparisTarihi
    , CAST(O.DueDate AS DATE)                                             AS BitisTarihi
    , DATEDIFF(DAY, O.DueDate, CAST(GETDATE() AS DATE))                   AS GecikmeGun
    , CASE O.LinkToObj WHEN '202' THEN N'Üretim Siparişi' WHEN '17' THEN N'Satış Siparişi' ELSE O.LinkToObj END AS BagliBelgeTuru
    , O.OriginNum                                                         AS BagliBelgeNo
    , O.CardCode                                                          AS MuhatapKodu
    , O.Warehouse                                                         AS DepoKodu
FROM OWOR O
WHERE O.Warehouse = '04' AND O.Status IN ('P', 'R');
GO
