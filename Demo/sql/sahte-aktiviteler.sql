/* =====================================================================================
   Demo: Muhataplar > Aktiviteler icin SAHTE veri, gercek SAP B1 tablolarinda
   (OCLT aktivite tipleri, OCLS konular, OCLG aktiviteler).

   Calistir (depo kokunden, sahte-firsatlar.sql'den SONRA; aktiviteler firsatlara baglidir):
     sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -f 65001 -d DEMO_FIRMA1 -i Demo/sql/sahte-aktiviteler.sql
   -f 65001 SART: dosya UTF-8, verilmezse Turkce harfler bozuk yazilir.

   Neden sahte: ham veri havuzunda aktivite tablosu yok. Rapor ayni sorgularla canli SAP B1'de calissin
   diye veri SAP'nin kendi tablo/kolon adlarina yazilir.
   DIKKAT: kolon adlari SAP B1 standardina gore yazildi, canli semayla karsilastirilmadi.

   OCLG.Action (SAP kodlari): C = telefon gorusmesi, M = toplanti, T = gorev, E = not, N = diger.
   OCLG.Priority: 0 dusuk, 1 normal, 2 yuksek.  OCLG.Closed: Y tamamlandi, N acik.

   Kurallar (deterministik: HASHBYTES ile uretilen sayilar, betik her calistirmada ayni veriyi uretir):
     "Bugun" = son satis siparisi tarihi (verinin bittigi gun).
     1) Firsat asamalari: her firsatin her asama satirina (OPR1) bir aktivite; asamaya gore tur/konu
        (ilk gorusme -> arama, ihtiyac analizi -> toplanti, teklif -> gorev ...). Asama satirlarinin ~1/3'une
        ek bir takip aramasi. Tarih asamanin baslangic-bitis araligina dusurulur; gecmisteyse tamamlandi.
     2) Acik firsatlar: son asamaya bir "sonraki adim": %70 ileri tarihli (planli), %30 gecmis tarihli ve
        kapatilmamis (geciken).
     3) Satis faturalari: %30 teslimat bilgilendirme notu; %60 vadeden 3 gun once vade hatirlatma aramasi
        (vadesi bugunden sonraysa planli); acik faturalarin bir kisminda vadeden sonra tahsilat gorusmesi.
     4) Kazanilan firsatlarin dortte birinde kapanistan 30 gun sonra memnuniyet aramasi.
   Betik tekrar calistirilabilir: once bu tablolarin icerigini siler.
   ===================================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT ON;

/* ---------------------------------------------------------------- tablolar (yoksa) */
IF OBJECT_ID('dbo.OCLT') IS NULL CREATE TABLE dbo.OCLT (Code int NOT NULL PRIMARY KEY, Name nvarchar(30) NULL);
IF OBJECT_ID('dbo.OCLS') IS NULL CREATE TABLE dbo.OCLS (Code int NOT NULL PRIMARY KEY, Name nvarchar(100) NULL, Type int NULL, Active char(1) NULL);
IF OBJECT_ID('dbo.OCLG') IS NULL CREATE TABLE dbo.OCLG (
  ClgCode int NOT NULL PRIMARY KEY, CardCode nvarchar(15) NULL, Notes nvarchar(max) NULL,
  CntctDate datetime NULL, CntctTime int NULL, Recontact datetime NULL, endDate datetime NULL,
  Closed char(1) NULL, CloseDate datetime NULL, Details nvarchar(60) NULL, Action char(1) NULL,
  CntctType int NULL, CntctSbjct int NULL, SlpCode int NULL, Priority char(1) NULL,
  Duration numeric(19,6) NULL, DurType char(1) NULL, OprId int NULL, OprLine int NULL,
  DocType nvarchar(20) NULL, DocNum nvarchar(11) NULL, inactive char(1) NULL);

BEGIN TRAN;
DELETE dbo.OCLG; DELETE dbo.OCLS; DELETE dbo.OCLT;

