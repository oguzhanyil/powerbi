/* =====================================================================================
   Demo: Satis Firsatlari modulu icin SAHTE veri, gercek SAP B1 tablolarinda
   (OOST asamalar, OOSR kaynaklar, OOIR sektorler, OOPR firsat basligi, OPR1 asama satirlari).

   Calistir (depo kokunden, maskele.sql'den SONRA):
     sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -f 65001 -d DEMO_FIRMA1 -i Demo/sql/sahte-firsatlar.sql
   -f 65001 SART: dosya UTF-8, verilmezse Turkce harfler bozuk yazilir.

   Neden sahte: kaynak firmalarda bu modul kullanilmiyor (tablolar bos). Rapor ayni sorgularla canli
   SAP B1'de calissin diye veri SAP'nin kendi tablo/kolon adlarina yazilir.
   DIKKAT: kolon adlari SAP B1 standardina gore yazildi, canli semayla karsilastirilmadi
   (canlida tablolar bos oldugu icin veri yok; sema dogrulamasi ayrica yapilmali).

   Kurallar (deterministik: HASHBYTES ile uretilen sayilar, betik her calistirmada ayni veriyi uretir):
     - Kazanilan (W): iptal edilmemis HER satis siparisi bir firsattan gelir. Muhatap, satis elemani, tutar
       (KDV haric) ve kapanis tarihi siparisten; acilis 20-119 gun once; son asama satiri siparise bagli
       (OPR1.ObjType = 17, DocNumber = siparis no). Siparisin satis elemani yoksa (-1) rastgele eleman atanir.
     - Kaybedilen (L): 300 firsat; rastgele musteri ve eleman; tutar gercek siparis dagilimindan
       (30 M ustu tavanlanir, x0,5-1,5); son asama 1-4; kapanis acilistan 15-119 gun sonra.
     - Acik (O): 140 firsat; acilis 01.06.2025'ten itibaren; beklenen kapanis son siparis tarihinden
       10-159 gun sonra; asama 1-5; agirlikli tutar = tutar x asama kapanis yuzdesi.
   Betik tekrar calistirilabilir: once bu tablolarin icerigini siler.
   ===================================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT ON;

/* ---------------------------------------------------------------- tablolar (yoksa) */
IF OBJECT_ID('dbo.OOST') IS NULL CREATE TABLE dbo.OOST (
  Num int NOT NULL PRIMARY KEY, Descript nvarchar(30) NULL, CloPrcnt numeric(19,6) NULL, StepId int NULL,
  Canceled char(1) NULL, SalesStage char(1) NULL);
IF OBJECT_ID('dbo.OOSR') IS NULL CREATE TABLE dbo.OOSR (Num int NOT NULL PRIMARY KEY, Descript nvarchar(30) NULL);
IF OBJECT_ID('dbo.OOIR') IS NULL CREATE TABLE dbo.OOIR (IndCode int NOT NULL PRIMARY KEY, IndName nvarchar(30) NULL, IndDesc nvarchar(60) NULL);
IF OBJECT_ID('dbo.OOPR') IS NULL CREATE TABLE dbo.OOPR (
  OpprId int NOT NULL PRIMARY KEY, Name nvarchar(100) NULL, CardCode nvarchar(15) NULL, SlpCode int NULL,
  OpenDate datetime NULL, PredDate datetime NULL, CloseDate datetime NULL,
  MaxSumLoc numeric(19,6) NULL, MaxSumSys numeric(19,6) NULL, WtSumLoc numeric(19,6) NULL, WtSumSys numeric(19,6) NULL,
  CloPrcnt numeric(19,6) NULL, Status char(1) NULL, StepLast int NULL, Source int NULL, Industry int NULL, Memo nvarchar(max) NULL);
