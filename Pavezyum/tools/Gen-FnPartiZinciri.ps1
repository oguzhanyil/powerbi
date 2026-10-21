param([Parameter(Mandatory)][string]$OutFile, [int]$MaxLvl = 20)
# Kullanim: .\tools\Gen-FnPartiZinciri.ps1 -OutFile .\sql\functions\rpt.fn_PartiZinciri.sql [-MaxLvl 20]
# Fonksiyonu elle DEGIL bu script uzerinden degistirin; sonra uretilen .sql dosyasini commit edin.
# rpt.fn_PartiZinciri SQL'ini uretir (Lvl1..LvlN tekrarli kolonlar elle yazilmasin diye).
$L = 1..$MaxLvl
$attrs = @(
    @{p='Lvl';               t='NVARCHAR(330)'; e='D.Etiket + CASE WHEN N.Tekrar = 1 THEN NCHAR(32) + NCHAR(8635) ELSE N'''' END'},
    @{p='KalemAdiLvl';       t='NVARCHAR(200)'; e='D.ItemName'},
    @{p='UretimNoLvl';       t='NVARCHAR(200)'; e='D.UretenOwor'},
    @{p='OlcuKontrolNoLvl';  t='NVARCHAR(200)'; e='D.OlcuKontrolNo'},
    @{p='TipLvl';            t='NVARCHAR(2)';   e='D.Tip'},
    @{p='TuketilenMiktarLvl';t='FLOAT';         e='CAST(D.TuketilenMiktar AS FLOAT)'},
    @{p='UretilenMiktarLvl'; t='FLOAT';         e='CAST(D.UretilenMiktar AS FLOAT)'}
)
$colDefs = foreach ($a in $attrs) { ($L | % { "        , $($a.p)$_ $($a.t) NULL" }) -join "`n" }
$colList = foreach ($a in $attrs) { ($L | % { "$($a.p)$_" }) -join ', ' }
$pivot   = foreach ($a in $attrs) { ($L | % { "        , MAX(CASE WHEN N.Lvl = $_ THEN $($a.e) END)" }) -join "`n" }

$returns = @"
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
$($colDefs -join "`n")
)
"@

$sql = @"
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
-- Cikti: agacin her YAPRAGI icin bir satir; Lvl1..Lvl$MaxLvl yapragin yolu (Lvl1 = secilen parti), *Lvl<k>
-- kolonlari o yoldaki k. dugumun ozellikleri (Power BI'da ISINSCOPE olculeri bunlari okur).
-- Kaynak tablolar: rpt.UretimKenar, rpt.UretimParti (rpt.UretimKenar_Yenile ile tazelenir).
CREATE OR ALTER FUNCTION rpt.fn_PartiZinciriYil (@ItemCode NVARCHAR(50), @Partiler NVARCHAR(MAX), @Yil INT)
$returns
AS
BEGIN
    DECLARE @MaxLvl INT = $MaxLvl;
    DECLARE @PartiYok BIT = CASE WHEN NULLIF(@Partiler, N'') IS NULL OR @Partiler = N'__TUMU__' THEN 1 ELSE 0 END;
    DECLARE @MaxDugum INT = 200000;   -- tek secimde ust sinir (DirectQuery'yi korumak icin)
    DECLARE @MaxParti INT = 1;        -- parti secilmeden sadece kalem secilirse en yeni parti (10 parti ~20 sn suruyordu)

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
    SELECT TOP (@MaxParti) 0, 1, P.ItemCode, P.DistNumber, 1
    FROM rpt.UretimParti P
    WHERE P.ItemCode = @ItemCode
      -- Yil: partinin SAP parti tablosundaki olusturma tarihi (OBTN/OSRN.CreateDate -> rpt.UretimParti.OlusturmaTarihi).
      AND (   (@PartiYok = 1 AND (@Yil IS NULL OR YEAR(P.OlusturmaTarihi) = @Yil))
           OR (@PartiYok = 0 AND P.DistNumber IN (SELECT LTRIM(RTRIM(value)) FROM STRING_SPLIT(@Partiler, N'|'))))
    ORDER BY CASE WHEN P.Tip = N'H' THEN 1 ELSE 0 END, P.OlusturmaTarihi DESC, P.DistNumber DESC;

    -- Secili parti(ler) bu kaleme ait degilse (raporda kalem degisti, parti slicer'inda eski secim
    -- kaldi) ya da kalemin secilen yilda partisi yoksa, bos zincir yerine kalemin en yeni partisi.
    IF NOT EXISTS (SELECT 1 FROM @N)
        INSERT INTO @N (SeedID, Lvl, ItemCode, DistNumber, Acilacak)
        SELECT TOP (1) 0, 1, P.ItemCode, P.DistNumber, 1
        FROM rpt.UretimParti P
        WHERE P.ItemCode = @ItemCode
        ORDER BY CASE WHEN P.Tip = N'H' THEN 1 ELSE 0 END, P.OlusturmaTarihi DESC, P.DistNumber DESC;

    UPDATE @N SET SeedID = NodeID;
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
                    YaprakItemCode, YaprakDistNumber, YaprakItemName, YaprakTip,
                    $($colList -join ",`n                    "))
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
$($pivot -join "`n")
    FROM Ata A
    JOIN @N N ON N.NodeID = A.NodeID
    JOIN rpt.UretimParti D ON D.ItemCode = N.ItemCode AND D.DistNumber = N.DistNumber
    GROUP BY A.LeafID;

    RETURN;
END
GO

-- rpt.fn_PartiZinciri: geriye uyumlu iki parametreli cagri (yil filtresi yok). Yayindaki rapor
-- yil parametreli surume (rpt.fn_PartiZinciriYil) gecene kadar calismaya devam etsin diye tutulur.
CREATE OR ALTER FUNCTION rpt.fn_PartiZinciri (@ItemCode NVARCHAR(50), @Partiler NVARCHAR(MAX))
$returns
AS
BEGIN
    INSERT INTO @R SELECT * FROM rpt.fn_PartiZinciriYil(@ItemCode, @Partiler, NULL);
    RETURN;
END
GO
"@
[IO.File]::WriteAllText($OutFile, ($sql -replace "`r`n", "`n"), (New-Object Text.UTF8Encoding($false)))
"ok: $OutFile"