/* ---------------------------------------------------------------- tanimlar */
INSERT dbo.OCLT (Code, Name) VALUES (1, N'Satış'), (2, N'Tahsilat'), (3, N'Müşteri hizmetleri');
INSERT dbo.OCLS (Code, Name, Type, Active) VALUES
  (1, N'Tanışma araması', 1, 'Y'), (2, N'İhtiyaç analizi toplantısı', 1, 'Y'), (3, N'Teklif hazırlama', 1, 'Y'),
  (4, N'Teklif sunumu', 1, 'Y'), (5, N'Fiyat pazarlığı', 1, 'Y'), (6, N'Sipariş onayı', 1, 'Y'), (7, N'Takip araması', 1, 'Y'),
  (8, N'Vade hatırlatma', 2, 'Y'), (9, N'Tahsilat görüşmesi', 2, 'Y'),
  (10, N'Teslimat bilgilendirme', 3, 'Y'), (11, N'Memnuniyet araması', 3, 'Y');

DECLARE @Bugun date = (SELECT MAX(CAST(DocDate AS date)) FROM dbo.ORDR WHERE CANCELED = 'N');
DECLARE @Slp TABLE (i int PRIMARY KEY, SlpCode int);
INSERT @Slp SELECT ROW_NUMBER() OVER (ORDER BY SlpCode) - 1, SlpCode FROM dbo.OSLP WHERE SlpCode > 0;
DECLARE @nSlp int = (SELECT COUNT(*) FROM @Slp);

/* Uretilen aktiviteler once burada toplanir, sonra sirali numarayla OCLG'ye yazilir */
DECLARE @A TABLE (Sira int IDENTITY(1,1), Anahtar nvarchar(40), CardCode nvarchar(15), SlpCode int, Tarih date, Action char(1),
  Tip int, Konu int, Kapali char(1), Oncelik char(1), OprId int, OprLine int, DocType nvarchar(20), DocNum nvarchar(11));

/* ---------------------------------------------------------------- 1) firsat asamalari */
-- Asama -> tur/konu. Asama 4: tek r'de toplanti (teklif sunumu), cift r'de arama (fiyat pazarligi).
INSERT @A (Anahtar, CardCode, SlpCode, Tarih, Action, Tip, Konu, Kapali, Oncelik, OprId, OprLine)
SELECT CONCAT(N'A', P.OpprId, N'-', P.Line, N'-', K.Ek), O.CardCode, O.SlpCode, T.Tarih,
       CASE WHEN K.Ek = 1 THEN 'C' WHEN P.Step_Id = 1 THEN 'C' WHEN P.Step_Id = 2 THEN 'M' WHEN P.Step_Id = 3 THEN 'T'
            WHEN P.Step_Id = 4 THEN CASE WHEN R.r1 % 2 = 0 THEN 'C' ELSE 'M' END ELSE 'T' END,
       1,
       CASE WHEN K.Ek = 1 THEN 7 WHEN P.Step_Id = 1 THEN 1 WHEN P.Step_Id = 2 THEN 2 WHEN P.Step_Id = 3 THEN 3
            WHEN P.Step_Id = 4 THEN CASE WHEN R.r1 % 2 = 0 THEN 5 ELSE 4 END ELSE 6 END,
       'Y', CASE WHEN P.Step_Id >= 4 THEN '2' ELSE '1' END, P.OpprId, P.Line
FROM dbo.OPR1 P
JOIN dbo.OOPR O ON O.OpprId = P.OpprId
CROSS JOIN (VALUES (0), (1)) AS K(Ek)
CROSS APPLY (SELECT ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'S1-', P.OpprId, N'-', P.Line, N'-', K.Ek)))) % 10000 AS r1,
                    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'S2-', P.OpprId, N'-', P.Line, N'-', K.Ek)))) % 10000 AS r2) R
CROSS APPLY (SELECT CAST(P.OpenDate AS date) AS Bas,
                    CASE WHEN P.CloseDate IS NULL OR CAST(P.CloseDate AS date) > @Bugun THEN @Bugun ELSE CAST(P.CloseDate AS date) END AS Bit) G