IF OBJECT_ID('dbo.OPR1') IS NULL CREATE TABLE dbo.OPR1 (
  OpprId int NOT NULL, Line int NOT NULL, SlpCode int NULL, OpenDate datetime NULL, CloseDate datetime NULL,
  Step_Id int NULL, ClosePrcnt numeric(19,6) NULL, MaxSumLoc numeric(19,6) NULL, MaxSumSys numeric(19,6) NULL,
  WtSumLoc numeric(19,6) NULL, WtSumSys numeric(19,6) NULL, ObjType nvarchar(20) NULL, DocNumber int NULL, Status char(1) NULL,
  PRIMARY KEY (OpprId, Line));

BEGIN TRAN;
DELETE dbo.OPR1; DELETE dbo.OOPR; DELETE dbo.OOST; DELETE dbo.OOSR; DELETE dbo.OOIR;

/* ---------------------------------------------------------------- tanimlar */
INSERT dbo.OOST (Num, Descript, CloPrcnt, StepId, Canceled, SalesStage) VALUES
  (1, N'İlk görüşme', 10, 1, 'N', 'Y'), (2, N'İhtiyaç analizi', 25, 2, 'N', 'Y'), (3, N'Teklif', 50, 3, 'N', 'Y'),
  (4, N'Pazarlık', 75, 4, 'N', 'Y'), (5, N'Sipariş', 90, 5, 'N', 'Y');
INSERT dbo.OOSR (Num, Descript) VALUES
  (1, N'Web sitesi'), (2, N'Fuar'), (3, N'Referans'), (4, N'Bayi'), (5, N'Mevcut müşteri'), (6, N'Soğuk arama');
INSERT dbo.OOIR (IndCode, IndName, IndDesc) VALUES
  (1, N'Makine', N'Makine imalatı'), (2, N'İnşaat', N'İnşaat ve yapı'), (3, N'Otomotiv', N'Otomotiv yan sanayi'),
  (4, N'Enerji', N'Enerji ve altyapı'), (5, N'Gıda', N'Gıda üretimi'), (6, N'Mobilya', N'Mobilya ve dekorasyon');

/* ---------------------------------------------------------------- yardimci listeler (0'dan numarali) */
DECLARE @Slp TABLE (i int PRIMARY KEY, SlpCode int);
INSERT @Slp SELECT ROW_NUMBER() OVER (ORDER BY SlpCode) - 1, SlpCode FROM dbo.OSLP WHERE SlpCode > 0;
DECLARE @nSlp int = (SELECT COUNT(*) FROM @Slp);

DECLARE @Mus TABLE (i int PRIMARY KEY, CardCode nvarchar(15));
INSERT @Mus SELECT ROW_NUMBER() OVER (ORDER BY CardCode) - 1, CardCode FROM dbo.OCRD WHERE CardType = 'C';
DECLARE @nMus int = (SELECT COUNT(*) FROM @Mus);

DECLARE @Grp TABLE (i int PRIMARY KEY, Ad nvarchar(100));
INSERT @Grp SELECT ROW_NUMBER() OVER (ORDER BY ItmsGrpCod) - 1, ItmsGrpNam FROM dbo.OITB;
DECLARE @nGrp int = (SELECT COUNT(*) FROM @Grp);

DECLARE @Sip TABLE (i int PRIMARY KEY, DocNum int, DocDate date, CardCode nvarchar(15), SlpCode int, NetLoc numeric(19,6), NetSys numeric(19,6));
INSERT @Sip SELECT ROW_NUMBER() OVER (ORDER BY DocEntry) - 1, DocNum, CAST(DocDate AS date), CardCode, SlpCode, DocTotal - VatSum, DocTotalSy - VatSumSy
FROM dbo.ORDR WHERE CANCELED = 'N';
DECLARE @nSip int = (SELECT COUNT(*) FROM @Sip);
DECLARE @Son date = (SELECT MAX(DocDate) FROM @Sip);   -- verinin "bugunu": son siparis tarihi

DECLARE @Sayi TABLE (n int PRIMARY KEY);
INSERT @Sayi SELECT TOP (300) ROW_NUMBER() OVER (ORDER BY (SELECT 1)) - 1 FROM sys.all_objects;

/* R: deterministik 0..9999 sayilar. CHECKSUM(HASHBYTES(...)) ayni metin icin hep ayni sonucu verir. */

