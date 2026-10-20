-- Raporlama nesneleri SAP'nin dbo nesnelerinden ayri, rpt semasinda durur.
IF SCHEMA_ID('rpt') IS NULL
    EXEC('CREATE SCHEMA rpt AUTHORIZATION dbo');
GO
