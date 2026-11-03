-- rpt.OlcuKontrolFormu: Olcu Kontrol Formu basligi ([@HS_MSRMNTCONTFORM]), raporun ipucu (tooltip) kartinda.
-- Kodlu alanlar rpt.KodMetin ile metne cevrilir; karsiligi yoksa kod gosterilir.
CREATE OR ALTER VIEW rpt.OlcuKontrolFormu
AS
SELECT
      F.DocEntry                                              AS FormNo
    , F.U_ItemCode                                            AS Kalem
    , F.U_ItemName                                            AS KalemAdi
    , COALESCE(NULLIF(F.U_Batch, N''), F.U_DistNum)           AS Parti
    , F.U_Doctype                                             AS BelgeTuru
    , F.U_DocEntry                                            AS BelgeNo
    , CAST(F.U_DocDate AS DATE)                               AS DuzenlemeTarihi
    , COALESCE(KS.Metin, F.U_Status)                          AS Durum
    , COALESCE(KG.Metin, F.U_Entrance)                        AS GirisTuru
    , COALESCE(KA.Metin, F.U_Accept)                          AS Karar
    , COALESCE(KN.Metin, F.U_AcpReason)                       AS KararNedeni
    , O.Onay                                                  AS Onay
    , F.U_KntSeviye                                           AS KontrolSeviye
    , F.U_KNS                                                 AS KNS
    , F.U_Numune                                              AS NumuneSayisi
    , CAST(F.U_AcceptQt  AS FLOAT)                            AS KabulSayisi
    , CAST(F.U_Refuse    AS FLOAT)                            AS RedSayisi
    , CAST(F.U_AcpValue  AS FLOAT)                            AS KabulMiktari
    , CAST(F.U_Repaired  AS FLOAT)                            AS TamirMiktari
    , CAST(F.U_Rejection AS FLOAT)                            AS HataMiktari
    , LTRIM(RTRIM(ISNULL(E.firstName, N'') + N' ' + ISNULL(E.lastName, N''))) AS Olusturan
    , F.U_UretmSefi                                           AS UretimSefi
    -- U_TslmEdn bazi sirketlerde int (ZZ_KK_TEST2): COALESCE sonucu en yuksek oncelikli tip (int) olur ve
    -- addaki metni sayiya cevirmeye calisir. Acik NVARCHAR donusumu iki veritabaninda da ayni sonucu verir.
    , COALESCE(NULLIF(F.U_TslmEdnAd, N''), CAST(F.U_TslmEdn AS NVARCHAR(100))) AS TeslimEden
    , F.U_SupplyName                                          AS Tedarikci
    , CAST(F.U_Comment AS NVARCHAR(1000))                     AS Aciklama
FROM (SELECT CAST(NULL AS NVARCHAR(10)) AS U_Onay) Yok          -- U_Onay alani olmayan sirketler icin yedek
CROSS JOIN [@HS_MSRMNTCONTFORM] F
-- U_Onay addon surumune gore yok olabilir (ZZ_KK_TEST2). Ic sorguda nitelemesiz U_Onay once F2'de aranir,
-- F2'de kolon yoksa dis kapsamdaki Yok.U_Onay (NULL) kullanilir; view iki veritabaninda da derlenir.
OUTER APPLY (SELECT TOP 1 U_Onay AS Onay FROM [@HS_MSRMNTCONTFORM] F2 WHERE F2.DocEntry = F.DocEntry) O
LEFT JOIN OHEM E ON E.empID = TRY_CAST(F.U_Owner AS INT)
LEFT JOIN rpt.KodMetin KS ON KS.Alan = N'U_Status'    AND KS.Kod = F.U_Status    COLLATE DATABASE_DEFAULT
LEFT JOIN rpt.KodMetin KG ON KG.Alan = N'U_Entrance'  AND KG.Kod = F.U_Entrance  COLLATE DATABASE_DEFAULT
LEFT JOIN rpt.KodMetin KA ON KA.Alan = N'U_Accept'    AND KA.Kod = F.U_Accept    COLLATE DATABASE_DEFAULT
LEFT JOIN rpt.KodMetin KN ON KN.Alan = N'U_AcpReason' AND KN.Kod = F.U_AcpReason COLLATE DATABASE_DEFAULT
WHERE ISNULL(F.Canceled, 'N') <> 'Y';
GO