/* ---------------------------------------------------------------- 1) Kazanilan: her siparis */
INSERT dbo.OOPR (OpprId, Name, CardCode, SlpCode, OpenDate, PredDate, CloseDate, MaxSumLoc, MaxSumSys, WtSumLoc, WtSumSys, CloPrcnt, Status, StepLast, Source, Industry)
SELECT 1 + S.i, CONCAT(G.Ad, N' tedariki'), S.CardCode,
       CASE WHEN S.SlpCode > 0 THEN S.SlpCode ELSE SL.SlpCode END,
       DATEADD(day, -(20 + R.r2 % 100), S.DocDate), DATEADD(day, (R.r3 % 31) - 15, S.DocDate), S.DocDate,
       S.NetLoc, S.NetSys, S.NetLoc, S.NetSys, 100, 'W', 5, 1 + R.r4 % 6, 1 + R.r5 % 6
FROM @Sip S
CROSS APPLY (SELECT
    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'W1-', S.i)))) % 10000 AS r1, ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'W2-', S.i)))) % 10000 AS r2,
    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'W3-', S.i)))) % 10000 AS r3, ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'W4-', S.i)))) % 10000 AS r4,
    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'W5-', S.i)))) % 10000 AS r5, ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'W6-', S.i)))) % 10000 AS r6) R
JOIN @Slp SL ON SL.i = R.r1 % @nSlp
JOIN @Grp G ON G.i = R.r6 % @nGrp;

/* ---------------------------------------------------------------- 2) Kaybedilen (300) ve 3) Acik (140) */
INSERT dbo.OOPR (OpprId, Name, CardCode, SlpCode, OpenDate, PredDate, CloseDate, MaxSumLoc, MaxSumSys, WtSumLoc, WtSumSys, CloPrcnt, Status, StepLast, Source, Industry)
SELECT CASE WHEN X.Acik = 1 THEN 2000 ELSE 1000 END + N.n,
       CONCAT(G.Ad, N' tedariki'), M.CardCode, SL.SlpCode,
       T.Acilis,
       CASE WHEN X.Acik = 1 THEN DATEADD(day, 10 + R.r8 % 150, @Son) ELSE DATEADD(day, 30 + R.r8 % 60, T.Acilis) END,
       CASE WHEN X.Acik = 1 THEN NULL ELSE T.Kapanis END,
       A.Tutar, A.Tutar / K.Kur,
       CASE WHEN X.Acik = 1 THEN A.Tutar * ST.CloPrcnt / 100 ELSE 0 END,
       CASE WHEN X.Acik = 1 THEN A.Tutar / K.Kur * ST.CloPrcnt / 100 ELSE 0 END,
       CASE WHEN X.Acik = 1 THEN ST.CloPrcnt ELSE 0 END,
       CASE WHEN X.Acik = 1 THEN 'O' ELSE 'L' END,
       X.Asama, 1 + R.r4 % 6, 1 + R.r5 % 6
FROM @Sayi N
CROSS JOIN (VALUES (0), (1)) AS D(Acik)
CROSS APPLY (SELECT
    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(D.Acik, N'-1-', N.n)))) % 10000 AS r1, ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(D.Acik, N'-2-', N.n)))) % 10000 AS r2,
    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(D.Acik, N'-3-', N.n)))) % 10000 AS r3, ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(D.Acik, N'-4-', N.n)))) % 10000 AS r4,
    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(D.Acik, N'-5-', N.n)))) % 10000 AS r5, ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(D.Acik, N'-6-', N.n)))) % 10000 AS r6,
    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(D.Acik, N'-7-', N.n)))) % 10000 AS r7, ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(D.Acik, N'-8-', N.n)))) % 10000 AS r8,
    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(D.Acik, N'-9-', N.n)))) % 10000 AS r9) R
