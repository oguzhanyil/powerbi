-- rpt.UretimParti: zincirde gorunen her parti (dugum) icin tek satir ozellik tablosu.
-- OlcuKontrolNo: uretilen partide uretim siparisi formu, hammaddede (eslesebiliyorsa) mal girisi formu.
-- Tip: H = hic uretilmemis (hammadde), M = uretilmis ama baska uretime girmemis, YM = uretilmis ve tuketilmis.
-- Koken* alanlari sadece H partiler icin dolu (ilk stok giris hareketi: satin alma faturasi / mal girisi vb.).
-- rpt.UretimKenar_Yenile tarafindan tazelenir.
IF OBJECT_ID('rpt.UretimParti','U') IS NULL
BEGIN
    CREATE TABLE rpt.UretimParti (
          ItemCode          NVARCHAR(50)    NOT NULL
        , DistNumber        NVARCHAR(36)    NOT NULL
        , ItemName          NVARCHAR(200)   NULL
        , TakipTipi         VARCHAR(1)      NULL
        , Tip               NVARCHAR(2)     NOT NULL
        , TuketilenMiktar   NUMERIC(38,6)   NULL
        , UretilenMiktar    NUMERIC(38,6)   NULL
        , UretenOwor        NVARCHAR(200)   NULL     -- partiyi ureten OWOR DocNum'lari (birden fazlaysa virgullu)
        , Etiket            NVARCHAR(320)   NOT NULL -- Matrix'te gorunen metin: ItemCode::DistNumber (OWOR n)
        , KokenBelgeTuru    NVARCHAR(60)    NULL
        , KokenBelgeNo      INT             NULL
        , KokenTedarikci    NVARCHAR(100)   NULL
        , KokenTarih        DATE            NULL
        , OlcuKontrolNo     NVARCHAR(200)   NULL     -- [@HS_MSRMNTCONTFORM].DocEntry (bu partiyi ureten OWOR + parti)
        , CONSTRAINT PK_rpt_UretimParti PRIMARY KEY CLUSTERED (ItemCode, DistNumber)
    );
END
GO

-- Sonradan eklenen kolonlar (tablo onceki bir surumle kurulduysa)
IF COL_LENGTH('rpt.UretimParti', 'OlcuKontrolNo') IS NULL
    ALTER TABLE rpt.UretimParti ADD OlcuKontrolNo NVARCHAR(200) NULL;
GO
-- UretimTarihi: partiyi ureten OWOR'larin en son PostDate'i (hammaddede bos). rpt.fn_PartiZinciri
-- "parti secilmezse en yeni parti" kuralinda kullanir (alfabetik DistNumber 'YOK', 'numune' gibi
-- yer tutuculari seciyordu).
IF COL_LENGTH('rpt.UretimParti', 'UretimTarihi') IS NULL
    ALTER TABLE rpt.UretimParti ADD UretimTarihi DATE NULL;
GO
-- OlusturmaTarihi: partinin SAP'de olusturuldugu tarih (OBTN/OSRN.CreateDate). Rapordaki Yil secimi
-- ve "en yeni parti" kurali bunu kullanir.
IF COL_LENGTH('rpt.UretimParti', 'OlusturmaTarihi') IS NULL
    ALTER TABLE rpt.UretimParti ADD OlusturmaTarihi DATE NULL;
GO
