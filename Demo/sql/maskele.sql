/* =====================================================================================
   Demo veritabaninda kisisel ve ticari kimlik bilgilerini maskeler.

   Calistir (yuklemeden SONRA, depo kokunden):
     sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -f 65001 -d DEMO_FIRMA1 -i Demo/sql/maskele.sql

   -f 65001 SART: dosya UTF-8'dir (BOM'suz). Verilmezse sqlcmd dosyayi ANSI kod sayfasiyla okur,
   N'A.Ş.' gibi Turkce harfler veritabanina "A.Å." olarak bozuk yazilir.

   Ilke:
     - Kodlar (CardCode, AcctCode, ItemCode...), tutarlar ve tarihler DEGISMEZ: iliskiler ve
       rapor sonuclari ayni kalir.
     - Gorunen adlar inandirici sahte adlarla degisir. Ayni kod her yerde ayni sahte adi alir
       (muhatabin karttaki adi = faturadaki adi).
     - Adres, telefon, e-posta, vergi no, IBAN, not, sifre gibi alanlar ad desenine gore NULL olur
       (yalniz 3 karakterden uzun metin kolonlari; bayraklar ve kisa kodlar korunur).
     - Aciklamalar (Memo, LineMemo, JrnlMemo) islem turunden yeniden uretilir.
   Betik birden fazla kez calistirilabilir (ayni sonucu verir). Gercek veri icermez.
   ===================================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT ON;

/* ---------------------------------------------------------------- 0. Yardimci listeler */
IF OBJECT_ID('tempdb..#Kelime') IS NOT NULL DROP TABLE #Kelime;
CREATE TABLE #Kelime (tur varchar(10), sira int, deger nvarchar(40));
INSERT INTO #Kelime (tur, sira, deger)
SELECT 'on', ROW_NUMBER() OVER (ORDER BY (SELECT 1)) - 1, v FROM (VALUES
  (N'Anadolu'),(N'Ege'),(N'Marmara'),(N'Akdeniz'),(N'Yıldız'),(N'Doğu'),(N'Kuzey'),(N'Başkent'),
  (N'Karadeniz'),(N'Toros'),(N'Ufuk'),(N'Zirve'),(N'Atlas'),(N'Delta'),(N'Mavi'),(N'Kartal'),
  (N'Lale'),(N'Çınar'),(N'Defne'),(N'Pusula'),(N'Orion'),(N'Vega'),(N'Sedir'),(N'Poyraz')) x(v)
UNION ALL
SELECT 'sektor', ROW_NUMBER() OVER (ORDER BY (SELECT 1)) - 1, v FROM (VALUES
  (N'Makina'),(N'Metal'),(N'Plastik'),(N'Lojistik'),(N'Elektrik'),(N'Yapı'),(N'Otomotiv'),(N'Tekstil'),
  (N'Kimya'),(N'Gıda'),(N'Ambalaj'),(N'Enerji'),(N'Hırdavat'),(N'Teknik'),(N'Endüstri'),(N'Mühendislik')) x(v)
UNION ALL
SELECT 'ek', ROW_NUMBER() OVER (ORDER BY (SELECT 1)) - 1, v FROM (VALUES
  (N'San. ve Tic. A.Ş.'),(N'Ltd. Şti.'),(N'A.Ş.'),(N'Tic. Ltd. Şti.')) x(v)
UNION ALL
SELECT 'ad', ROW_NUMBER() OVER (ORDER BY (SELECT 1)) - 1, v FROM (VALUES
  (N'Ahmet'),(N'Ayşe'),(N'Mehmet'),(N'Fatma'),(N'Mustafa'),(N'Zeynep'),(N'Ali'),(N'Elif'),(N'Hüseyin'),(N'Emine'),
  (N'Hasan'),(N'Hatice'),(N'İbrahim'),(N'Merve'),(N'Murat'),(N'Selin'),(N'Emre'),(N'Deniz'),(N'Burak'),(N'Ece'),
  (N'Can'),(N'Gizem'),(N'Kerem'),(N'Derya'),(N'Okan'),(N'Seda'),(N'Tolga'),(N'Nazlı'),(N'Volkan'),(N'Pınar')) x(v)
