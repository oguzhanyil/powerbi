-- rpt.fn_PartiZinciriYil
-- Secilen kalemin (ve istenirse belirli partilerinin) uretim zincirini GERIYE dogru (urunden
-- hammaddeye) kurar. Power BI DirectQuery'den slicer secimine bagli parametrelerle cagrilir:
--     SELECT * FROM rpt.fn_PartiZinciriYil(N'YM.95.005', N'YM.95.005.26047|YM.95.005.26048', 2026)
--     @Partiler: '|' ile ayrilmis DistNumber listesi; NULL, '' veya '__TUMU__' = kalemin en yeni partisi.
--     @Yil: parti secilmediginde "en yeni parti" bu yil OLUSTURULAN partiler arasindan secilir (NULL = tum yillar).
--           Yil ZINCIRI suzmez: secilen partinin atalari hangi yilda olusmus olursa olsun gosterilir.
--
-- Tekrar kurali: bir parti, ayni secilen parti (Lvl1) altinda birden fazla yerde gecerse HER yerde
-- gosterilir; ama alt agaci sadece ILK gectigi yerde acilir, sonrakiler etiketin sonunda isaretlenir
-- (Tekrar = 1). Tam acilim PAV-CANLI'de parti basina milyarlarca satira cikiyordu (bkz. docs).
--
-- Cikti: agacin her YAPRAGI icin bir satir; Lvl1..Lvl20 yapragin yolu (Lvl1 = secilen parti), *Lvl<k>
-- kolonlari o yoldaki k. dugumun ozellikleri (Power BI'da ISINSCOPE olculeri bunlari okur).
-- Kaynak tablolar: rpt.UretimKenar, rpt.UretimParti (rpt.UretimKenar_Yenile ile tazelenir).
CREATE OR ALTER FUNCTION rpt.fn_PartiZinciriYil (@ItemCode NVARCHAR(50), @Partiler NVARCHAR(MAX), @Yil INT)
RETURNS @R TABLE (
          SatirID INT NOT NULL PRIMARY KEY
        , SecilenItemCode NVARCHAR(50) NULL
        , SecilenDistNumber NVARCHAR(36) NULL
        , Derinlik INT NOT NULL
        , Tekrar BIT NOT NULL
        , KesildiMi BIT NOT NULL
        , KokenBelgeTuru NVARCHAR(60) NULL
        , KokenBelgeNo INT NULL
        , KokenTedarikci NVARCHAR(100) NULL
        , KokenTarih DATE NULL
        -- Yaprak: bu satirin (dalin) ucundaki parti. Hammaddeler tablosu zinciri acmadan bunu listeler.
        , YaprakItemCode NVARCHAR(50) NULL
        , YaprakDistNumber NVARCHAR(36) NULL
        , YaprakItemName NVARCHAR(200) NULL
        , YaprakTip NVARCHAR(2) NULL
        -- Yapragi TUKETEN uretim emri (dalda bir ust partiyi ureten OWOR) ve o emrin olcu kontrol formu.
        -- Hammadde formlari SAP partisine baglanamiyor (formdaki parti no farkli numaralama); uretim emri
        -- formlari ise emrin urunune yazilir. Hammaddeler tablosundan forma gitmek bunu kullanir.
        , TuketenUretimNo NVARCHAR(200) NULL
        , TuketenOlcuKontrolNo NVARCHAR(200) NULL
        , Lvl1 NVARCHAR(330) NULL
        , Lvl2 NVARCHAR(330) NULL
        , Lvl3 NVARCHAR(330) NULL
        , Lvl4 NVARCHAR(330) NULL
        , Lvl5 NVARCHAR(330) NULL
        , Lvl6 NVARCHAR(330) NULL
        , Lvl7 NVARCHAR(330) NULL
        , Lvl8 NVARCHAR(330) NULL
        , Lvl9 NVARCHAR(330) NULL
        , Lvl10 NVARCHAR(330) NULL
        , Lvl11 NVARCHAR(330) NULL
        , Lvl12 NVARCHAR(330) NULL
        , Lvl13 NVARCHAR(330) NULL
        , Lvl14 NVARCHAR(330) NULL
        , Lvl15 NVARCHAR(330) NULL
        , Lvl16 NVARCHAR(330) NULL
        , Lvl17 NVARCHAR(330) NULL
        , Lvl18 NVARCHAR(330) NULL
        , Lvl19 NVARCHAR(330) NULL
        , Lvl20 NVARCHAR(330) NULL
        , KalemAdiLvl1 NVARCHAR(200) NULL
        , KalemAdiLvl2 NVARCHAR(200) NULL
        , KalemAdiLvl3 NVARCHAR(200) NULL
        , KalemAdiLvl4 NVARCHAR(200) NULL
        , KalemAdiLvl5 NVARCHAR(200) NULL
        , KalemAdiLvl6 NVARCHAR(200) NULL
        , KalemAdiLvl7 NVARCHAR(200) NULL
        , KalemAdiLvl8 NVARCHAR(200) NULL
        , KalemAdiLvl9 NVARCHAR(200) NULL
        , KalemAdiLvl10 NVARCHAR(200) NULL
        , KalemAdiLvl11 NVARCHAR(200) NULL
        , KalemAdiLvl12 NVARCHAR(200) NULL
        , KalemAdiLvl13 NVARCHAR(200) NULL
        , KalemAdiLvl14 NVARCHAR(200) NULL
        , KalemAdiLvl15 NVARCHAR(200) NULL
        , KalemAdiLvl16 NVARCHAR(200) NULL
        , KalemAdiLvl17 NVARCHAR(200) NULL
        , KalemAdiLvl18 NVARCHAR(200) NULL
        , KalemAdiLvl19 NVARCHAR(200) NULL
        , KalemAdiLvl20 NVARCHAR(200) NULL
        , UretimNoLvl1 NVARCHAR(200) NULL
        , UretimNoLvl2 NVARCHAR(200) NULL
        , UretimNoLvl3 NVARCHAR(200) NULL
        , UretimNoLvl4 NVARCHAR(200) NULL
        , UretimNoLvl5 NVARCHAR(200) NULL
        , UretimNoLvl6 NVARCHAR(200) NULL
        , UretimNoLvl7 NVARCHAR(200) NULL
        , UretimNoLvl8 NVARCHAR(200) NULL
        , UretimNoLvl9 NVARCHAR(200) NULL
        , UretimNoLvl10 NVARCHAR(200) NULL
        , UretimNoLvl11 NVARCHAR(200) NULL
        , UretimNoLvl12 NVARCHAR(200) NULL
        , UretimNoLvl13 NVARCHAR(200) NULL
        , UretimNoLvl14 NVARCHAR(200) NULL
        , UretimNoLvl15 NVARCHAR(200) NULL
        , UretimNoLvl16 NVARCHAR(200) NULL
        , UretimNoLvl17 NVARCHAR(200) NULL
        , UretimNoLvl18 NVARCHAR(200) NULL
        , UretimNoLvl19 NVARCHAR(200) NULL
        , UretimNoLvl20 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl1 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl2 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl3 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl4 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl5 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl6 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl7 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl8 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl9 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl10 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl11 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl12 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl13 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl14 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl15 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl16 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl17 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl18 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl19 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl20 NVARCHAR(200) NULL
        , TipLvl1 NVARCHAR(2) NULL
        , TipLvl2 NVARCHAR(2) NULL
        , TipLvl3 NVARCHAR(2) NULL
        , TipLvl4 NVARCHAR(2) NULL
        , TipLvl5 NVARCHAR(2) NULL
        , TipLvl6 NVARCHAR(2) NULL
        , TipLvl7 NVARCHAR(2) NULL
        , TipLvl8 NVARCHAR(2) NULL
        , TipLvl9 NVARCHAR(2) NULL
        , TipLvl10 NVARCHAR(2) NULL
        , TipLvl11 NVARCHAR(2) NULL
        , TipLvl12 NVARCHAR(2) NULL
        , TipLvl13 NVARCHAR(2) NULL
        , TipLvl14 NVARCHAR(2) NULL
        , TipLvl15 NVARCHAR(2) NULL
        , TipLvl16 NVARCHAR(2) NULL
        , TipLvl17 NVARCHAR(2) NULL
        , TipLvl18 NVARCHAR(2) NULL
        , TipLvl19 NVARCHAR(2) NULL
        , TipLvl20 NVARCHAR(2) NULL
        , TuketilenMiktarLvl1 FLOAT NULL
        , TuketilenMiktarLvl2 FLOAT NULL
        , TuketilenMiktarLvl3 FLOAT NULL
        , TuketilenMiktarLvl4 FLOAT NULL
        , TuketilenMiktarLvl5 FLOAT NULL
        , TuketilenMiktarLvl6 FLOAT NULL
        , TuketilenMiktarLvl7 FLOAT NULL
        , TuketilenMiktarLvl8 FLOAT NULL
        , TuketilenMiktarLvl9 FLOAT NULL
        , TuketilenMiktarLvl10 FLOAT NULL
        , TuketilenMiktarLvl11 FLOAT NULL
        , TuketilenMiktarLvl12 FLOAT NULL
        , TuketilenMiktarLvl13 FLOAT NULL
        , TuketilenMiktarLvl14 FLOAT NULL
        , TuketilenMiktarLvl15 FLOAT NULL
        , TuketilenMiktarLvl16 FLOAT NULL
        , TuketilenMiktarLvl17 FLOAT NULL
        , TuketilenMiktarLvl18 FLOAT NULL
        , TuketilenMiktarLvl19 FLOAT NULL
        , TuketilenMiktarLvl20 FLOAT NULL
        , UretilenMiktarLvl1 FLOAT NULL
        , UretilenMiktarLvl2 FLOAT NULL
        , UretilenMiktarLvl3 FLOAT NULL
        , UretilenMiktarLvl4 FLOAT NULL
        , UretilenMiktarLvl5 FLOAT NULL
        , UretilenMiktarLvl6 FLOAT NULL
        , UretilenMiktarLvl7 FLOAT NULL
        , UretilenMiktarLvl8 FLOAT NULL
        , UretilenMiktarLvl9 FLOAT NULL
        , UretilenMiktarLvl10 FLOAT NULL
        , UretilenMiktarLvl11 FLOAT NULL
        , UretilenMiktarLvl12 FLOAT NULL
        , UretilenMiktarLvl13 FLOAT NULL
        , UretilenMiktarLvl14 FLOAT NULL
        , UretilenMiktarLvl15 FLOAT NULL
        , UretilenMiktarLvl16 FLOAT NULL
        , UretilenMiktarLvl17 FLOAT NULL
        , UretilenMiktarLvl18 FLOAT NULL
        , UretilenMiktarLvl19 FLOAT NULL
        , UretilenMiktarLvl20 FLOAT NULL
        , SiraLvl1 NVARCHAR(332) NULL
        , SiraLvl2 NVARCHAR(332) NULL
        , SiraLvl3 NVARCHAR(332) NULL
        , SiraLvl4 NVARCHAR(332) NULL
        , SiraLvl5 NVARCHAR(332) NULL
        , SiraLvl6 NVARCHAR(332) NULL
        , SiraLvl7 NVARCHAR(332) NULL
        , SiraLvl8 NVARCHAR(332) NULL
        , SiraLvl9 NVARCHAR(332) NULL
        , SiraLvl10 NVARCHAR(332) NULL
        , SiraLvl11 NVARCHAR(332) NULL
        , SiraLvl12 NVARCHAR(332) NULL
        , SiraLvl13 NVARCHAR(332) NULL
        , SiraLvl14 NVARCHAR(332) NULL
        , SiraLvl15 NVARCHAR(332) NULL
        , SiraLvl16 NVARCHAR(332) NULL
        , SiraLvl17 NVARCHAR(332) NULL
        , SiraLvl18 NVARCHAR(332) NULL
        , SiraLvl19 NVARCHAR(332) NULL
        , SiraLvl20 NVARCHAR(332) NULL
)
AS
BEGIN
    DECLARE @MaxLvl INT = 20;
    DECLARE @PartiYok BIT = CASE WHEN NULLIF(@Partiler, N'') IS NULL OR @Partiler = N'__TUMU__' THEN 1 ELSE 0 END;
    DECLARE @MaxDugum INT = 200000;   -- tek secimde ust sinir (DirectQuery'yi korumak icin)
    DECLARE @MaxParti INT = 1;        -- parti secilmeden sadece kalem secilirse en yeni parti (10 parti ~20 sn suruyordu)
    DECLARE @MaxPartiListe INT = 500; -- parti listesi verilince (YM koku: bir YM'nin zincirdeki tum partileri)

    DECLARE @N TABLE (
          NodeID     INT IDENTITY(1,1) PRIMARY KEY
        , ParentID   INT NULL
        , SeedID     INT NOT NULL
        , Lvl        INT NOT NULL
        , ItemCode   NVARCHAR(50) COLLATE DATABASE_DEFAULT NOT NULL
        , DistNumber NVARCHAR(36) COLLATE DATABASE_DEFAULT NOT NULL
        , Acilacak   BIT NOT NULL DEFAULT 0
        , Tekrar     BIT NOT NULL DEFAULT 0
        , INDEX IX_N_Lvl (Lvl, Acilacak)
        , INDEX IX_N_Parent (ParentID)
    );
    DECLARE @Gor TABLE (
          SeedID     INT NOT NULL
        , ItemCode   NVARCHAR(50) COLLATE DATABASE_DEFAULT NOT NULL
        , DistNumber NVARCHAR(36) COLLATE DATABASE_DEFAULT NOT NULL
        , PRIMARY KEY (SeedID, ItemCode, DistNumber)
    );

    -- Lvl1: secilen partiler
    INSERT INTO @N (SeedID, Lvl, ItemCode, DistNumber, Acilacak)
    SELECT TOP (CASE WHEN @PartiYok = 1 THEN @MaxParti ELSE @MaxPartiListe END) 0, 1, P.ItemCode, P.DistNumber, 1
    FROM rpt.UretimParti P
    WHERE P.ItemCode = @ItemCode
      -- Yil: partinin SAP parti tablosundaki olusturma tarihi (OBTN/OSRN.CreateDate -> rpt.UretimParti.OlusturmaTarihi).
      AND (   (@PartiYok = 1 AND (@Yil IS NULL OR YEAR(P.OlusturmaTarihi) = @Yil))
           OR (@PartiYok = 0 AND P.DistNumber IN (SELECT LTRIM(RTRIM(value)) FROM STRING_SPLIT(@Partiler, N'|'))))
    -- Parti listesi verilince (YM koku) kokler Matrix'teki siraya (etiket artan) gore eklenir: NodeID sirasi ekran
    -- sirasiyla ayni olur, ortak alt parti ekranda ILK gorunen kokun altinda acilir (digerlerinde â†»).
    -- Parti verilmezse (TOP 1) en yeni parti; ikinci terim NULL oldugu icin etkisiz.
    ORDER BY CASE WHEN P.Tip = N'H' THEN 1 ELSE 0 END, CASE WHEN @PartiYok = 0 THEN P.Etiket END, P.OlusturmaTarihi DESC, P.DistNumber DESC;

    -- Secili parti(ler) bu kaleme ait degilse (raporda kalem degisti, parti slicer'inda eski secim
    -- kaldi) ya da kalemin secilen yilda partisi yoksa, bos zincir yerine kalemin en yeni partisi.
    IF NOT EXISTS (SELECT 1 FROM @N)
        INSERT INTO @N (SeedID, Lvl, ItemCode, DistNumber, Acilacak)
        SELECT TOP (1) 0, 1, P.ItemCode, P.DistNumber, 1
        FROM rpt.UretimParti P
        WHERE P.ItemCode = @ItemCode
        ORDER BY CASE WHEN P.Tip = N'H' THEN 1 ELSE 0 END, P.OlusturmaTarihi DESC, P.DistNumber DESC;

    -- Tum kok partiler TEK tekrar havuzunu paylasir: bir parti birden fazla kokun altinda gecse de alt agaci
    -- bir kez acilir (sonrakiler tekrar). Coklu kokte (YM koku, 100+ parti) boyut tek zincirinkini asmaz.
    UPDATE @N SET SeedID = (SELECT MIN(NodeID) FROM @N);
    INSERT INTO @Gor (SeedID, ItemCode, DistNumber) SELECT SeedID, ItemCode, DistNumber FROM @N;

    DECLARE @lvl INT = 1;
    WHILE @lvl < @MaxLvl
    BEGIN
        -- Acilacak dugumlerin girdileri (o partiyi ureten OWOR'larin tukettigi partiler) bir alt seviyeye.
        INSERT INTO @N (ParentID, SeedID, Lvl, ItemCode, DistNumber)
        SELECT N.NodeID, N.SeedID, @lvl + 1, K.ParentItemCode, K.ParentDistNumber
        FROM @N N
        JOIN rpt.UretimKenar K ON K.ChildItemCode = N.ItemCode AND K.ChildDistNumber = N.DistNumber
        WHERE N.Lvl = @lvl AND N.Acilacak = 1
        GROUP BY N.NodeID, N.SeedID, K.ParentItemCode, K.ParentDistNumber
        ORDER BY N.NodeID, K.ParentItemCode, K.ParentDistNumber;

        IF @@ROWCOUNT = 0 BREAK;

        -- Ayni secim altinda ilk kez gorulen parti acilir; daha once acilmis olan tekrar olarak kalir.
        UPDATE N SET Acilacak = 1
        FROM @N N
        WHERE N.Lvl = @lvl + 1
          AND N.NodeID IN (SELECT MIN(X.NodeID) FROM @N X WHERE X.Lvl = @lvl + 1 GROUP BY X.SeedID, X.ItemCode, X.DistNumber)
          AND NOT EXISTS (SELECT 1 FROM @Gor G WHERE G.SeedID = N.SeedID AND G.ItemCode = N.ItemCode AND G.DistNumber = N.DistNumber);

        INSERT INTO @Gor (SeedID, ItemCode, DistNumber)
        SELECT SeedID, ItemCode, DistNumber FROM @N WHERE Lvl = @lvl + 1 AND Acilacak = 1;

        -- Tekrar isareti sadece uretilmis (alti olan) partiler icin anlamli; hammadde zaten yaprak.
        UPDATE N SET Tekrar = 1
        FROM @N N
        WHERE N.Lvl = @lvl + 1 AND N.Acilacak = 0
          AND EXISTS (SELECT 1 FROM rpt.UretimKenar K WHERE K.ChildItemCode = N.ItemCode AND K.ChildDistNumber = N.DistNumber);

        SET @lvl += 1;
        IF (SELECT COUNT(*) FROM @N) > @MaxDugum BREAK;
    END;

    -- Her yaprak icin yolundaki dugumleri (ata zinciri) toplayip Lvl kolonlarina cevir.
    WITH Yaprak AS (
        SELECT N.NodeID FROM @N N WHERE NOT EXISTS (SELECT 1 FROM @N C WHERE C.ParentID = N.NodeID)
    ),
    Ata AS (
        SELECT Y.NodeID AS LeafID, N.NodeID, N.ParentID
        FROM Yaprak Y JOIN @N N ON N.NodeID = Y.NodeID
        UNION ALL
        SELECT A.LeafID, P.NodeID, P.ParentID
        FROM Ata A JOIN @N P ON P.NodeID = A.ParentID
    )
    INSERT INTO @R (SatirID, SecilenItemCode, SecilenDistNumber, Derinlik, Tekrar, KesildiMi,
                    KokenBelgeTuru, KokenBelgeNo, KokenTedarikci, KokenTarih,
                    YaprakItemCode, YaprakDistNumber, YaprakItemName, YaprakTip, TuketenUretimNo, TuketenOlcuKontrolNo,
                    Lvl1, Lvl2, Lvl3, Lvl4, Lvl5, Lvl6, Lvl7, Lvl8, Lvl9, Lvl10, Lvl11, Lvl12, Lvl13, Lvl14, Lvl15, Lvl16, Lvl17, Lvl18, Lvl19, Lvl20,
                    KalemAdiLvl1, KalemAdiLvl2, KalemAdiLvl3, KalemAdiLvl4, KalemAdiLvl5, KalemAdiLvl6, KalemAdiLvl7, KalemAdiLvl8, KalemAdiLvl9, KalemAdiLvl10, KalemAdiLvl11, KalemAdiLvl12, KalemAdiLvl13, KalemAdiLvl14, KalemAdiLvl15, KalemAdiLvl16, KalemAdiLvl17, KalemAdiLvl18, KalemAdiLvl19, KalemAdiLvl20,
                    UretimNoLvl1, UretimNoLvl2, UretimNoLvl3, UretimNoLvl4, UretimNoLvl5, UretimNoLvl6, UretimNoLvl7, UretimNoLvl8, UretimNoLvl9, UretimNoLvl10, UretimNoLvl11, UretimNoLvl12, UretimNoLvl13, UretimNoLvl14, UretimNoLvl15, UretimNoLvl16, UretimNoLvl17, UretimNoLvl18, UretimNoLvl19, UretimNoLvl20,
                    OlcuKontrolNoLvl1, OlcuKontrolNoLvl2, OlcuKontrolNoLvl3, OlcuKontrolNoLvl4, OlcuKontrolNoLvl5, OlcuKontrolNoLvl6, OlcuKontrolNoLvl7, OlcuKontrolNoLvl8, OlcuKontrolNoLvl9, OlcuKontrolNoLvl10, OlcuKontrolNoLvl11, OlcuKontrolNoLvl12, OlcuKontrolNoLvl13, OlcuKontrolNoLvl14, OlcuKontrolNoLvl15, OlcuKontrolNoLvl16, OlcuKontrolNoLvl17, OlcuKontrolNoLvl18, OlcuKontrolNoLvl19, OlcuKontrolNoLvl20,
                    TipLvl1, TipLvl2, TipLvl3, TipLvl4, TipLvl5, TipLvl6, TipLvl7, TipLvl8, TipLvl9, TipLvl10, TipLvl11, TipLvl12, TipLvl13, TipLvl14, TipLvl15, TipLvl16, TipLvl17, TipLvl18, TipLvl19, TipLvl20,
                    TuketilenMiktarLvl1, TuketilenMiktarLvl2, TuketilenMiktarLvl3, TuketilenMiktarLvl4, TuketilenMiktarLvl5, TuketilenMiktarLvl6, TuketilenMiktarLvl7, TuketilenMiktarLvl8, TuketilenMiktarLvl9, TuketilenMiktarLvl10, TuketilenMiktarLvl11, TuketilenMiktarLvl12, TuketilenMiktarLvl13, TuketilenMiktarLvl14, TuketilenMiktarLvl15, TuketilenMiktarLvl16, TuketilenMiktarLvl17, TuketilenMiktarLvl18, TuketilenMiktarLvl19, TuketilenMiktarLvl20,
                    UretilenMiktarLvl1, UretilenMiktarLvl2, UretilenMiktarLvl3, UretilenMiktarLvl4, UretilenMiktarLvl5, UretilenMiktarLvl6, UretilenMiktarLvl7, UretilenMiktarLvl8, UretilenMiktarLvl9, UretilenMiktarLvl10, UretilenMiktarLvl11, UretilenMiktarLvl12, UretilenMiktarLvl13, UretilenMiktarLvl14, UretilenMiktarLvl15, UretilenMiktarLvl16, UretilenMiktarLvl17, UretilenMiktarLvl18, UretilenMiktarLvl19, UretilenMiktarLvl20,
                    SiraLvl1, SiraLvl2, SiraLvl3, SiraLvl4, SiraLvl5, SiraLvl6, SiraLvl7, SiraLvl8, SiraLvl9, SiraLvl10, SiraLvl11, SiraLvl12, SiraLvl13, SiraLvl14, SiraLvl15, SiraLvl16, SiraLvl17, SiraLvl18, SiraLvl19, SiraLvl20)
    SELECT A.LeafID
        , MAX(CASE WHEN N.Lvl = 1 THEN N.ItemCode END)
        , MAX(CASE WHEN N.Lvl = 1 THEN N.DistNumber END)
        , MAX(N.Lvl)
        , MAX(CASE WHEN N.NodeID = A.LeafID THEN CAST(N.Tekrar AS INT) END)
        -- Kesildi: yaprak acilmasi gereken bir parti ama seviye/satir siniri yuzunden altina inilmedi.
        , MAX(CASE WHEN N.NodeID = A.LeafID AND N.Acilacak = 1 AND D.Tip <> N'H' THEN 1 ELSE 0 END)
        , MAX(CASE WHEN N.NodeID = A.LeafID THEN D.KokenBelgeTuru END)
        , MAX(CASE WHEN N.NodeID = A.LeafID THEN D.KokenBelgeNo END)
        , MAX(CASE WHEN N.NodeID = A.LeafID THEN D.KokenTedarikci END)
        , MAX(CASE WHEN N.NodeID = A.LeafID THEN D.KokenTarih END)
        , MAX(CASE WHEN N.NodeID = A.LeafID THEN D.ItemCode END)
        , MAX(CASE WHEN N.NodeID = A.LeafID THEN D.DistNumber END)
        , MAX(CASE WHEN N.NodeID = A.LeafID THEN D.ItemName END)
        , MAX(CASE WHEN N.NodeID = A.LeafID THEN D.Tip END)
        , MAX(CASE WHEN N.NodeID = LF.ParentID THEN D.UretenOwor END)
        , MAX(CASE WHEN N.NodeID = LF.ParentID THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 1 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 2 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 3 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 4 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 5 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 6 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 7 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 8 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 9 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 10 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 11 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 12 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 13 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 14 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 15 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 16 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 17 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 18 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 19 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 20 THEN D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'' END END)
        , MAX(CASE WHEN N.Lvl = 1 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 2 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 3 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 4 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 5 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 6 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 7 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 8 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 9 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 10 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 11 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 12 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 13 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 14 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 15 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 16 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 17 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 18 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 19 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 20 THEN D.ItemName END)
        , MAX(CASE WHEN N.Lvl = 1 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 2 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 3 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 4 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 5 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 6 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 7 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 8 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 9 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 10 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 11 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 12 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 13 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 14 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 15 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 16 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 17 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 18 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 19 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 20 THEN D.UretenOwor END)
        , MAX(CASE WHEN N.Lvl = 1 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 2 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 3 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 4 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 5 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 6 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 7 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 8 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 9 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 10 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 11 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 12 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 13 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 14 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 15 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 16 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 17 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 18 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 19 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 20 THEN D.OlcuKontrolNo END)
        , MAX(CASE WHEN N.Lvl = 1 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 2 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 3 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 4 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 5 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 6 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 7 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 8 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 9 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 10 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 11 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 12 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 13 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 14 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 15 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 16 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 17 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 18 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 19 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 20 THEN D.Tip END)
        , MAX(CASE WHEN N.Lvl = 1 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 2 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 3 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 4 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 5 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 6 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 7 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 8 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 9 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 10 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 11 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 12 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 13 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 14 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 15 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 16 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 17 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 18 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 19 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 20 THEN CAST(D.TuketilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 1 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 2 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 3 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 4 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 5 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 6 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 7 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 8 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 9 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 10 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 11 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 12 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 13 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 14 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 15 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 16 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 17 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 18 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 19 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 20 THEN CAST(D.UretilenMiktar AS FLOAT) END)
        , MAX(CASE WHEN N.Lvl = 1 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 2 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 3 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 4 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 5 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 6 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 7 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 8 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 9 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 10 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 11 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 12 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 13 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 14 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 15 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 16 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 17 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 18 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 19 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
        , MAX(CASE WHEN N.Lvl = 20 THEN CASE WHEN N.Tekrar = 1 THEN N'2' WHEN D.Tip = N'H' THEN N'1' ELSE N'0' END + D.Etiket END)
    FROM Ata A
    JOIN @N LF ON LF.NodeID = A.LeafID          -- yaprak; LF.ParentID = onu tuketen (bir ust) dugum
    JOIN @N N ON N.NodeID = A.NodeID
    JOIN rpt.UretimParti D ON D.ItemCode = N.ItemCode AND D.DistNumber = N.DistNumber
    GROUP BY A.LeafID;

    RETURN;
END
GO

-- rpt.fn_PartiZinciri: geriye uyumlu iki parametreli cagri (yil filtresi yok). Yayindaki rapor
-- yil parametreli surume (rpt.fn_PartiZinciriYil) gecene kadar calismaya devam etsin diye tutulur.
CREATE OR ALTER FUNCTION rpt.fn_PartiZinciri (@ItemCode NVARCHAR(50), @Partiler NVARCHAR(MAX))
RETURNS @R TABLE (
          SatirID INT NOT NULL PRIMARY KEY
        , SecilenItemCode NVARCHAR(50) NULL
        , SecilenDistNumber NVARCHAR(36) NULL
        , Derinlik INT NOT NULL
        , Tekrar BIT NOT NULL
        , KesildiMi BIT NOT NULL
        , KokenBelgeTuru NVARCHAR(60) NULL
        , KokenBelgeNo INT NULL
        , KokenTedarikci NVARCHAR(100) NULL
        , KokenTarih DATE NULL
        -- Yaprak: bu satirin (dalin) ucundaki parti. Hammaddeler tablosu zinciri acmadan bunu listeler.
        , YaprakItemCode NVARCHAR(50) NULL
        , YaprakDistNumber NVARCHAR(36) NULL
        , YaprakItemName NVARCHAR(200) NULL
        , YaprakTip NVARCHAR(2) NULL
        -- Yapragi TUKETEN uretim emri (dalda bir ust partiyi ureten OWOR) ve o emrin olcu kontrol formu.
        -- Hammadde formlari SAP partisine baglanamiyor (formdaki parti no farkli numaralama); uretim emri
        -- formlari ise emrin urunune yazilir. Hammaddeler tablosundan forma gitmek bunu kullanir.
        , TuketenUretimNo NVARCHAR(200) NULL
        , TuketenOlcuKontrolNo NVARCHAR(200) NULL
        , Lvl1 NVARCHAR(330) NULL
        , Lvl2 NVARCHAR(330) NULL
        , Lvl3 NVARCHAR(330) NULL
        , Lvl4 NVARCHAR(330) NULL
        , Lvl5 NVARCHAR(330) NULL
        , Lvl6 NVARCHAR(330) NULL
        , Lvl7 NVARCHAR(330) NULL
        , Lvl8 NVARCHAR(330) NULL
        , Lvl9 NVARCHAR(330) NULL
        , Lvl10 NVARCHAR(330) NULL
        , Lvl11 NVARCHAR(330) NULL
        , Lvl12 NVARCHAR(330) NULL
        , Lvl13 NVARCHAR(330) NULL
        , Lvl14 NVARCHAR(330) NULL
        , Lvl15 NVARCHAR(330) NULL
        , Lvl16 NVARCHAR(330) NULL
        , Lvl17 NVARCHAR(330) NULL
        , Lvl18 NVARCHAR(330) NULL
        , Lvl19 NVARCHAR(330) NULL
        , Lvl20 NVARCHAR(330) NULL
        , KalemAdiLvl1 NVARCHAR(200) NULL
        , KalemAdiLvl2 NVARCHAR(200) NULL
        , KalemAdiLvl3 NVARCHAR(200) NULL
        , KalemAdiLvl4 NVARCHAR(200) NULL
        , KalemAdiLvl5 NVARCHAR(200) NULL
        , KalemAdiLvl6 NVARCHAR(200) NULL
        , KalemAdiLvl7 NVARCHAR(200) NULL
        , KalemAdiLvl8 NVARCHAR(200) NULL
        , KalemAdiLvl9 NVARCHAR(200) NULL
        , KalemAdiLvl10 NVARCHAR(200) NULL
        , KalemAdiLvl11 NVARCHAR(200) NULL
        , KalemAdiLvl12 NVARCHAR(200) NULL
        , KalemAdiLvl13 NVARCHAR(200) NULL
        , KalemAdiLvl14 NVARCHAR(200) NULL
        , KalemAdiLvl15 NVARCHAR(200) NULL
        , KalemAdiLvl16 NVARCHAR(200) NULL
        , KalemAdiLvl17 NVARCHAR(200) NULL
        , KalemAdiLvl18 NVARCHAR(200) NULL
        , KalemAdiLvl19 NVARCHAR(200) NULL
        , KalemAdiLvl20 NVARCHAR(200) NULL
        , UretimNoLvl1 NVARCHAR(200) NULL
        , UretimNoLvl2 NVARCHAR(200) NULL
        , UretimNoLvl3 NVARCHAR(200) NULL
        , UretimNoLvl4 NVARCHAR(200) NULL
        , UretimNoLvl5 NVARCHAR(200) NULL
        , UretimNoLvl6 NVARCHAR(200) NULL
        , UretimNoLvl7 NVARCHAR(200) NULL
        , UretimNoLvl8 NVARCHAR(200) NULL
        , UretimNoLvl9 NVARCHAR(200) NULL
        , UretimNoLvl10 NVARCHAR(200) NULL
        , UretimNoLvl11 NVARCHAR(200) NULL
        , UretimNoLvl12 NVARCHAR(200) NULL
        , UretimNoLvl13 NVARCHAR(200) NULL
        , UretimNoLvl14 NVARCHAR(200) NULL
        , UretimNoLvl15 NVARCHAR(200) NULL
        , UretimNoLvl16 NVARCHAR(200) NULL
        , UretimNoLvl17 NVARCHAR(200) NULL
        , UretimNoLvl18 NVARCHAR(200) NULL
        , UretimNoLvl19 NVARCHAR(200) NULL
        , UretimNoLvl20 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl1 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl2 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl3 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl4 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl5 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl6 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl7 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl8 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl9 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl10 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl11 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl12 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl13 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl14 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl15 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl16 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl17 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl18 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl19 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl20 NVARCHAR(200) NULL
        , TipLvl1 NVARCHAR(2) NULL
        , TipLvl2 NVARCHAR(2) NULL
        , TipLvl3 NVARCHAR(2) NULL
        , TipLvl4 NVARCHAR(2) NULL
        , TipLvl5 NVARCHAR(2) NULL
        , TipLvl6 NVARCHAR(2) NULL
        , TipLvl7 NVARCHAR(2) NULL
        , TipLvl8 NVARCHAR(2) NULL
        , TipLvl9 NVARCHAR(2) NULL
        , TipLvl10 NVARCHAR(2) NULL
        , TipLvl11 NVARCHAR(2) NULL
        , TipLvl12 NVARCHAR(2) NULL
        , TipLvl13 NVARCHAR(2) NULL
        , TipLvl14 NVARCHAR(2) NULL
        , TipLvl15 NVARCHAR(2) NULL
        , TipLvl16 NVARCHAR(2) NULL
        , TipLvl17 NVARCHAR(2) NULL
        , TipLvl18 NVARCHAR(2) NULL
        , TipLvl19 NVARCHAR(2) NULL
        , TipLvl20 NVARCHAR(2) NULL
        , TuketilenMiktarLvl1 FLOAT NULL
        , TuketilenMiktarLvl2 FLOAT NULL
        , TuketilenMiktarLvl3 FLOAT NULL
        , TuketilenMiktarLvl4 FLOAT NULL
        , TuketilenMiktarLvl5 FLOAT NULL
        , TuketilenMiktarLvl6 FLOAT NULL
        , TuketilenMiktarLvl7 FLOAT NULL
        , TuketilenMiktarLvl8 FLOAT NULL
        , TuketilenMiktarLvl9 FLOAT NULL
        , TuketilenMiktarLvl10 FLOAT NULL
        , TuketilenMiktarLvl11 FLOAT NULL
        , TuketilenMiktarLvl12 FLOAT NULL
        , TuketilenMiktarLvl13 FLOAT NULL
        , TuketilenMiktarLvl14 FLOAT NULL
        , TuketilenMiktarLvl15 FLOAT NULL
        , TuketilenMiktarLvl16 FLOAT NULL
        , TuketilenMiktarLvl17 FLOAT NULL
        , TuketilenMiktarLvl18 FLOAT NULL
        , TuketilenMiktarLvl19 FLOAT NULL
        , TuketilenMiktarLvl20 FLOAT NULL
        , UretilenMiktarLvl1 FLOAT NULL
        , UretilenMiktarLvl2 FLOAT NULL
        , UretilenMiktarLvl3 FLOAT NULL
        , UretilenMiktarLvl4 FLOAT NULL
        , UretilenMiktarLvl5 FLOAT NULL
        , UretilenMiktarLvl6 FLOAT NULL
        , UretilenMiktarLvl7 FLOAT NULL
        , UretilenMiktarLvl8 FLOAT NULL
        , UretilenMiktarLvl9 FLOAT NULL
        , UretilenMiktarLvl10 FLOAT NULL
        , UretilenMiktarLvl11 FLOAT NULL
        , UretilenMiktarLvl12 FLOAT NULL
        , UretilenMiktarLvl13 FLOAT NULL
        , UretilenMiktarLvl14 FLOAT NULL
        , UretilenMiktarLvl15 FLOAT NULL
        , UretilenMiktarLvl16 FLOAT NULL
        , UretilenMiktarLvl17 FLOAT NULL
        , UretilenMiktarLvl18 FLOAT NULL
        , UretilenMiktarLvl19 FLOAT NULL
        , UretilenMiktarLvl20 FLOAT NULL
        , SiraLvl1 NVARCHAR(332) NULL
        , SiraLvl2 NVARCHAR(332) NULL
        , SiraLvl3 NVARCHAR(332) NULL
        , SiraLvl4 NVARCHAR(332) NULL
        , SiraLvl5 NVARCHAR(332) NULL
        , SiraLvl6 NVARCHAR(332) NULL
        , SiraLvl7 NVARCHAR(332) NULL
        , SiraLvl8 NVARCHAR(332) NULL
        , SiraLvl9 NVARCHAR(332) NULL
        , SiraLvl10 NVARCHAR(332) NULL
        , SiraLvl11 NVARCHAR(332) NULL
        , SiraLvl12 NVARCHAR(332) NULL
        , SiraLvl13 NVARCHAR(332) NULL
        , SiraLvl14 NVARCHAR(332) NULL
        , SiraLvl15 NVARCHAR(332) NULL
        , SiraLvl16 NVARCHAR(332) NULL
        , SiraLvl17 NVARCHAR(332) NULL
        , SiraLvl18 NVARCHAR(332) NULL
        , SiraLvl19 NVARCHAR(332) NULL
        , SiraLvl20 NVARCHAR(332) NULL
)
AS
BEGIN
    INSERT INTO @R SELECT * FROM rpt.fn_PartiZinciriYil(@ItemCode, @Partiler, NULL);
    RETURN;
END
GO

-- rpt.fn_PartiZinciriYM: kopru tablo. Ayni zincirin her dali (SatirID) icin yolundaki HER YM kalemine bir satir
-- (Lvl2..Lvl20; Lvl1 secilen kalemin kendisi). Power BI'da "YM Kalem" filtresi bununla UretimZinciri'ni suzer
-- (SatirID iliskisi, iki yonlu). Bir dal birden fazla YM'den gectigi icin tek kolonla yapilamaz.
-- SatirID'ler fn_PartiZinciriYil ile ayni: fonksiyon ayni girdiyle ayni sirada dugum uretir (ORDER BY'li INSERT).
-- Etiket bicimi "KALEM::PARTI (OWOR ...)"; kalem kodu '::' oncesi.
CREATE OR ALTER FUNCTION rpt.fn_PartiZinciriYM (@ItemCode NVARCHAR(50), @Partiler NVARCHAR(MAX), @Yil INT)
RETURNS TABLE
AS
RETURN
    SELECT DISTINCT Z.SatirID
        , LEFT(V.Etiket, CHARINDEX(N'::', V.Etiket + N'::') - 1) + N' | ' + ISNULL(V.Ad, N'') AS YMKalem
    FROM rpt.fn_PartiZinciriYil(@ItemCode, @Partiler, @Yil) Z
    CROSS APPLY (VALUES
          (Z.Lvl2, Z.KalemAdiLvl2, Z.TipLvl2),
          (Z.Lvl3, Z.KalemAdiLvl3, Z.TipLvl3),
          (Z.Lvl4, Z.KalemAdiLvl4, Z.TipLvl4),
          (Z.Lvl5, Z.KalemAdiLvl5, Z.TipLvl5),
          (Z.Lvl6, Z.KalemAdiLvl6, Z.TipLvl6),
          (Z.Lvl7, Z.KalemAdiLvl7, Z.TipLvl7),
          (Z.Lvl8, Z.KalemAdiLvl8, Z.TipLvl8),
          (Z.Lvl9, Z.KalemAdiLvl9, Z.TipLvl9),
          (Z.Lvl10, Z.KalemAdiLvl10, Z.TipLvl10),
          (Z.Lvl11, Z.KalemAdiLvl11, Z.TipLvl11),
          (Z.Lvl12, Z.KalemAdiLvl12, Z.TipLvl12),
          (Z.Lvl13, Z.KalemAdiLvl13, Z.TipLvl13),
          (Z.Lvl14, Z.KalemAdiLvl14, Z.TipLvl14),
          (Z.Lvl15, Z.KalemAdiLvl15, Z.TipLvl15),
          (Z.Lvl16, Z.KalemAdiLvl16, Z.TipLvl16),
          (Z.Lvl17, Z.KalemAdiLvl17, Z.TipLvl17),
          (Z.Lvl18, Z.KalemAdiLvl18, Z.TipLvl18),
          (Z.Lvl19, Z.KalemAdiLvl19, Z.TipLvl19),
          (Z.Lvl20, Z.KalemAdiLvl20, Z.TipLvl20)
    ) V (Etiket, Ad, Tip)
    -- Tip zincirdeki konumdan gelir (rpt.UretimParti.Tip): YM = uretilip baska bir uretimde tuketilen parti.
    -- Kullanici karari: M / YM ayrimi kalem kodu ya da grubu ile degil bu tiple yapilir (demontajla geri
    -- kazanilip tekrar kullanilan HM ya da yeniden islenen PVT partisi de YM sayilir).
    WHERE V.Tip = N'YM';
GO

-- rpt.fn_PartiZinciriKok: Matrix'in kaynagi. @YMKalem bos ya da '__TUMU__' ise secilen urunun zinciri
-- (fn_PartiZinciriYil ile ayni). Bir YM secilirse zincir O YM'DEN baslar: secilen urunun zincirinde gecen o YM'nin
-- butun partileri kok (Lvl1) olur, altlari hammaddeye kadar acilir; ust kalemler gorunmez.
-- Partiler etiketten ayristirilmaz (parti no bosluk icerebilir): etiket rpt.UretimParti.Etiket ile birebir eslenir.
-- YM bu zincirde yoksa (kalem degisti, eski YM secimi kaldi) urunun zinciri doner.
CREATE OR ALTER FUNCTION rpt.fn_PartiZinciriKok (@ItemCode NVARCHAR(50), @Partiler NVARCHAR(MAX), @Yil INT, @YMKalem NVARCHAR(300))
RETURNS @R TABLE (
          SatirID INT NOT NULL PRIMARY KEY
        , SecilenItemCode NVARCHAR(50) NULL
        , SecilenDistNumber NVARCHAR(36) NULL
        , Derinlik INT NOT NULL
        , Tekrar BIT NOT NULL
        , KesildiMi BIT NOT NULL
        , KokenBelgeTuru NVARCHAR(60) NULL
        , KokenBelgeNo INT NULL
        , KokenTedarikci NVARCHAR(100) NULL
        , KokenTarih DATE NULL
        -- Yaprak: bu satirin (dalin) ucundaki parti. Hammaddeler tablosu zinciri acmadan bunu listeler.
        , YaprakItemCode NVARCHAR(50) NULL
        , YaprakDistNumber NVARCHAR(36) NULL
        , YaprakItemName NVARCHAR(200) NULL
        , YaprakTip NVARCHAR(2) NULL
        -- Yapragi TUKETEN uretim emri (dalda bir ust partiyi ureten OWOR) ve o emrin olcu kontrol formu.
        -- Hammadde formlari SAP partisine baglanamiyor (formdaki parti no farkli numaralama); uretim emri
        -- formlari ise emrin urunune yazilir. Hammaddeler tablosundan forma gitmek bunu kullanir.
        , TuketenUretimNo NVARCHAR(200) NULL
        , TuketenOlcuKontrolNo NVARCHAR(200) NULL
        , Lvl1 NVARCHAR(330) NULL
        , Lvl2 NVARCHAR(330) NULL
        , Lvl3 NVARCHAR(330) NULL
        , Lvl4 NVARCHAR(330) NULL
        , Lvl5 NVARCHAR(330) NULL
        , Lvl6 NVARCHAR(330) NULL
        , Lvl7 NVARCHAR(330) NULL
        , Lvl8 NVARCHAR(330) NULL
        , Lvl9 NVARCHAR(330) NULL
        , Lvl10 NVARCHAR(330) NULL
        , Lvl11 NVARCHAR(330) NULL
        , Lvl12 NVARCHAR(330) NULL
        , Lvl13 NVARCHAR(330) NULL
        , Lvl14 NVARCHAR(330) NULL
        , Lvl15 NVARCHAR(330) NULL
        , Lvl16 NVARCHAR(330) NULL
        , Lvl17 NVARCHAR(330) NULL
        , Lvl18 NVARCHAR(330) NULL
        , Lvl19 NVARCHAR(330) NULL
        , Lvl20 NVARCHAR(330) NULL
        , KalemAdiLvl1 NVARCHAR(200) NULL
        , KalemAdiLvl2 NVARCHAR(200) NULL
        , KalemAdiLvl3 NVARCHAR(200) NULL
        , KalemAdiLvl4 NVARCHAR(200) NULL
        , KalemAdiLvl5 NVARCHAR(200) NULL
        , KalemAdiLvl6 NVARCHAR(200) NULL
        , KalemAdiLvl7 NVARCHAR(200) NULL
        , KalemAdiLvl8 NVARCHAR(200) NULL
        , KalemAdiLvl9 NVARCHAR(200) NULL
        , KalemAdiLvl10 NVARCHAR(200) NULL
        , KalemAdiLvl11 NVARCHAR(200) NULL
        , KalemAdiLvl12 NVARCHAR(200) NULL
        , KalemAdiLvl13 NVARCHAR(200) NULL
        , KalemAdiLvl14 NVARCHAR(200) NULL
        , KalemAdiLvl15 NVARCHAR(200) NULL
        , KalemAdiLvl16 NVARCHAR(200) NULL
        , KalemAdiLvl17 NVARCHAR(200) NULL
        , KalemAdiLvl18 NVARCHAR(200) NULL
        , KalemAdiLvl19 NVARCHAR(200) NULL
        , KalemAdiLvl20 NVARCHAR(200) NULL
        , UretimNoLvl1 NVARCHAR(200) NULL
        , UretimNoLvl2 NVARCHAR(200) NULL
        , UretimNoLvl3 NVARCHAR(200) NULL
        , UretimNoLvl4 NVARCHAR(200) NULL
        , UretimNoLvl5 NVARCHAR(200) NULL
        , UretimNoLvl6 NVARCHAR(200) NULL
        , UretimNoLvl7 NVARCHAR(200) NULL
        , UretimNoLvl8 NVARCHAR(200) NULL
        , UretimNoLvl9 NVARCHAR(200) NULL
        , UretimNoLvl10 NVARCHAR(200) NULL
        , UretimNoLvl11 NVARCHAR(200) NULL
        , UretimNoLvl12 NVARCHAR(200) NULL
        , UretimNoLvl13 NVARCHAR(200) NULL
        , UretimNoLvl14 NVARCHAR(200) NULL
        , UretimNoLvl15 NVARCHAR(200) NULL
        , UretimNoLvl16 NVARCHAR(200) NULL
        , UretimNoLvl17 NVARCHAR(200) NULL
        , UretimNoLvl18 NVARCHAR(200) NULL
        , UretimNoLvl19 NVARCHAR(200) NULL
        , UretimNoLvl20 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl1 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl2 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl3 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl4 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl5 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl6 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl7 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl8 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl9 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl10 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl11 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl12 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl13 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl14 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl15 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl16 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl17 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl18 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl19 NVARCHAR(200) NULL
        , OlcuKontrolNoLvl20 NVARCHAR(200) NULL
        , TipLvl1 NVARCHAR(2) NULL
        , TipLvl2 NVARCHAR(2) NULL
        , TipLvl3 NVARCHAR(2) NULL
        , TipLvl4 NVARCHAR(2) NULL
        , TipLvl5 NVARCHAR(2) NULL
        , TipLvl6 NVARCHAR(2) NULL
        , TipLvl7 NVARCHAR(2) NULL
        , TipLvl8 NVARCHAR(2) NULL
        , TipLvl9 NVARCHAR(2) NULL
        , TipLvl10 NVARCHAR(2) NULL
        , TipLvl11 NVARCHAR(2) NULL
        , TipLvl12 NVARCHAR(2) NULL
        , TipLvl13 NVARCHAR(2) NULL
        , TipLvl14 NVARCHAR(2) NULL
        , TipLvl15 NVARCHAR(2) NULL
        , TipLvl16 NVARCHAR(2) NULL
        , TipLvl17 NVARCHAR(2) NULL
        , TipLvl18 NVARCHAR(2) NULL
        , TipLvl19 NVARCHAR(2) NULL
        , TipLvl20 NVARCHAR(2) NULL
        , TuketilenMiktarLvl1 FLOAT NULL
        , TuketilenMiktarLvl2 FLOAT NULL
        , TuketilenMiktarLvl3 FLOAT NULL
        , TuketilenMiktarLvl4 FLOAT NULL
        , TuketilenMiktarLvl5 FLOAT NULL
        , TuketilenMiktarLvl6 FLOAT NULL
        , TuketilenMiktarLvl7 FLOAT NULL
        , TuketilenMiktarLvl8 FLOAT NULL
        , TuketilenMiktarLvl9 FLOAT NULL
        , TuketilenMiktarLvl10 FLOAT NULL
        , TuketilenMiktarLvl11 FLOAT NULL
        , TuketilenMiktarLvl12 FLOAT NULL
        , TuketilenMiktarLvl13 FLOAT NULL
        , TuketilenMiktarLvl14 FLOAT NULL
        , TuketilenMiktarLvl15 FLOAT NULL
        , TuketilenMiktarLvl16 FLOAT NULL
        , TuketilenMiktarLvl17 FLOAT NULL
        , TuketilenMiktarLvl18 FLOAT NULL
        , TuketilenMiktarLvl19 FLOAT NULL
        , TuketilenMiktarLvl20 FLOAT NULL
        , UretilenMiktarLvl1 FLOAT NULL
        , UretilenMiktarLvl2 FLOAT NULL
        , UretilenMiktarLvl3 FLOAT NULL
        , UretilenMiktarLvl4 FLOAT NULL
        , UretilenMiktarLvl5 FLOAT NULL
        , UretilenMiktarLvl6 FLOAT NULL
        , UretilenMiktarLvl7 FLOAT NULL
        , UretilenMiktarLvl8 FLOAT NULL
        , UretilenMiktarLvl9 FLOAT NULL
        , UretilenMiktarLvl10 FLOAT NULL
        , UretilenMiktarLvl11 FLOAT NULL
        , UretilenMiktarLvl12 FLOAT NULL
        , UretilenMiktarLvl13 FLOAT NULL
        , UretilenMiktarLvl14 FLOAT NULL
        , UretilenMiktarLvl15 FLOAT NULL
        , UretilenMiktarLvl16 FLOAT NULL
        , UretilenMiktarLvl17 FLOAT NULL
        , UretilenMiktarLvl18 FLOAT NULL
        , UretilenMiktarLvl19 FLOAT NULL
        , UretilenMiktarLvl20 FLOAT NULL
        , SiraLvl1 NVARCHAR(332) NULL
        , SiraLvl2 NVARCHAR(332) NULL
        , SiraLvl3 NVARCHAR(332) NULL
        , SiraLvl4 NVARCHAR(332) NULL
        , SiraLvl5 NVARCHAR(332) NULL
        , SiraLvl6 NVARCHAR(332) NULL
        , SiraLvl7 NVARCHAR(332) NULL
        , SiraLvl8 NVARCHAR(332) NULL
        , SiraLvl9 NVARCHAR(332) NULL
        , SiraLvl10 NVARCHAR(332) NULL
        , SiraLvl11 NVARCHAR(332) NULL
        , SiraLvl12 NVARCHAR(332) NULL
        , SiraLvl13 NVARCHAR(332) NULL
        , SiraLvl14 NVARCHAR(332) NULL
        , SiraLvl15 NVARCHAR(332) NULL
        , SiraLvl16 NVARCHAR(332) NULL
        , SiraLvl17 NVARCHAR(332) NULL
        , SiraLvl18 NVARCHAR(332) NULL
        , SiraLvl19 NVARCHAR(332) NULL
        , SiraLvl20 NVARCHAR(332) NULL
)
AS
BEGIN
    DECLARE @YM NVARCHAR(50) = LTRIM(RTRIM(CASE WHEN CHARINDEX(N' | ', @YMKalem) > 0 THEN LEFT(@YMKalem, CHARINDEX(N' | ', @YMKalem) - 1) ELSE @YMKalem END));
    IF NULLIF(@YM, N'') IS NOT NULL AND @YM <> N'__TUMU__'
    BEGIN
        DECLARE @YMPartiler NVARCHAR(MAX);
        SELECT @YMPartiler = STRING_AGG(CAST(P.DistNumber AS NVARCHAR(MAX)), N'|')
        FROM rpt.UretimParti P
        WHERE P.ItemCode = @YM
          AND P.Etiket IN (
              SELECT REPLACE(V.Etiket, NCHAR(32) + NCHAR(8635), N'')     -- tekrar isareti (bosluk + â†») atilir
              FROM rpt.fn_PartiZinciriYil(@ItemCode, @Partiler, @Yil) Z
              CROSS APPLY (VALUES
                  (Z.Lvl2),
                  (Z.Lvl3),
                  (Z.Lvl4),
                  (Z.Lvl5),
                  (Z.Lvl6),
                  (Z.Lvl7),
                  (Z.Lvl8),
                  (Z.Lvl9),
                  (Z.Lvl10),
                  (Z.Lvl11),
                  (Z.Lvl12),
                  (Z.Lvl13),
                  (Z.Lvl14),
                  (Z.Lvl15),
                  (Z.Lvl16),
                  (Z.Lvl17),
                  (Z.Lvl18),
                  (Z.Lvl19),
                  (Z.Lvl20)
              ) V (Etiket)
              WHERE V.Etiket IS NOT NULL);
        IF @YMPartiler IS NOT NULL
        BEGIN
            INSERT INTO @R SELECT * FROM rpt.fn_PartiZinciriYil(@YM, @YMPartiler, NULL);
            RETURN;
        END
    END
    INSERT INTO @R SELECT * FROM rpt.fn_PartiZinciriYil(@ItemCode, @Partiler, @Yil);
    RETURN;
END
GO