-- SQL Agent job'i: rpt.UretimKenar / rpt.UretimParti tablolarini 15 dakikada bir tazeler.
-- Script hangi veritabaninda calistirilirsa (Deploy-Sql.ps1 -Env ...) job o veritabani icin kurulur.
-- Job zaten varsa dokunulmaz (gecmisi korunur). Agent servisi durdurulmussa job kurulur ama calismaz:
-- SQL Server Configuration Manager'dan "SQL Server Agent" baslatilip Automatic yapilmali.
DECLARE @db  SYSNAME       = DB_NAME();
DECLARE @job NVARCHAR(128) = N'rpt - Uretim zinciri tazeleme (' + @db + N')';

IF NOT EXISTS (SELECT 1 FROM msdb.dbo.sysjobs WHERE name = @job)
BEGIN
    EXEC msdb.dbo.sp_add_job
          @job_name = @job
        , @enabled = 1
        , @description = N'rpt.UretimKenar_Yenile: parti uretim zinciri raporu (Power BI) icin kenar ve parti tablolarini yeniler. Kaynak: powerbi repo, sql/jobs.'
        , @owner_login_name = N'sa';

    EXEC msdb.dbo.sp_add_jobstep
          @job_name = @job
        , @step_name = N'rpt.UretimKenar_Yenile'
        , @subsystem = N'TSQL'
        , @database_name = @db
        , @command = N'EXEC rpt.UretimKenar_Yenile;'
        , @retry_attempts = 1
        , @retry_interval = 1;

    EXEC msdb.dbo.sp_add_jobschedule
          @job_name = @job
        , @name = N'Her 15 dakika'
        , @freq_type = 4               -- gunluk
        , @freq_interval = 1
        , @freq_subday_type = 4        -- dakika
        , @freq_subday_interval = 15
        , @active_start_time = 0;

    EXEC msdb.dbo.sp_add_jobserver @job_name = @job, @server_name = N'(local)';
END
GO