CROSS APPLY (SELECT D.Acik AS Acik, CASE WHEN D.Acik = 1 THEN 1 + R.r7 % 5 ELSE 1 + R.r7 % 4 END AS Asama) X
JOIN @Mus M ON M.i = R.r1 % @nMus
JOIN @Slp SL ON SL.i = R.r2 % @nSlp
JOIN @Grp G ON G.i = R.r6 % @nGrp
JOIN dbo.OOST ST ON ST.Num = X.Asama
CROSS APPLY (SELECT
    CASE WHEN X.Acik = 1 THEN DATEADD(day, R.r3 % 150, CAST('2025-06-01' AS date)) ELSE DATEADD(day, R.r3 % 600, CAST('2024-01-15' AS date)) END AS Acilis0) T0
CROSS APPLY (SELECT
    CASE WHEN T0.Acilis0 > @Son THEN @Son ELSE T0.Acilis0 END AS Acilis,
    CASE WHEN DATEADD(day, 15 + R.r8 % 105, T0.Acilis0) > @Son THEN @Son ELSE DATEADD(day, 15 + R.r8 % 105, T0.Acilis0) END AS Kapanis) T
CROSS APPLY (SELECT CAST(CASE WHEN S.NetLoc > 30000000 THEN 30000000 ELSE S.NetLoc END * (0.5 + (R.r9 % 101) / 100.0) AS numeric(19,2)) AS Tutar
             FROM @Sip S WHERE S.i = (R.r9 * 7 + R.r1) % @nSip) A
CROSS APPLY (SELECT ISNULL((SELECT TOP 1 Rate FROM dbo.ORTT WHERE Currency = 'EUR' AND RateDate <= T.Acilis ORDER BY RateDate DESC), 1) AS Kur) K
WHERE N.n < CASE WHEN D.Acik = 1 THEN 140 ELSE 300 END;

/* ---------------------------------------------------------------- OPR1: her firsatin 1..son asama satirlari */
-- Asamalar acilis ile kapanis (acik firsatta son siparis tarihi) arasina esit araliklarla yayilir.
INSERT dbo.OPR1 (OpprId, Line, SlpCode, OpenDate, CloseDate, Step_Id, ClosePrcnt, MaxSumLoc, MaxSumSys, WtSumLoc, WtSumSys, ObjType, DocNumber, Status)
SELECT O.OpprId, A.s - 1, O.SlpCode,
       DATEADD(day, DATEDIFF(day, O.OpenDate, ISNULL(O.CloseDate, @Son)) * (A.s - 1) / O.StepLast, O.OpenDate),
       CASE WHEN O.Status = 'O' AND A.s = O.StepLast THEN NULL
            ELSE DATEADD(day, DATEDIFF(day, O.OpenDate, ISNULL(O.CloseDate, @Son)) * A.s / O.StepLast, O.OpenDate) END,
       A.s, ST.CloPrcnt, O.MaxSumLoc, O.MaxSumSys, O.MaxSumLoc * ST.CloPrcnt / 100, O.MaxSumSys * ST.CloPrcnt / 100,
       CASE WHEN O.Status = 'W' AND A.s = 5 THEN N'17' END,
       CASE WHEN O.Status = 'W' AND A.s = 5 THEN S.DocNum END,
       CASE WHEN O.Status = 'O' AND A.s = O.StepLast THEN 'O' ELSE 'C' END
FROM dbo.OOPR O
JOIN (VALUES (1), (2), (3), (4), (5)) AS A(s) ON A.s <= O.StepLast
JOIN dbo.OOST ST ON ST.Num = A.s
LEFT JOIN @Sip S ON O.Status = 'W' AND S.i = O.OpprId - 1;

COMMIT;

/* ---------------------------------------------------------------- ozet */
SELECT Status, COUNT(*) AS Firsat, CAST(SUM(MaxSumLoc) AS decimal(18,0)) AS Tutar, MIN(OpenDate) AS IlkAcilis, MAX(ISNULL(CloseDate, PredDate)) AS SonTarih
FROM dbo.OOPR GROUP BY Status;
SELECT COUNT(*) AS AsamaSatiri, SUM(CASE WHEN ObjType = N'17' THEN 1 ELSE 0 END) AS SipariseBagli FROM dbo.OPR1;
PRINT 'Sahte firsatlar tamam.';