CROSS APPLY (SELECT DATEADD(day, DATEDIFF(day, G.Bas, G.Bit) * (R.r2 % 100) / 100, G.Bas) AS Tarih) T
WHERE K.Ek = 0 OR R.r1 % 3 = 0;

/* ---------------------------------------------------------------- 2) acik firsatlarin sonraki adimi */
INSERT @A (Anahtar, CardCode, SlpCode, Tarih, Action, Tip, Konu, Kapali, Oncelik, OprId, OprLine)
SELECT CONCAT(N'N', O.OpprId), O.CardCode, O.SlpCode,
       CASE WHEN R.r1 % 10 < 7 THEN DATEADD(day, 1 + R.r2 % 30, @Bugun) ELSE DATEADD(day, -(1 + R.r2 % 20), @Bugun) END,
       CASE WHEN R.r3 % 2 = 0 THEN 'C' ELSE 'M' END, 1, CASE WHEN O.StepLast >= 3 THEN 4 ELSE 7 END,
       'N', CASE WHEN O.StepLast >= 4 THEN '2' ELSE '1' END, O.OpprId, O.StepLast - 1
FROM dbo.OOPR O
CROSS APPLY (SELECT ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'N1-', O.OpprId)))) % 10000 AS r1,
                    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'N2-', O.OpprId)))) % 10000 AS r2,
                    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'N3-', O.OpprId)))) % 10000 AS r3) R
WHERE O.Status = 'O';

/* ---------------------------------------------------------------- 3) satis faturalari */
DECLARE @F TABLE (DocNum int, CardCode nvarchar(15), SlpCode int, DocDate date, DocDueDate date, Acik bit, r1 int, r2 int, r3 int);
INSERT @F SELECT I.DocNum, I.CardCode, CASE WHEN I.SlpCode > 0 THEN I.SlpCode ELSE SL.SlpCode END, CAST(I.DocDate AS date), CAST(I.DocDueDate AS date),
       CASE WHEN I.DocStatus = 'O' THEN 1 ELSE 0 END, R.r1, R.r2, R.r3
FROM dbo.OINV I
CROSS APPLY (SELECT ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'F1-', I.DocEntry)))) % 10000 AS r1,
                    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'F2-', I.DocEntry)))) % 10000 AS r2,
                    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'F3-', I.DocEntry)))) % 10000 AS r3) R
JOIN @Slp SL ON SL.i = R.r3 % @nSlp
WHERE I.CANCELED = 'N';

-- Teslimat bilgilendirme notu (%30)
INSERT @A (Anahtar, CardCode, SlpCode, Tarih, Action, Tip, Konu, Kapali, Oncelik, DocType, DocNum)
SELECT CONCAT(N'T', DocNum), CardCode, SlpCode, DATEADD(day, r2 % 3, DocDate), 'E', 3, 10,
       CASE WHEN DATEADD(day, r2 % 3, DocDate) <= @Bugun THEN 'Y' ELSE 'N' END, '0', N'13', CAST(DocNum AS nvarchar(11))
FROM @F WHERE r1 % 10 < 3;

-- Vade hatirlatma aramasi (%60): vadeden 3 gun once
INSERT @A (Anahtar, CardCode, SlpCode, Tarih, Action, Tip, Konu, Kapali, Oncelik, DocType, DocNum)
SELECT CONCAT(N'V', DocNum), CardCode, SlpCode, DATEADD(day, -3, DocDueDate), 'C', 2, 8,
       CASE WHEN DATEADD(day, -3, DocDueDate) <= @Bugun THEN 'Y' ELSE 'N' END, '1', N'13', CAST(DocNum AS nvarchar(11))
FROM @F WHERE r1 % 10 >= 4;

