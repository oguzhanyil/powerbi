-- rpt.Yon_AcikSatis: acik satis siparisi satirlari, sevk edilmeyen bakiye (ORDR/RDR1) (Yonetici Paneli).
-- Acik belge (DocStatus='O', iptal degil) + acik satir (LineStatus='O'). AcikMiktar = OpenCreQty (sevk edilmeyen miktar).
-- AcikTutar: satir toplaminin (yerel PB, indirimli, KDV haric) acik miktar payi. SAP OpenSum kismi
--   teslimde dusmedigi icin kullanilmaz (ornek: 250 siparis, 177 acik -> OpenSum tam satir tutari kaliyordu).
-- GecikmeGun: satir teslim tarihi (yoksa belge teslim tarihi) ile bugun arasi gun; > 0 gecikmis.
CREATE OR ALTER VIEW rpt.Yon_AcikSatis
AS
SELECT
      H.DocEntry                                                          AS DocEntry
    , H.DocNum                                                            AS BelgeNo
    , H.CardCode                                                          AS MuhatapKodu
    , H.CardName                                                          AS MuhatapAdi
    , CAST(H.TaxDate AS DATE)                                             AS BelgeTarihi
    , CAST(H.DocDueDate AS DATE)                                          AS BelgeTeslimTarihi
    , H.DocTotal                                                          AS BelgeToplami
    , H.DocCur                                                            AS ParaBirimi
    , L.LineNum                                                           AS SatirNo
    , L.ItemCode                                                          AS KalemKodu
    , L.Dscription                                                        AS KalemAdi
    , L.Quantity                                                          AS Miktar
    , L.OpenCreQty                                                        AS AcikMiktar
    , L.Quantity - L.OpenCreQty                                           AS KarsilananMiktar
    , L.unitMsr                                                           AS Birim
    , L.DiscPrcnt                                                         AS IndirimYuzde
    , L.Price                                                             AS BirimFiyat
    , L.Currency                                                          AS SatirParaBirimi
    , L.LineTotal                                                         AS SatirToplami
    , CASE WHEN L.Quantity = 0 THEN 0 ELSE L.LineTotal * L.OpenCreQty / L.Quantity END AS AcikTutar
    , L.WhsCode                                                           AS DepoKodu
    , CAST(COALESCE(L.ShipDate, H.DocDueDate) AS DATE)                    AS TeslimTarihi
    , G.GecikmeGun                                                        AS GecikmeGun
    , CASE WHEN G.GecikmeGun <= 0 THEN N'Zamanında'
           WHEN G.GecikmeGun <= 7 THEN N'1-7 gün'
           WHEN G.GecikmeGun <= 30 THEN N'8-30 gün'
           ELSE N'30+ gün' END                                            AS GecikmeAraligi
    , CASE WHEN G.GecikmeGun <= 0 THEN 1 WHEN G.GecikmeGun <= 7 THEN 2 WHEN G.GecikmeGun <= 30 THEN 3 ELSE 4 END AS GecikmeSira   -- GecikmeAraligi siralamasi
FROM ORDR H
JOIN RDR1 L ON L.DocEntry = H.DocEntry
CROSS APPLY (SELECT DATEDIFF(DAY, COALESCE(L.ShipDate, H.DocDueDate), CAST(GETDATE() AS DATE)) AS GecikmeGun) G
WHERE H.DocStatus = 'O' AND ISNULL(H.CANCELED, 'N') = 'N' AND L.LineStatus = 'O';
GO
