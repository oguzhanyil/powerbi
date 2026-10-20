-- Ilk kurulumda (tablolar bos ise) rpt.UretimKenar / rpt.UretimParti'yi doldurur.
-- Duzenli tazeleme: sql/jobs (SQL Agent) ya da elle: EXEC rpt.UretimKenar_Yenile;
IF NOT EXISTS (SELECT 1 FROM rpt.UretimKenar)
    EXEC rpt.UretimKenar_Yenile;
GO