UNION ALL
SELECT 'soyad', ROW_NUMBER() OVER (ORDER BY (SELECT 1)) - 1, v FROM (VALUES
  (N'Yılmaz'),(N'Kaya'),(N'Demir'),(N'Şahin'),(N'Çelik'),(N'Yıldız'),(N'Aydın'),(N'Öztürk'),(N'Arslan'),(N'Doğan'),
  (N'Kılıç'),(N'Aslan'),(N'Çetin'),(N'Koç'),(N'Kurt'),(N'Özdemir'),(N'Polat'),(N'Erdoğan'),(N'Güneş'),(N'Aksoy'),
  (N'Tekin'),(N'Karaca'),(N'Uçar'),(N'Bulut'),(N'Ateş'),(N'Sarı'),(N'Ekinci'),(N'Taş'),(N'Uysal'),(N'Keskin')) x(v);

DECLARE @nOn int = (SELECT COUNT(*) FROM #Kelime WHERE tur='on'),
        @nSek int = (SELECT COUNT(*) FROM #Kelime WHERE tur='sektor'),
        @nEk int = (SELECT COUNT(*) FROM #Kelime WHERE tur='ek'),
        @nAd int = (SELECT COUNT(*) FROM #Kelime WHERE tur='ad'),
        @nSoy int = (SELECT COUNT(*) FROM #Kelime WHERE tur='soyad');

/* ---------------------------------------------------------------- 1. Ad desenine gore NULL
   Asagidaki tablolarda adi desenlerden birine uyan, NULL olabilen metin kolonlari bosaltilir.
   Desenler bilerek genis tutuldu; yanlislikla bosalan bir kolon raporlarda gerekirse
   istisna listesine eklenir. */
IF OBJECT_ID('tempdb..#Desen') IS NOT NULL DROP TABLE #Desen;
CREATE TABLE #Desen (desen nvarchar(60));
INSERT INTO #Desen VALUES
 (N'%Addr%'),(N'%Address%'),(N'%Street%'),(N'%Block%'),(N'%Zip%'),(N'%City%'),(N'%County%'),(N'%Building%'),(N'%Buildi%'),
 (N'%Phone%'),(N'%Tel'),(N'%Tel[^a-z]%'),(N'officeTel'),(N'homeTel'),(N'%Fax%'),(N'%Cellular%'),(N'%mobile%'),(N'%pager%'),
 (N'%Mail%'),(N'%Site%'),(N'%Notes%'),(N'%Free_Text%'),(N'%Comments%'),(N'%Remark%'),(N'%Memo%'),
 (N'%LicTradNum%'),(N'%VatId%'),(N'%VATRegNum%'),(N'%TaxId%'),(N'%TaxOffice%'),(N'%TaxOName%'),(N'%TaxONum%'),(N'%Vkn%'),(N'%Mersis%'),(N'%TSicil%'),(N'%FedTaxID%'),
 (N'%IBAN%'),(N'%Swift%'),(N'%BankCode%'),(N'%BnkAc%'),(N'%bankAc%'),(N'%bankBran%'),(N'%HousBnk%'),(N'%HouseBank%'),(N'%DflAccount%'),(N'%DflBranch%'),(N'%DflBnk%'),(N'%BnkBranch%'),(N'%CrCardNum%'),
 (N'%CntctPrsn%'),(N'%Pass%'),(N'%govID%'),(N'%passport%'),(N'%Insur%'),(N'%Picture%'),(N'%Attachment%'),(N'%Path%'),
 (N'%Sofor%'),(N'U[_]Arac%'),(N'%Plaka%'),(N'U[_]Frm%'),(N'%Kimlik%'),(N'%NihaiCari%'),(N'%PersonelAdi%'),(N'%Manager%'),
 (N'%Header%'),(N'%Footer%'),(N'%PrintHe%'),(N'%Box1099%'),(N'%Rep[FS]Name%'),(N'%RepCmpName%'),(N'eStreet'),(N'eCityTown'),(N'%PECAddr%'),
 (N'%Encrypt%'),(N'En%Acct%'),(N'En%IBAN%'),(N'EnGovID'),(N'EnPassport'),(N'EnInsurNum'),(N'EnBnkAcct'),
 (N'U[_]Ad'),(N'U[_]Soyad'),(N'U[_]eTic%'),(N'%FatherName%'),(N'%BirthPlace%'),(N'%NameSP%'),(N'CPF'),(N'CRC'),
 (N'%Smtp%'),(N'%TaaS%'),(N'Serv[_]%'),(N'PAC%'),(N'%EDoc%'),(N'%Logo%'),(N'%WallPaper%'),(N'U[_]mtb%'),(N'U[_]Gib%'),(N'%HardwareKey%'),
 (N'CardFName'),(N'AliasName'),(N'NumAtCard'),(N'Requester'),(N'ReqName'),(N'%Sign%'),(N'Ref3Line'),(N'OrgBPName'),(N'OrgAccName'),
 (N'%Signature%'),(N'%middleName%'),(N'%FrgnName%'),(N'%Details%'),(N'%CompnyAddr%'),(N'%RevOffice%'),(N'%OrgNumber%'),(N'%NINum%'),
 (N'%CertDetail%'),(N'%LegalText%'),(N'%VatRes%'),(N'%RegNum%'),(N'%VerifNum%'),(N'%GTS%'),(N'%MandateID%'),(N'U[_]MUSTERINO'),(N'U[_]PayVkn');

IF OBJECT_ID('tempdb..#MaskeTablo') IS NOT NULL DROP TABLE #MaskeTablo;
CREATE TABLE #MaskeTablo (tablo sysname);
INSERT INTO #MaskeTablo VALUES
 ('OADM'),('OCRD'),('OHEM'),('OWHS'),('OJDT'),('JDT1'),('OACT'),
 ('OINV'),('ORIN'),('ORDR'),('OPOR'),('OPDN'),('OPCH'),('OIGN'),('OIGE'),('OWOR'),
 ('OSLP'),('OPRJ'),('ORCT'),('OVPM'),('OCHH'),('ODSC');   -- ek dosyadan gelenler (yoksa atlanir)

DECLARE @tablo sysname, @set nvarchar(max), @sql nvarchar(max);
DECLARE t CURSOR LOCAL FAST_FORWARD FOR
  SELECT m.tablo FROM #MaskeTablo m WHERE OBJECT_ID('dbo.' + QUOTENAME(m.tablo)) IS NOT NULL;
OPEN t; FETCH NEXT FROM t INTO @tablo;
WHILE @@FETCH_STATUS = 0
BEGIN
  SELECT @set = STRING_AGG(CAST(QUOTENAME(c.COLUMN_NAME) + N' = NULL' AS nvarchar(max)), N', ')
  FROM INFORMATION_SCHEMA.COLUMNS c
  WHERE c.TABLE_SCHEMA = 'dbo' AND c.TABLE_NAME = @tablo
    AND c.DATA_TYPE IN ('nvarchar','varchar','ntext','text','nchar','char')
    AND c.IS_NULLABLE = 'YES'
    -- 3 karakterden kisa kolonlar (Y/N bayraklari, para birimi, ulke kodu) kisisel bilgi tasiyamaz;
    -- desen tutsa bile dokunulmaz (ornek: PayBlock, EDocStatus). -1 = nvarchar(max)/ntext.
    AND (c.CHARACTER_MAXIMUM_LENGTH > 3 OR c.CHARACTER_MAXIMUM_LENGTH = -1 OR c.DATA_TYPE IN ('ntext','text'))
    AND EXISTS (SELECT 1 FROM #Desen d WHERE c.COLUMN_NAME LIKE d.desen);
  IF @set IS NOT NULL
  BEGIN
    SET @sql = N'UPDATE dbo.' + QUOTENAME(@tablo) + N' SET ' + @set + N';';
    EXEC sp_executesql @sql;
    PRINT CONCAT(N'NULL: ', @tablo, N' -> ', (LEN(@set) - LEN(REPLACE(@set, N'= NULL', N''))) / 6, N' kolon');
  END
  FETCH NEXT FROM t INTO @tablo;
END
CLOSE t; DEALLOCATE t;

/* ---------------------------------------------------------------- 2. Sirket */
UPDATE dbo.OADM SET CompnyName = N'Demo Sanayi ve Ticaret A.Ş.';

/* ---------------------------------------------------------------- 3. Muhataplar
   Sira numarasi koda gore verilir; ad = on ek + sektor + sirket turu. 24*16*4 = 1536 bilesim,
   asilirsa sona sira eklenir. Aday (L) muhataplar da ayni kurala uyar. */
;WITH s AS (
  SELECT CardCode, ROW_NUMBER() OVER (ORDER BY CardCode) - 1 AS i FROM dbo.OCRD
)
UPDATE c SET CardName =
    o.deger + N' ' + k.deger + N' ' + e.deger
    + CASE WHEN s.i >= @nOn * @nSek * @nEk THEN N' ' + CAST(s.i / (@nOn * @nSek * @nEk) + 1 AS nvarchar(10)) ELSE N'' END
FROM dbo.OCRD c
JOIN s ON s.CardCode = c.CardCode
JOIN #Kelime o ON o.tur = 'on'     AND o.sira = s.i % @nOn
JOIN #Kelime k ON k.tur = 'sektor' AND k.sira = (s.i / @nOn) % @nSek
JOIN #Kelime e ON e.tur = 'ek'     AND e.sira = (s.i / (@nOn * @nSek)) % @nEk;

-- Belge basliklarinda muhatap adi karttaki sahte adla ayni olur
DECLARE @belge sysname;
DECLARE b CURSOR LOCAL FAST_FORWARD FOR
  SELECT v FROM (VALUES ('OINV'),('ORIN'),('ORDR'),('OPOR'),('OPDN'),('OPCH'),('OIGN'),('OIGE'),('ORCT'),('OVPM')) x(v)
  WHERE OBJECT_ID('dbo.' + v) IS NOT NULL AND COL_LENGTH('dbo.' + v, 'CardName') IS NOT NULL;
OPEN b; FETCH NEXT FROM b INTO @belge;
WHILE @@FETCH_STATUS = 0
BEGIN
  SET @sql = N'UPDATE h SET CardName = c.CardName FROM dbo.' + QUOTENAME(@belge) + N' h LEFT JOIN dbo.OCRD c ON c.CardCode = h.CardCode;';
  EXEC sp_executesql @sql;
  FETCH NEXT FROM b INTO @belge;
END
CLOSE b; DEALLOCATE b;

/* ---------------------------------------------------------------- 4. Kisiler */
;WITH s AS (SELECT empID, ROW_NUMBER() OVER (ORDER BY empID) - 1 AS i FROM dbo.OHEM)
UPDATE h SET firstName = a.deger, lastName = y.deger
FROM dbo.OHEM h
JOIN s ON s.empID = h.empID
JOIN #Kelime a ON a.tur = 'ad'    AND a.sira = s.i % @nAd
JOIN #Kelime y ON y.tur = 'soyad' AND y.sira = (s.i / @nAd + s.i) % @nSoy;

IF OBJECT_ID('dbo.OSLP') IS NOT NULL
  EXEC sp_executesql N'
  ;WITH s AS (SELECT SlpCode, ROW_NUMBER() OVER (ORDER BY SlpCode) - 1 AS i FROM dbo.OSLP WHERE SlpCode > -1)
  UPDATE p SET SlpName = a.deger + N'' '' + y.deger
  FROM dbo.OSLP p
  JOIN s ON s.SlpCode = p.SlpCode
  JOIN #Kelime a ON a.tur = ''ad''    AND a.sira = (s.i * 7) % @nAd
  JOIN #Kelime y ON y.tur = ''soyad'' AND y.sira = (s.i * 11) % @nSoy;', N'@nAd int, @nSoy int', @nAd, @nSoy;

/* ---------------------------------------------------------------- 5. Hesap plani
   1-3 haneli Tek Duzen hesap adlari (KASA, BANKALAR, ALICILAR...) kamuya aciktir ve kalir.
   Alt hesaplarin adlari (banka, musteri, personel adi icerebilir) ana hesap adi + sira olur. */
;WITH s AS (
  SELECT a.AcctCode,
         ROW_NUMBER() OVER (PARTITION BY LEFT(a.AcctCode, 3) ORDER BY a.AcctCode) AS n,
         p.AcctName AS anaAd
  FROM dbo.OACT a
  LEFT JOIN dbo.OACT p ON p.AcctCode = LEFT(a.AcctCode, 3)
  WHERE LEN(a.AcctCode) > 3 AND a.Levels > 2
)
UPDATE a SET AcctName = LEFT(ISNULL(s.anaAd, N'Hesap') + N' ' + RIGHT(N'000' + CAST(s.n AS nvarchar(10)), 3), 100)
FROM dbo.OACT a JOIN s ON s.AcctCode = a.AcctCode;

/* ---------------------------------------------------------------- 6. Diger adlar */
UPDATE dbo.OWHS SET WhsName = N'Depo ' + WhsCode;
IF OBJECT_ID('dbo.OPRJ') IS NOT NULL EXEC (N'UPDATE dbo.OPRJ SET PrjName = N''Proje '' + PrjCode;');

/* ---------------------------------------------------------------- 7. Aciklamalar
   Islem turunden yeniden uretilir (SAP B1 islem turu kodlari). */
IF OBJECT_ID('tempdb..#IslemTuru') IS NOT NULL DROP TABLE #IslemTuru;
CREATE TABLE #IslemTuru (kod nvarchar(20) PRIMARY KEY, ad nvarchar(40));
INSERT INTO #IslemTuru VALUES
 (N'13',N'Satış Faturası'),(N'14',N'Satış İade Faturası'),(N'15',N'Teslimat'),(N'16',N'Satış İadesi'),
 (N'18',N'Satınalma Faturası'),(N'19',N'Satınalma İade Faturası'),(N'20',N'Mal Girişi (Satınalma)'),(N'21',N'Mal İadesi'),
 (N'24',N'Gelen Ödeme'),(N'46',N'Giden Ödeme'),(N'30',N'Yevmiye Kaydı'),(N'59',N'Stok Girişi'),(N'60',N'Stok Çıkışı'),
 (N'67',N'Stok Nakli'),(N'69',N'İthalat Masrafı'),(N'162',N'Stok Yeniden Değerleme'),(N'202',N'Üretim Emri'),
 (N'203',N'Satış Peşinat Faturası'),(N'204',N'Satınalma Peşinat Faturası'),(N'321',N'Mutabakat'),
 (N'-2',N'Açılış Bakiyesi'),(N'-3',N'Kapanış Bakiyesi');

UPDATE j SET Memo = LEFT(ISNULL(t.ad, N'Fiş') + ISNULL(N' ' + CAST(j.BaseRef AS nvarchar(20)), N''), 50)
FROM dbo.OJDT j LEFT JOIN #IslemTuru t ON t.kod = CAST(j.TransType AS nvarchar(20));

UPDATE l SET LineMemo = j.Memo
FROM dbo.JDT1 l JOIN dbo.OJDT j ON j.TransId = l.TransId;

SET @belge = NULL;
DECLARE m CURSOR LOCAL FAST_FORWARD FOR
  SELECT v FROM (VALUES ('OINV'),('ORIN'),('ORDR'),('OPOR'),('OPDN'),('OPCH'),('OIGN'),('OIGE'),('OWOR'),('ORCT'),('OVPM')) x(v)
  WHERE OBJECT_ID('dbo.' + v) IS NOT NULL AND COL_LENGTH('dbo.' + v, 'JrnlMemo') IS NOT NULL;
OPEN m; FETCH NEXT FROM m INTO @belge;
WHILE @@FETCH_STATUS = 0
BEGIN
  SET @sql = N'UPDATE h SET JrnlMemo = LEFT(ISNULL(t.ad, N''Belge'')'
           + CASE WHEN COL_LENGTH('dbo.' + @belge, 'CardCode') IS NOT NULL THEN N' + ISNULL(N'' - '' + h.CardCode, N'''')' ELSE N'' END
           + N', 50) FROM dbo.' + QUOTENAME(@belge) + N' h LEFT JOIN #IslemTuru t ON t.kod = CAST(h.ObjType AS nvarchar(20));';
  EXEC sp_executesql @sql;
  FETCH NEXT FROM m INTO @belge;
END
CLOSE m; DEALLOCATE m;

PRINT N'Maskeleme tamam.';
