-- rpt.KodMetin: Olcu Kontrol Formu ekranindaki kodlu alanlarin metin karsiliklari.
-- Bu degerler SAP'de (UFD1) degil ekranin kendi kodunda tanimli; buradan yonetilir.
-- Karsiligi olmayan kod raporda kodun kendisiyle gorunur. Yeni/duzeltilen karsiliklar
-- sql/data/rpt.KodMetin_Doldur.sql'e eklenir (mevcut satirlarin Metin'i elle de guncellenebilir).
IF OBJECT_ID('rpt.KodMetin','U') IS NULL
    CREATE TABLE rpt.KodMetin (
          Alan  NVARCHAR(30)  NOT NULL     -- ornek: U_Status, U_Accept, U_Entrance, U_AcpReason, U_KR
        , Kod   NVARCHAR(20)  NOT NULL
        , Metin NVARCHAR(200) NOT NULL
        , CONSTRAINT PK_rpt_KodMetin PRIMARY KEY (Alan, Kod)
    );
GO