-- Tahsilat gorusmesi: acik ve vadesi gecmis faturalarin yarisinda, vadeden 7-20 gun sonra; dortte biri kapatilmamis (geciken)
INSERT @A (Anahtar, CardCode, SlpCode, Tarih, Action, Tip, Konu, Kapali, Oncelik, DocType, DocNum)
SELECT CONCAT(N'H', DocNum), CardCode, SlpCode, T.Tarih, 'C', 2, 9,
       CASE WHEN T.Tarih > @Bugun OR r3 % 4 = 0 THEN 'N' ELSE 'Y' END, '2', N'13', CAST(DocNum AS nvarchar(11))
FROM @F
CROSS APPLY (SELECT DATEADD(day, 7 + r2 % 14, DocDueDate) AS Tarih) T
WHERE Acik = 1 AND DocDueDate < @Bugun AND r2 % 2 = 0;

/* ---------------------------------------------------------------- 4) memnuniyet aramasi */
INSERT @A (Anahtar, CardCode, SlpCode, Tarih, Action, Tip, Konu, Kapali, Oncelik, OprId)
SELECT CONCAT(N'M', O.OpprId), O.CardCode, O.SlpCode, T.Tarih, 'C', 3, 11, CASE WHEN T.Tarih <= @Bugun THEN 'Y' ELSE 'N' END, '1', O.OpprId
FROM dbo.OOPR O
CROSS APPLY (SELECT DATEADD(day, 30, CAST(O.CloseDate AS date)) AS Tarih) T
WHERE O.Status = 'W' AND ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'M1-', O.OpprId)))) % 4 = 0;

/* ---------------------------------------------------------------- OCLG */
INSERT dbo.OCLG (ClgCode, CardCode, Notes, CntctDate, CntctTime, Recontact, endDate, Closed, CloseDate, Details, Action, CntctType, CntctSbjct,
  SlpCode, Priority, Duration, DurType, OprId, OprLine, DocType, DocNum, inactive)
SELECT ROW_NUMBER() OVER (ORDER BY A.Tarih, A.Anahtar), A.CardCode,
       CASE A.Action WHEN 'C' THEN N'Telefonla görüşüldü.' WHEN 'M' THEN N'Müşteriyle toplantı yapıldı.' WHEN 'T' THEN N'Görev.' ELSE N'Bilgi notu.' END,
       A.Tarih, 900 + (R.r1 % 8) * 100, A.Tarih, A.Tarih, A.Kapali, CASE WHEN A.Kapali = 'Y' THEN A.Tarih END,
       LEFT(S.Name, 60), A.Action, A.Tip, A.Konu, A.SlpCode, A.Oncelik,
       CASE A.Action WHEN 'C' THEN 15 + R.r2 % 31 WHEN 'M' THEN 60 + R.r2 % 61 WHEN 'T' THEN 30 + R.r2 % 211 ELSE 5 END, 'M',
       A.OprId, A.OprLine, A.DocType, A.DocNum, 'N'
FROM @A A
JOIN dbo.OCLS S ON S.Code = A.Konu
CROSS APPLY (SELECT ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'G1-', A.Anahtar)))) % 10000 AS r1,
                    ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'G2-', A.Anahtar)))) % 10000 AS r2) R;

COMMIT;

/* ---------------------------------------------------------------- ozet */
SELECT CASE WHEN Closed = 'Y' THEN N'Tamamlandı' WHEN CntctDate > @Bugun THEN N'Planlandı' ELSE N'Gecikmiş' END AS Durum,
       COUNT(*) AS Adet, COUNT(DISTINCT CardCode) AS Muhatap, MIN(CntctDate) AS Ilk, MAX(CntctDate) AS Son
FROM dbo.OCLG GROUP BY CASE WHEN Closed = 'Y' THEN N'Tamamlandı' WHEN CntctDate > @Bugun THEN N'Planlandı' ELSE N'Gecikmiş' END;
SELECT T.Name AS Tip, G.Action, COUNT(*) AS Adet FROM dbo.OCLG G JOIN dbo.OCLT T ON T.Code = G.CntctType GROUP BY T.Name, G.Action ORDER BY 1, 2;
