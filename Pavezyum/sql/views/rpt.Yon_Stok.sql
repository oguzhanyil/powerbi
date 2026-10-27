-- rpt.Yon_Stok: kalem x depo stok durumu (OITW) (Yonetici Paneli).
-- Stokta, rezerve ya da sipariste miktari olan her kalem x depo satiri (yalniz sipariste olan da gelir).
-- Kullanilabilir SAP ile ayni: OnHand - IsCommited + OnOrder.
-- KalemGrubu (OITB: Hammadde, Yari Mamuller, Mamuller ...) ile HM stogu ayri rapor olmadan suzulur;
-- 04 Yari Mamul deposu da ayni view'dan suzulur.
CREATE OR ALTER VIEW rpt.Yon_Stok
AS
SELECT
      W.ItemCode                                                          AS KalemKodu
    , I.ItemName                                                          AS KalemAdi
    , W.ItemCode + N' | ' + ISNULL(I.ItemName, N'')                       AS Kalem
    , B.ItmsGrpNam                                                        AS KalemGrubu
    , W.WhsCode                                                           AS DepoKodu
    , W.WhsCode + N' ' + ISNULL(D.WhsName, N'')                           AS Depo
    , W.OnHand                                                            AS Miktar
    , W.IsCommited                                                        AS Rezerve
    , W.OnOrder                                                           AS Sipariste
    , W.OnHand - W.IsCommited + W.OnOrder                                 AS Kullanilabilir
    , I.InvntryUom                                                        AS Birim
FROM OITW W
JOIN OITM I ON I.ItemCode = W.ItemCode
LEFT JOIN OITB B ON B.ItmsGrpCod = I.ItmsGrpCod
LEFT JOIN OWHS D ON D.WhsCode = W.WhsCode
WHERE W.OnHand <> 0 OR W.IsCommited <> 0 OR W.OnOrder <> 0;
GO
