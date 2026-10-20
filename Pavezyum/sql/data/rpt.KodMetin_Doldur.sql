-- rpt.KodMetin baslangic degerleri: Olcu Kontrol Formu ekranindan dogrulanan karsiliklar.
-- Var olan satira dokunulmaz (elle yapilan duzeltmeler korunur); yalnizca eksikler eklenir.
-- Ekranda dogrulanmamis kodlar (U_Status A/I/İ, U_Accept A/B, U_Entrance 1/3, U_KR N/B) bilerek eklenmedi.
INSERT INTO rpt.KodMetin (Alan, Kod, Metin)
SELECT v.Alan, v.Kod, v.Metin
FROM (VALUES
      (N'U_Status',    N'K', N'Kapalı')
    , (N'U_Entrance',  N'2', N'Proses Kontrol')
    , (N'U_Accept',    N'K', N'Kabul')
    , (N'U_AcpReason', N'1', N'Parti / Numune kusursuz olarak kabul edilmiştir')
    , (N'U_KR',        N'K', N'K')
) v (Alan, Kod, Metin)
WHERE NOT EXISTS (SELECT 1 FROM rpt.KodMetin k WHERE k.Alan = v.Alan AND k.Kod = v.Kod);
GO
