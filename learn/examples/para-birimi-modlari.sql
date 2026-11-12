-- =====================================================================================
--  ORNEK: ERP'nin üç para birimi kolonu ve "tek para biriminde göster" modları
--  Ders : learn/power-bi/erp-proseduru-modele-tasimak.md
--         learn/power-bi/kur-cevrimi.md (bölüm 11: ERP tutarı zaten çevirmişse)
--  Çalıştır: SAP HANA'da (veya FROM DUMMY -> FROM (VALUES..) uyarlamasıyla başka motorda)
--
--  Uydurma yevmiye satırları. ERP her satırı ÜÇ kez saklar:
--    Borc/Alacak        -> yerel para birimi (ör. TRY)      "UPB"
--    SysBorc/SysAlacak  -> sistem para birimi (ör. USD)     "SPB"
--    FcBorc/FcAlacak    -> satırın kendi para birimi        "TPB"  (FcPb boşsa satır yereldir)
--
--  Gösterilen: (1) üç modun aynı veriden farklı sonuç üretmesi,
--              (2) işlem para birimi modunda para birimi başına dengenin NEDEN bozulabildiği.
-- =====================================================================================

WITH yerel AS (SELECT 'TRY' AS pb FROM DUMMY),

-- ---------------------------------------------------------------- 1) Uydurma veri
-- Fis 1: tamamı yerel (TRY) bir kayıt           -> her modda dengeli
-- Fis 2: USD faturası, iki satırı da USD        -> her modda dengeli
-- Fis 3: KARMA fiş: USD satır + TRY kur farkı   -> TPB modunda PB başına denge BOZULUR
-- Fis 4: PB kodu var ama döviz tutarı girilmemiş -> veri kalitesi hatası, TPB'de kaybolur
hareket AS (
    SELECT 1 AS fis, 1 AS satir, 'Kasa'     AS hesap, 1000 AS borc,    0 AS alacak,   40 AS sysborc,  0 AS sysalacak, CAST(NULL AS NVARCHAR(3)) AS fcpb, CAST(NULL AS DECIMAL(19,2)) AS fcborc, CAST(NULL AS DECIMAL(19,2)) AS fcalacak FROM DUMMY
    UNION ALL SELECT 1, 2, 'Satis',     0, 1000,  0, 40, NULL, NULL, NULL FROM DUMMY
    UNION ALL SELECT 2, 1, 'Alici',  5000,    0, 200,  0, 'USD',  200, NULL FROM DUMMY
    UNION ALL SELECT 2, 2, 'Satis',     0, 5000,   0, 200, 'USD', NULL,  200 FROM DUMMY
    UNION ALL SELECT 3, 1, 'Alici',  2500,    0, 100,  0, 'USD',  100, NULL FROM DUMMY
    UNION ALL SELECT 3, 2, 'KurFark',   0, 2500,   0, 100, NULL, NULL, NULL FROM DUMMY
    UNION ALL SELECT 4, 1, 'Banka',  3000,    0, 120,  0, 'EUR', NULL, NULL FROM DUMMY
    UNION ALL SELECT 4, 2, 'Alici',     0, 3000,   0, 120, NULL, NULL, NULL FROM DUMMY
),

-- ---------------------------------------------------------------- 2) Üç modun kolonları
-- Power BI'daki karşılığı: Hareket tablosunda bu kolonlar durur, ölçü SWITCH ile birini seçer.
-- IslemPb: FcPb boşsa satır yerel para birimindedir -> yerel PB adını yazarız (COALESCE).
cevrim AS (
    SELECT h.fis, h.satir, h.hesap,
           h.borc AS yerel_borc, h.alacak AS yerel_alacak,
           h.sysborc AS sistem_borc, h.sysalacak AS sistem_alacak,
           COALESCE(h.fcpb, y.pb) AS islem_pb,
           -- TPB: satır yerel para birimindeyse yerel tutar, değilse döviz tutarı
           CASE WHEN COALESCE(h.fcpb, y.pb) = y.pb THEN h.borc   ELSE COALESCE(h.fcborc, 0)   END AS islem_borc,
           CASE WHEN COALESCE(h.fcpb, y.pb) = y.pb THEN h.alacak ELSE COALESCE(h.fcalacak, 0) END AS islem_alacak
    FROM hareket h CROSS JOIN yerel y
)

-- ---------------------------------------------------------------- 3) Sonuç: mod x para birimi
SELECT 'UPB - yerel (TRY)' AS mod, 'TRY' AS pb,
       SUM(yerel_borc) AS toplam_borc, SUM(yerel_alacak) AS toplam_alacak,
       SUM(yerel_borc) - SUM(yerel_alacak) AS net
FROM cevrim
UNION ALL
SELECT 'SPB - sistem (USD)', 'USD',
       SUM(sistem_borc), SUM(sistem_alacak), SUM(sistem_borc) - SUM(sistem_alacak)
FROM cevrim
UNION ALL
-- TPB'de satırlar para birimine göre AYRILIR; farklı PB'ler toplanmaz.
SELECT 'TPB - islem PB', islem_pb,
       SUM(islem_borc), SUM(islem_alacak), SUM(islem_borc) - SUM(islem_alacak)
FROM cevrim
GROUP BY islem_pb
ORDER BY 1, 2;

-- Beklenen: UPB ve SPB net = 0 (dengeli).
-- TPB: TRY ve USD netleri 0 DEĞİL.
--   Fis 3 (karma): USD borç 100 bir tarafta, TRY alacak 2500 diğer tarafta -> iki PB kovasına düştü.
--   Fis 4 (eksik veri): EUR satırının döviz tutarı girilmemiş -> EUR kovasına 0 yazıldı.
-- Bu, hesaplama hatası DEĞİL; ERP prosedürü de para birimi başına denge iddia etmez.
-- Mizanda "Borç = Alacak" değişmezi yalnız UPB ve SPB modlarında geçerlidir.
