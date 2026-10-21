-- rpt.UretimKenar_Yenile
-- rpt.UretimKenar (kenarlar) ve rpt.UretimParti (parti ozellikleri) tablolarini view'dan yeniden doldurur.
-- SQL Agent job'i (sql/jobs) 15 dakikada bir calistirir; PAV-CANLI'de ~2-5 sn surer.
-- Iki tablo tek transaction'da degisir: rapor hicbir zaman yarim tazelenmis veri gormez.
CREATE OR ALTER PROCEDURE rpt.UretimKenar_Yenile
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF OBJECT_ID('tempdb..#K') IS NOT NULL DROP TABLE #K;
    SELECT * INTO #K FROM rpt.HS_URETIM_PARTI_KENARLARI;
    CREATE CLUSTERED INDEX IX_K_Child ON #K (ChildItemCode, ChildDistNumber);
    CREATE NONCLUSTERED INDEX IX_K_Parent ON #K (ParentItemCode, ParentDistNumber);

    -- Dugumler: kenarlarda Parent ya da Child olarak gecen her parti.
    IF OBJECT_ID('tempdb..#P') IS NOT NULL DROP TABLE #P;
    SELECT i AS ItemCode, d AS DistNumber, MAX(n) AS ItemName, MAX(t) AS TakipTipi
    INTO #P
    FROM (
        SELECT ParentItemCode i, ParentDistNumber d, ParentItemName n, ParentTakipTipi t FROM #K
        UNION ALL
        SELECT ChildItemCode, ChildDistNumber, ChildItemName, ChildTakipTipi FROM #K
    ) x
    GROUP BY i, d;

    -- Miktarlar: view, bir OWOR'daki her girdi partisini her cikti partisine bagladigi icin (SAP
    -- hangi girdinin hangi ciktiya gittigini tutmuyor) ayni miktar o OWOR'un her kenarinda tekrar
    -- eder. Bu yuzden once OWOR basina MAX alinip sonra OWOR'lar toplaniyor (kenar toplami degil).
    IF OBJECT_ID('tempdb..#Tuk') IS NOT NULL DROP TABLE #Tuk;
    SELECT ItemCode, DistNumber, SUM(m) AS TuketilenMiktar
    INTO #Tuk
    FROM (SELECT ParentItemCode ItemCode, ParentDistNumber DistNumber, OwrDocEntry, MAX(TuketilenMiktar) m
          FROM #K GROUP BY ParentItemCode, ParentDistNumber, OwrDocEntry) x
    GROUP BY ItemCode, DistNumber;

    IF OBJECT_ID('tempdb..#Ure') IS NOT NULL DROP TABLE #Ure;
    SELECT ItemCode, DistNumber, SUM(m) AS UretilenMiktar,
           STRING_AGG(CAST(OwrDocNum AS NVARCHAR(20)), N', ') WITHIN GROUP (ORDER BY OwrDocNum) AS UretenOwor,
           CAST(MAX(t) AS DATE) AS UretimTarihi
    INTO #Ure
    FROM (SELECT ChildItemCode ItemCode, ChildDistNumber DistNumber, OwrDocNum, MAX(UretilenMiktar) m, MAX(OwrPostDate) t
          FROM #K GROUP BY ChildItemCode, ChildDistNumber, OwrDocNum) x
    GROUP BY ItemCode, DistNumber;

    -- Koken (sadece hammadde = hic uretilmemis partiler): partinin ilk stok hareketi.
    -- Eski HS_URETIM_PARTI_YOLLARI'ndaki KokHareket/KokKaynak mantiginin aynisi.
    IF OBJECT_ID('tempdb..#Koken') IS NOT NULL DROP TABLE #Koken;
    ;WITH Ham AS (
        SELECT P.ItemCode, P.DistNumber FROM #P P
        WHERE NOT EXISTS (SELECT 1 FROM #Ure U WHERE U.ItemCode = P.ItemCode AND U.DistNumber = P.DistNumber)
    ),
    KokHareket AS (
        SELECT KL.ItemCode, KL.DistNumber, H.DocEntry, H.TransType, H.CreateDate,
               ROW_NUMBER() OVER (PARTITION BY KL.ItemCode, KL.DistNumber ORDER BY H.CreateDate, H.CreateTime) AS rn
        FROM Ham KL
        JOIN (
            SELECT T0.ItemCode, ISNULL(T0.DistNumber,'') AS DistNumber, T2.DocEntry, T2.TransType, T0.CreateDate, T0.CreateTime
            FROM OBVL T0
            JOIN OILM T2 ON T0.ILMEntry = T2.MessageID
            WHERE NOT (T0.DistNumber IS NULL AND T0.InvValue = 0 AND T0.Quantity = 0)

            UNION ALL

            SELECT T4.ItemCode, ISNULL(OBTN.DistNumber, OSRN.DistNumber) AS DistNumber, T4.DocEntry, T4.TransType, T0.CreateDate, T0.CreateTime
            FROM OIVL T0
            JOIN IVL1 T1 ON T0.TransSeq = T1.TransSeq
            JOIN OILM T4 ON T0.MessageID = T4.MessageID
            JOIN ILM1 T5 ON T5.MessageID = T4.MessageID
            LEFT JOIN OBTN ON T5.MdAbsEntry = OBTN.AbsEntry AND T5.SysNumber = OBTN.SysNumber
            LEFT JOIN OSRN ON T5.MdAbsEntry = OSRN.AbsEntry AND T5.SysNumber = OSRN.SysNumber
            WHERE T0.CostMethod <> 'B'
                AND NOT (T1.TransValue = 0 AND (ISNULL(T1.LayerInQty,0) - ISNULL(T1.LayerOutQ,0)) = 0)
        ) H ON H.ItemCode = KL.ItemCode COLLATE DATABASE_DEFAULT AND H.DistNumber = KL.DistNumber COLLATE DATABASE_DEFAULT
    )
    SELECT KH.ItemCode, KH.DistNumber,
        CASE KH.TransType
            WHEN 18  THEN N'Satın Alma Faturası'
            WHEN 19  THEN N'Satın Alma İade Faturası'
            WHEN 20  THEN N'Satın Alma Sip. Mal Girişi'
            WHEN 21  THEN N'Mal Girişi İadesi'
            WHEN 59  THEN N'Stok Girişi'
            WHEN 67  THEN N'Stok Transferi'
            WHEN 162 THEN N'Stok Yeniden Değerleme'
            WHEN 10000071 THEN N'Stok Kaydı'
            WHEN 69  THEN N'İthalat Maliyeti'
            WHEN 310000001 THEN N'Açılış Bakiyesi'
            ELSE N'Diğer (' + CAST(KH.TransType AS NVARCHAR(20)) + N')'
        END AS KokenBelgeTuru,
        ISNULL(COALESCE(D18.DocNum, D20.DocNum), KH.DocEntry) AS KokenBelgeNo,
        CASE WHEN KH.TransType IN (18,20) THEN COALESCE(D18.CardName, D20.CardName) END AS KokenTedarikci,
        -- Belgenin kendi DocDate'i; 18/20 disinda gercek belge tarihi yoksa hareket tarihi.
        CAST(COALESCE(D18.DocDate, D20.DocDate, KH.CreateDate) AS DATE) AS KokenTarih
    INTO #Koken
    FROM KokHareket KH
    LEFT JOIN OPCH D18 ON KH.TransType = 18 AND D18.DocEntry = KH.DocEntry
    LEFT JOIN OPDN D20 ON KH.TransType = 20 AND D20.DocEntry = KH.DocEntry
    WHERE KH.rn = 1;

    -- Olcu Kontrol Formu (bizim gelistirdigimiz ekran): uretim siparisi formlari, U_DocEntry = OWOR.DocEntry
    -- ve U_Batch = uretilen parti. Parti bazinda eslestirilir; sadece OWOR ile eslestirmek o emrin
    -- urettigi her partiye emrin tum formlarini (ornegin 36 tane) yazardi.
    IF OBJECT_ID('tempdb..#Olcu') IS NOT NULL DROP TABLE #Olcu;
    SELECT x.ItemCode, x.DistNumber,
           STRING_AGG(CAST(x.FormNo AS NVARCHAR(20)), N', ') WITHIN GROUP (ORDER BY x.FormNo) AS OlcuKontrolNo
    INTO #Olcu
    FROM (
        SELECT K.ChildItemCode AS ItemCode, K.ChildDistNumber AS DistNumber, F.DocEntry AS FormNo
        FROM [@HS_MSRMNTCONTFORM] F
        JOIN #K K ON K.OwrDocEntry = TRY_CAST(F.U_DocEntry AS INT)
                 AND K.ChildDistNumber = F.U_Batch COLLATE DATABASE_DEFAULT
                 AND K.ChildItemCode = F.U_ItemCode COLLATE DATABASE_DEFAULT
        WHERE F.U_Doctype = N'Üretim Siparişi'
          AND ISNULL(F.Canceled, 'N') <> 'Y'

        UNION

        -- Mal girisi kontrol formlari -> hammadde partisi. Ekran SAP parti numarasini U_DistNum'a
        -- (ya da U_Batch'e) yaziyorsa birebir eslesir. Su an giris formlarinin cogunda U_Batch
        -- SAP'den bagimsiz bir sira no oldugu icin eslesme az; tahmini (tarih/tedarikci lotu)
        -- eslestirme bilincli olarak YAPILMIYOR (yanlis forma baglama riski).
        SELECT P.ItemCode, P.DistNumber, F.DocEntry
        FROM [@HS_MSRMNTCONTFORM] F
        JOIN #P P ON P.ItemCode = F.U_ItemCode COLLATE DATABASE_DEFAULT
                 AND P.DistNumber IN (F.U_DistNum COLLATE DATABASE_DEFAULT, F.U_Batch COLLATE DATABASE_DEFAULT)
        WHERE ISNULL(F.U_Doctype, N'') <> N'Üretim Siparişi'
          AND ISNULL(F.Canceled, 'N') <> 'Y'
          AND NOT EXISTS (SELECT 1 FROM #Ure U WHERE U.ItemCode = P.ItemCode AND U.DistNumber = P.DistNumber)
    ) x
    GROUP BY x.ItemCode, x.DistNumber;

    -- Partinin SAP'de olusturuldugu tarih (parti: OBTN, seri: OSRN).
    IF OBJECT_ID('tempdb..#Olus') IS NOT NULL DROP TABLE #Olus;
    SELECT x.ItemCode, x.DistNumber, CAST(MIN(x.CreateDate) AS DATE) AS OlusturmaTarihi
    INTO #Olus
    FROM (SELECT ItemCode, DistNumber, CreateDate FROM OBTN
          UNION ALL
          SELECT ItemCode, DistNumber, CreateDate FROM OSRN) x
    WHERE EXISTS (SELECT 1 FROM #P P WHERE P.ItemCode = x.ItemCode COLLATE DATABASE_DEFAULT AND P.DistNumber = x.DistNumber COLLATE DATABASE_DEFAULT)
    GROUP BY x.ItemCode, x.DistNumber;

    BEGIN TRAN;

    DELETE FROM rpt.UretimKenar;
    INSERT INTO rpt.UretimKenar (ParentItemCode, ParentDistNumber, OwrDocEntry, OwrDocNum, OwrPostDate, OwrType,
                                 TuketilenMiktar, ChildItemCode, ChildDistNumber, UretilenMiktar)
    SELECT ParentItemCode, ParentDistNumber, OwrDocEntry, OwrDocNum, OwrPostDate, OwrType,
           TuketilenMiktar, ChildItemCode, ChildDistNumber, UretilenMiktar
    FROM #K;

    DELETE FROM rpt.UretimParti;
    INSERT INTO rpt.UretimParti (ItemCode, DistNumber, ItemName, TakipTipi, Tip, TuketilenMiktar, UretilenMiktar,
                                 UretenOwor, Etiket, KokenBelgeTuru, KokenBelgeNo, KokenTedarikci, KokenTarih, OlcuKontrolNo, UretimTarihi, OlusturmaTarihi)
    SELECT P.ItemCode, P.DistNumber, P.ItemName, P.TakipTipi,
           CASE WHEN U.ItemCode IS NULL THEN N'H' WHEN T.ItemCode IS NULL THEN N'M' ELSE N'YM' END,
           T.TuketilenMiktar, U.UretilenMiktar, U.UretenOwor,
           LEFT(P.ItemCode + N'::' + P.DistNumber + ISNULL(N' (OWOR ' + U.UretenOwor + N')', N''), 320),
           KK.KokenBelgeTuru, KK.KokenBelgeNo, KK.KokenTedarikci, KK.KokenTarih, O.OlcuKontrolNo, U.UretimTarihi, OL.OlusturmaTarihi
    FROM #P P
    LEFT JOIN #Tuk T  ON T.ItemCode  = P.ItemCode AND T.DistNumber  = P.DistNumber
    LEFT JOIN #Ure U  ON U.ItemCode  = P.ItemCode AND U.DistNumber  = P.DistNumber
    LEFT JOIN #Koken KK ON KK.ItemCode = P.ItemCode AND KK.DistNumber = P.DistNumber
    LEFT JOIN #Olcu O ON O.ItemCode  = P.ItemCode AND O.DistNumber  = P.DistNumber
    LEFT JOIN #Olus OL ON OL.ItemCode = P.ItemCode AND OL.DistNumber = P.DistNumber;

    COMMIT;

    DROP TABLE #K, #P, #Tuk, #Ure, #Koken, #Olcu, #Olus;
END
GO
