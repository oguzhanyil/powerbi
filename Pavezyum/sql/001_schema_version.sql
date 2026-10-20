-- Deploy gecmisi: hangi script, hangi git commit'iyle, ne zaman, kim tarafindan calistirildi.
IF OBJECT_ID('rpt.SchemaVersion','U') IS NULL
CREATE TABLE rpt.SchemaVersion (
      Id          INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_rpt_SchemaVersion PRIMARY KEY
    , ScriptName  NVARCHAR(260)     NOT NULL
    , GitCommit   NVARCHAR(50)      NULL
    , DeployedAt  DATETIME2(0)      NOT NULL CONSTRAINT DF_rpt_SchemaVersion_DeployedAt DEFAULT SYSDATETIME()
    , DeployedBy  NVARCHAR(128)     NOT NULL CONSTRAINT DF_rpt_SchemaVersion_DeployedBy DEFAULT SUSER_SNAME()
    , Host        NVARCHAR(128)     NULL
);
GO
