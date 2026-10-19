-- rpt.UretimKenar: rpt.HS_URETIM_PARTI_KENARLARI view'inin kalici kopyasi.
-- Zincir fonksiyonu (rpt.fn_PartiZinciri) her secimde view'i yeniden hesaplamasin diye burada tutulur;
-- rpt.UretimKenar_Yenile tarafindan (SQL Agent job, 15 dk) tazelenir.
IF OBJECT_ID('rpt.UretimKenar','U') IS NULL
BEGIN
    CREATE TABLE rpt.UretimKenar (
          ParentItemCode    NVARCHAR(50)    NOT NULL
        , ParentDistNumber  NVARCHAR(36)    NOT NULL
        , OwrDocEntry       INT             NOT NULL
        , OwrDocNum         INT             NOT NULL
        , OwrPostDate       DATETIME        NULL
        , OwrType           CHAR(1)         NULL
        , TuketilenMiktar   NUMERIC(38,6)   NULL
        , ChildItemCode     NVARCHAR(50)    NOT NULL
        , ChildDistNumber   NVARCHAR(36)    NOT NULL
        , UretilenMiktar    NUMERIC(38,6)   NULL
    );
    -- Zincir geriye (urunden hammaddeye) kuruldugu icin arama hep Child uzerinden.
    CREATE CLUSTERED INDEX CX_rpt_UretimKenar_Child ON rpt.UretimKenar (ChildItemCode, ChildDistNumber, OwrDocEntry);
    CREATE NONCLUSTERED INDEX IX_rpt_UretimKenar_Parent ON rpt.UretimKenar (ParentItemCode, ParentDistNumber) INCLUDE (OwrDocEntry, TuketilenMiktar);
END
GO
