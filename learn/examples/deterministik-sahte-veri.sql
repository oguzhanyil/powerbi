/* =====================================================================================
   ORNEK: Deterministik sahte veri — her calistirmada AYNI "rastgele" sonuc
   Ders : learn/sql/deterministik-sahte-veri.md
   Calistir (yalniz yerel veritabani; yalniz gecici tablo kullanir, kalici tablo olusturmaz):
     sqlcmd -S "(localdb)\MSSQLLocalDB" -E -b -f 65001 -i learn\examples\deterministik-sahte-veri.sql

   Senaryo (uydurma): 6 gercek siparis var. Her siparis icin 0-2 adet "takip aramasi" uretilecek,
   tarihi siparisten 1-14 gun sonra olacak. Kural rastgele gorunmeli ama betik tekrar calistirilinca
   ayni veriyi uretmeli (rapor rakamlari her kurulumda ayni kalsin, dogrulama sorgulari sabit kalsin).
   ===================================================================================== */
SET NOCOUNT ON;

CREATE TABLE #Siparis (No int PRIMARY KEY, Musteri nvarchar(20), Tarih date);
INSERT #Siparis VALUES (101, N'Akasya', '2025-03-01'), (102, N'Begonya', '2025-03-04'), (103, N'Akasya', '2025-03-10'),
                       (104, N'Cinar', '2025-03-11'), (105, N'Defne', '2025-03-20'), (106, N'Begonya', '2025-03-28');

/* r(anahtar): ayni metin -> hep ayni 0..9999 sayisi.
   HASHBYTES('MD5', metin) metnin parmak izi (16 bayt); CHECKSUM onu int'e indirger; ABS isareti atar; % 10000 araliga sokar.
   Anahtara bir "tuz" (A1-, A2-) eklenince ayni siparisten birbirinden bagimsiz birden cok sayi elde edilir. */
CREATE TABLE #Arama (Siparis int, Sira int, Tarih date, Konu nvarchar(30));

DECLARE @tur int = 1;
WHILE @tur <= 2   -- betigi IKI KEZ calistirmanin taklidi: once sil, sonra ayni kurallarla yeniden uret
BEGIN
  DELETE #Arama;   -- tekrar calistirilabilirlik: once temizle
  INSERT #Arama (Siparis, Sira, Tarih, Konu)
  SELECT S.No, K.Sira, DATEADD(day, 1 + R.r2 % 14, S.Tarih),
         CASE WHEN R.r3 % 2 = 0 THEN N'Teslimat bilgisi' ELSE N'Memnuniyet aramasi' END
  FROM #Siparis S
  CROSS JOIN (VALUES (1), (2)) AS K(Sira)
  CROSS APPLY (SELECT ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'A1-', S.No)))) % 10000 AS r1,
                      ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'A2-', S.No, N'-', K.Sira)))) % 10000 AS r2,
                      ABS(CHECKSUM(HASHBYTES('MD5', CONCAT(N'A3-', S.No, N'-', K.Sira)))) % 10000 AS r3) R
  WHERE K.Sira <= R.r1 % 3;   -- siparis basina 0, 1 ya da 2 arama

  SELECT @tur AS Calistirma, COUNT(*) AS Arama, CHECKSUM_AGG(CHECKSUM(Siparis, Sira, Tarih, Konu)) AS IcerikOzeti FROM #Arama;
  SET @tur += 1;
END

SELECT * FROM #Arama ORDER BY Siparis, Sira;

/* Karsilastirma: NEWID() her calistirmada farkli sayi verir -> ozet her seferinde degisir. */
SELECT N'NEWID ile 1' AS Deneme, CHECKSUM_AGG(ABS(CHECKSUM(NEWID())) % 14) AS Ozet FROM #Siparis
UNION ALL
SELECT N'NEWID ile 2', CHECKSUM_AGG(ABS(CHECKSUM(NEWID())) % 14) FROM #Siparis;

DROP TABLE #Arama; DROP TABLE #Siparis;
