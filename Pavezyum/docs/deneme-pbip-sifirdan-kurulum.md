# Parti/Seri Tarihçe Raporu — Sıfırdan Kurulum Rehberi

Tarih: 2026-10-19

Bu dosya, `deneme.pbip` Power BI projesini ve onu besleyen SAP B1 addon tarafı SQL katmanını **hiçbir önceki konuşma geçmişi olmadan, sıfırdan** kurabilmek/yeniden üretebilmek için gereken HER BİLGİYİ içerir. Diğer iki dosya (`deneme-pbip-durum.md`, `deneme-pbip-kaynak-kodlar.md`) ile içerik örtüşür ama bu dosya TEK BAŞINA yeterli olacak şekilde, baştan sona bir inşa sırasıyla yazıldı.

---

## 1. Ne yapıyoruz ve neden

SAP Business One'da bir parti/seri numarasının (batch/lot) **tam üretim genealojisini** gösteren bir Power BI raporu: ham madde satın alımından başlayıp her üretim adımından (OWOR — üretim siparişi) geçerek son ürüne kadar olan TÜM zinciri gösterir.

**Kritik tasarım kararı:** Bir üretim adımı genelde BİRDEN FAZLA bileşenden oluşur (ör. 0.083 birim ham madde + 1.000 birim ara parti tek bir OWOR'da birleşiyor). Bu normal bir DAG (yönlü asiklik graf) yapısıdır, basit bir ağaç değil. Önceki/daha basit bir tasarımda (`HS_URETIM_PARTI_DUGUMLERI` — hâlâ repoda duruyor ama bu rapor ONU KULLANMIYOR, legacy) her düğüme tek bir "resmi ebeveyn" seçiliyordu (DAX `PATH()`/`PATHITEM()` tek-ebeveyn varsayımı yüzünden), bu da bilgi kaybına yol açıyordu. Kullanıcı açıkça "tüm bileşenlerin görünmesi lazım" dedi. Çözüm: DAX `PATH()` yerine **SQL'de bir özyinelemeli (recursive) CTE** ile her düğümü, kendisine ULAŞAN HER YOL için ayrı bir satır olarak üretmek (aynı parti, farklı ebeveyn dallarının altında birden fazla kez görünebilir).

## 2. Ön koşullar — SAP B1 şema bilgisi

Bu rapor şu SAP B1 standart tablolarını/kavramlarını kullanır (hiçbiri bu projede oluşturulmuyor, SAP B1'in kendi şeması):

- **OWOR** — Üretim siparişleri (production orders). `DocEntry`, `DocNum`, `CmpltQty` (tamamlanan miktar), `PostDate`, `Type` kolonları kullanılıyor.
- **OBVL / OIVL / ILM1 / OITM / OBTN / OSRN** — Parti (batch) ve seri (serial) değerleme/hareket motoru. `OBVL`=parti değer hareketleri, `OIVL`=stok değer hareketleri, `ILM1`=envanter hareket katmanı, `OBTN`/`OSRN`=parti/seri numara tabloları. Bunlar üzerinden bir partinin hangi OWOR'a Tüketim (CostMethod='B' => OBVL, değilse OIVL/ILM1 üzerinden) ya da Üretim (Type pozitif) olarak katıldığı çözülüyor — `HS_URETIM_PARTI_KENARLARI` view'ının kalbi burası.
- **OPCH / OPDN** — Satın Alma Faturası (TransType 18) / Satın Alma Sip. Mal Girişi (TransType 20) başlıkları. `CardCode`, `CardName`, `DocDate`, `DocNum` — ham maddenin KÖKEN (tedarikçi) bilgisi buradan çözülüyor.
- **OITM** — Kalem master, `ItemName`, `ManBtchNum` (parti takibi mi seri takibi mi — B/S ayrımı).

## 3. Mimari — iki katmanlı SQL tasarımı

- **Katman 1 — `HS_URETIM_PARTI_KENARLARI` (VIEW):** Ham OWOR/parti/seri hareketlerinden KENAR listesi üretir (Parent kalem → Child kalem, hangi OWOR üzerinden, ne kadar tüketildi/üretildi).
- **Katman 2 — `HS_URETIM_PARTI_YOLLARI` (PROCEDURE):** Katman 1'i (`#Kenarlar` olarak materyalize edip) kullanarak, KÖKTEN İLERİ doğru özyinelemeli (recursive) CTE ile TÜM yolları (root-to-leaf paths) tek tek satıra çevirir.
- **Katman 3 — Power BI (`model.bim` + `report.json`):** Katman 2'yi Import modunda çeker, Matrix görselinde Lvl1..12 drill-down hiyerarşisi + ISINSCOPE tabanlı seviye-duyarlı DAX ölçüleri kurar.

Akış: `HS_URETIM_PARTI_KENARLARI` → `HS_URETIM_PARTI_YOLLARI` → Power BI (`model.bim` + `report.json`).

## 4. Katman 1: `HS_URETIM_PARTI_KENARLARI` (VIEW) — kenar listesi

**Ne işe yarar:** Her satır bir "kenar" temsil eder: bir Parent kalem (tüketilen bileşen) → bir Child kalem (o bileşenin katıldığı OWOR'un ürettiği yeni parti), hangi OWOR üzerinden, ne kadar tüketildi (`TuketilenMiktar`) ve ne kadar üretildi (`UretilenMiktar`). İki alt sorgunun UNION'u: A) `CostMethod='B'` olan kalemler için `OBVL`/`OILM`, B) diğerleri için `OIVL`/`IVL1`/`OILM`/`ILM1` (+ `OBTN`/`OSRN` ile parti/seri numarası çözümü). Sonra bu "Tüketim" ve "Üretim" hareketleri aynı `OwrDocEntry` üzerinden eşleştirilip (`JOIN Tuketim P ON ... JOIN Uretim C ON P.OwrDocEntry = C.OwrDocEntry`) kenar listesi oluşuyor.

**C# kaynağı:** `ClassLayer/UserForms/UretimTakipSql.cs` → `GetUretimPartiKenarlariSQL` metodu.

```csharp
        /// <summary>
        /// İleri yönlü (satın alınan/herhangi bir parti -> onu tüketen Üretim Emri ->
        /// o emrin ürettiği YENİ parti) izlenebilirlik kenarları -- [[HS_URETIM_URETEN_BELGE]]'nin
        /// TERSİ: orada bir partiden GERİYE (onu üreten TEK emre, TOP 1) gidiliyordu; burada
        /// ŞİRKET ÇAPINDA, TEK GEÇİŞTE, her üretim emri için tükettiği parti(ler) ile
        /// ürettiği parti(ler) arasındaki TÜM kenarlar üretiliyor -- C# tarafında özyineleme
        /// YOK, Power BI'ın kendi parent-child (PATH/PATHITEM) mekanizması bu düz kenar
        /// listesinden değişken derinlikte ağacı kendisi kuruyor.
        ///
        /// [[OINMBatchSql]]'in 4 dallı motorunun SADECE A (OBVL/CostMethod-B) ve B
        /// (ILM1-doğrudan) dalları kullanılıyor -- C/D'nin gerçek bir parti kimliği yok,
        /// zincirde düğüm olamaz. Para birimi dönüşümü ve kümülatif bakiye hesabı da YOK --
        /// bu rapor sadece miktar/kimlik izliyor. Performans için erken "TransType IN (59,60)"
        /// filtresi eklendi (mevcut motorda yok, çünkü o @ItemCode ile daralıyordu) -- A dalında
        /// OBVL.DocType üzerinde doğrudan, B dalında OILM alt sorgusu sürücü tablo yapılarak.
        ///
        /// IGE1/IGN1 join'i DocEntry+LineNum (sadece DocEntry DEĞİL) üzerinden -- aksi halde
        /// aynı belgenin farklı satırları farklı üretim emirlerine bağlıysa yanlış eşleşme
        /// olur. DEMO'da canlı doğrulandı: hem OBVL.DocLineNum hem OIVL.DocLineNum, aynı
        /// belge+kalem için IGE1/IGN1.LineNum ile BİREBİR hizalı (ör. DocEntry 205 ItemCode
        /// ENF002 -> DocLineNum=2=IGE1.LineNum=2; DocEntry 224 ItemCode C00011 -> DocLineNum=8
        /// =IGE1.LineNum=8).
        ///
        /// Demontaj (Type='D') emirlerinde özel dallanma YOK -- hangi taraf IGE1'de (tüketilen)
        /// ise otomatik ebeveyn, hangi taraf IGN1'de (üretilen) ise otomatik çocuk oluyor.
        ///
        /// BİLİNÇLİ sınırlama: bir emir birden fazla bileşen partisi tüketip TEK bir çıkış
        /// partisi üretirse (veya tersi), bu VIEW o kadar kenar üretir (çok-ebeveynli/DAG,
        /// katı tek-ebeveynli ağaç DEĞİL) -- gerçek durumun doğru yansıması, hata değil.
        /// Power BI tarafında birincil ebeveyn seçimi/köprü tablo modeli ayrı bir karar.
        ///
        /// Kolonlar: ParentItemCode, ParentItemName, ParentDistNumber, ParentTakipTipi('B'/'S'),
        /// OwrDocEntry, OwrDocNum, OwrPostDate, OwrType, TuketilenMiktar, ChildItemCode,
        /// ChildItemName, ChildDistNumber, ChildTakipTipi, UretilenMiktar.
        /// </summary>
        public static string GetUretimPartiKenarlariSQL(string Preparetype)
        {
            string prefix = (Preparetype == "C") ? "CREATE " : "ALTER ";
            string sql = @"
                  VIEW dbo.HS_URETIM_PARTI_KENARLARI
AS
WITH BranchRows AS (
    -- A) CostMethod='B' -> OBVL, erken filtre: OBVL'nin kendi DocType'ı
    SELECT T0.ItemCode, ISNULL(T0.DistNumber,'') AS DistNumber, T0.DocLineNum,
           T2.DocEntry, T2.TransType, T0.Quantity AS Quantity, 0 AS QtySigned, T0.InvValue AS TransValue
    FROM OBVL T0
    JOIN OILM T2 ON T0.ILMEntry = T2.MessageID
    WHERE T0.DocType IN (59,60)
        AND NOT (T0.DistNumber IS NULL AND T0.InvValue = 0 AND T0.Quantity = 0)

    UNION ALL

    -- B) ManBtchNum/ManSerNum='Y' AND CostMethod<>'B' -> ILM1 dogrudan, erken filtre:
    -- OILM (TransType sadece burada var) once filtrelenip surucu tablo yapiliyor.
    SELECT T4.ItemCode, ISNULL(OBTN.DistNumber, OSRN.DistNumber) AS DistNumber, T0.DocLineNum,
           T4.DocEntry, T4.TransType,
           (ISNULL(T1.LayerInQty,0) - ISNULL(T1.LayerOutQ,0)) AS Quantity, 1 AS QtySigned, T1.TransValue AS TransValue
    FROM (SELECT * FROM OILM WHERE TransType IN (59,60)) T4
    JOIN OIVL T0 ON T0.MessageID = T4.MessageID
    JOIN IVL1 T1 ON T0.TransSeq = T1.TransSeq
    JOIN ILM1 T5 ON T5.MessageID = T4.MessageID
    LEFT JOIN OBTN ON T5.MdAbsEntry = OBTN.AbsEntry AND T5.SysNumber = OBTN.SysNumber
    LEFT JOIN OSRN ON T5.MdAbsEntry = OSRN.AbsEntry AND T5.SysNumber = OSRN.SysNumber
    WHERE T0.CostMethod <> 'B'
        AND NOT (T1.TransValue = 0 AND (ISNULL(T1.LayerInQty,0) - ISNULL(T1.LayerOutQ,0)) = 0)
),
Gercek AS (
    -- Isaret duzeltmesi [[OINMBatchSql]]'in final SELECT'inden BIREBIR tasindi.
    SELECT BR.ItemCode, BR.DistNumber, BR.DocLineNum, BR.DocEntry, BR.TransType,
           CASE WHEN QtySigned = 1 THEN Quantity ELSE Quantity * (CASE WHEN TransValue <> 0 THEN (CASE WHEN TransValue < 0 THEN -1 ELSE 1 END) WHEN TransType IN (13,15,19,21,60) THEN -1 ELSE 1 END) END AS QuantitySigned
    FROM BranchRows BR
    WHERE BR.DistNumber <> ''
),
Tuketim AS (
    -- Ebeveyn/tuketilen taraf -- IGE1, DocEntry+LineNum (sadece DocEntry DEGIL).
    SELECT G.ItemCode, G.DistNumber, G.QuantitySigned, IGE1.BaseEntry AS OwrDocEntry
    FROM Gercek G
    JOIN IGE1 ON IGE1.DocEntry = G.DocEntry AND IGE1.LineNum = G.DocLineNum AND IGE1.BaseType = 202
    WHERE G.TransType = 60
),
Uretim AS (
    -- Cocuk/uretilen taraf -- IGN1, DocEntry+LineNum (sadece DocEntry DEGIL).
    SELECT G.ItemCode, G.DistNumber, G.QuantitySigned, IGN1.BaseEntry AS OwrDocEntry
    FROM Gercek G
    JOIN IGN1 ON IGN1.DocEntry = G.DocEntry AND IGN1.LineNum = G.DocLineNum AND IGN1.BaseType = 202
    WHERE G.TransType = 59
)
SELECT
      P.ItemCode                                        AS ParentItemCode
    , OITM_P.ItemName                                    AS ParentItemName
    , P.DistNumber                                       AS ParentDistNumber
    , CASE WHEN OITM_P.ManBtchNum = 'Y' THEN 'B' ELSE 'S' END AS ParentTakipTipi
    , W.DocEntry                                         AS OwrDocEntry
    , W.DocNum                                           AS OwrDocNum
    , W.PostDate                                         AS OwrPostDate
    , W.Type                                             AS OwrType
    , SUM(ABS(P.QuantitySigned))                         AS TuketilenMiktar
    , C.ItemCode                                         AS ChildItemCode
    , OITM_C.ItemName                                    AS ChildItemName
    , C.DistNumber                                       AS ChildDistNumber
    , CASE WHEN OITM_C.ManBtchNum = 'Y' THEN 'B' ELSE 'S' END AS ChildTakipTipi
    , SUM(ABS(C.QuantitySigned))                         AS UretilenMiktar
FROM Tuketim P
JOIN Uretim C ON P.OwrDocEntry = C.OwrDocEntry
JOIN OWOR W ON W.DocEntry = P.OwrDocEntry
LEFT JOIN OITM OITM_P ON OITM_P.ItemCode = P.ItemCode
LEFT JOIN OITM OITM_C ON OITM_C.ItemCode = C.ItemCode
GROUP BY P.ItemCode, OITM_P.ItemName, P.DistNumber, OITM_P.ManBtchNum,
         W.DocEntry, W.DocNum, W.PostDate, W.Type,
         C.ItemCode, OITM_C.ItemName, C.DistNumber, OITM_C.ManBtchNum
";
            return prefix + sql;
        }

```


**Dağıtılabilir T-SQL script** (doğrudan `sqlcmd -i` ile çalıştırılabilir — dosyayı UTF-8 BOM ile kaydetmeyi unutmayın, bkz. Bölüm 8):

```sql
IF OBJECT_ID('dbo.HS_URETIM_PARTI_KENARLARI','V') IS NOT NULL
    DROP VIEW dbo.HS_URETIM_PARTI_KENARLARI;
GO
CREATE
                  VIEW dbo.HS_URETIM_PARTI_KENARLARI
AS
WITH BranchRows AS (
    -- A) CostMethod='B' -> OBVL, erken filtre: OBVL'nin kendi DocType'ı
    SELECT T0.ItemCode, ISNULL(T0.DistNumber,'') AS DistNumber, T0.DocLineNum,
           T2.DocEntry, T2.TransType, T0.Quantity AS Quantity, 0 AS QtySigned, T0.InvValue AS TransValue
    FROM OBVL T0
    JOIN OILM T2 ON T0.ILMEntry = T2.MessageID
    WHERE T0.DocType IN (59,60)
        AND NOT (T0.DistNumber IS NULL AND T0.InvValue = 0 AND T0.Quantity = 0)

    UNION ALL

    -- B) ManBtchNum/ManSerNum='Y' AND CostMethod<>'B' -> ILM1 dogrudan, erken filtre:
    -- OILM (TransType sadece burada var) once filtrelenip surucu tablo yapiliyor.
    SELECT T4.ItemCode, ISNULL(OBTN.DistNumber, OSRN.DistNumber) AS DistNumber, T0.DocLineNum,
           T4.DocEntry, T4.TransType,
           (ISNULL(T1.LayerInQty,0) - ISNULL(T1.LayerOutQ,0)) AS Quantity, 1 AS QtySigned, T1.TransValue AS TransValue
    FROM (SELECT * FROM OILM WHERE TransType IN (59,60)) T4
    JOIN OIVL T0 ON T0.MessageID = T4.MessageID
    JOIN IVL1 T1 ON T0.TransSeq = T1.TransSeq
    JOIN ILM1 T5 ON T5.MessageID = T4.MessageID
    LEFT JOIN OBTN ON T5.MdAbsEntry = OBTN.AbsEntry AND T5.SysNumber = OBTN.SysNumber
    LEFT JOIN OSRN ON T5.MdAbsEntry = OSRN.AbsEntry AND T5.SysNumber = OSRN.SysNumber
    WHERE T0.CostMethod <> 'B'
        AND NOT (T1.TransValue = 0 AND (ISNULL(T1.LayerInQty,0) - ISNULL(T1.LayerOutQ,0)) = 0)
),
Gercek AS (
    -- Isaret duzeltmesi [[OINMBatchSql]]'in final SELECT'inden BIREBIR tasindi.
    SELECT BR.ItemCode, BR.DistNumber, BR.DocLineNum, BR.DocEntry, BR.TransType,
           CASE WHEN QtySigned = 1 THEN Quantity ELSE Quantity * (CASE WHEN TransValue <> 0 THEN (CASE WHEN TransValue < 0 THEN -1 ELSE 1 END) WHEN TransType IN (13,15,19,21,60) THEN -1 ELSE 1 END) END AS QuantitySigned
    FROM BranchRows BR
    WHERE BR.DistNumber <> ''
),
Tuketim AS (
    -- Ebeveyn/tuketilen taraf -- IGE1, DocEntry+LineNum (sadece DocEntry DEGIL).
    SELECT G.ItemCode, G.DistNumber, G.QuantitySigned, IGE1.BaseEntry AS OwrDocEntry
    FROM Gercek G
    JOIN IGE1 ON IGE1.DocEntry = G.DocEntry AND IGE1.LineNum = G.DocLineNum AND IGE1.BaseType = 202
    WHERE G.TransType = 60
),
Uretim AS (
    -- Cocuk/uretilen taraf -- IGN1, DocEntry+LineNum (sadece DocEntry DEGIL).
    SELECT G.ItemCode, G.DistNumber, G.QuantitySigned, IGN1.BaseEntry AS OwrDocEntry
    FROM Gercek G
    JOIN IGN1 ON IGN1.DocEntry = G.DocEntry AND IGN1.LineNum = G.DocLineNum AND IGN1.BaseType = 202
    WHERE G.TransType = 59
)
SELECT
      P.ItemCode                                        AS ParentItemCode
    , OITM_P.ItemName                                    AS ParentItemName
    , P.DistNumber                                       AS ParentDistNumber
    , CASE WHEN OITM_P.ManBtchNum = 'Y' THEN 'B' ELSE 'S' END AS ParentTakipTipi
    , W.DocEntry                                         AS OwrDocEntry
    , W.DocNum                                           AS OwrDocNum
    , W.PostDate                                         AS OwrPostDate
    , W.Type                                             AS OwrType
    , SUM(ABS(P.QuantitySigned))                         AS TuketilenMiktar
    , C.ItemCode                                         AS ChildItemCode
    , OITM_C.ItemName                                    AS ChildItemName
    , C.DistNumber                                       AS ChildDistNumber
    , CASE WHEN OITM_C.ManBtchNum = 'Y' THEN 'B' ELSE 'S' END AS ChildTakipTipi
    , SUM(ABS(C.QuantitySigned))                         AS UretilenMiktar
FROM Tuketim P
JOIN Uretim C ON P.OwrDocEntry = C.OwrDocEntry
JOIN OWOR W ON W.DocEntry = P.OwrDocEntry
LEFT JOIN OITM OITM_P ON OITM_P.ItemCode = P.ItemCode
LEFT JOIN OITM OITM_C ON OITM_C.ItemCode = C.ItemCode
GROUP BY P.ItemCode, OITM_P.ItemName, P.DistNumber, OITM_P.ManBtchNum,
         W.DocEntry, W.DocNum, W.PostDate, W.Type,
         C.ItemCode, OITM_C.ItemName, C.DistNumber, OITM_C.ManBtchNum

GO

```


## 5. Katman 2: `HS_URETIM_PARTI_YOLLARI` (PROCEDURE) — yol enumerasyonu

**Ne işe yarar / tasarım kararları:**

1. `#Kenarlar` — Katman 1'in (`HS_URETIM_PARTI_KENARLARI`) temp tabloya materyalize edilmiş hali (performans için, proc her çalıştığında bir kez; `ParentItemCode/ParentDistNumber` ve `ChildItemCode/ChildDistNumber` üzerinde index).
2. `KalemTuketim` — her kalemin toplam tüketilen miktarını ÖNCEDEN hesaplayan, özyineleme-DIŞI bir CTE. **Neden ayrı:** SQL Server'ın recursive CTE'sinin özyinelemeli kısmında aggregate fonksiyon (SUM), subquery VE outer join KESİNLİKLE YASAK (sırasıyla Msg 467, Msg 462 hatası verir) — bu yüzden SUM burada bir kez hesaplanıp `Yol` içinde sade bir INNER JOIN ile okunuyor.
3. `Kok` — hiçbir zaman "Child" olarak görünmeyen (yani hiç üretilmemiş, ham madde) kalemler.
4. `Yol` — recursive CTE. Her kökten başlayıp `#Kenarlar` üzerinden ileri gidiyor (bu partiyi tüketen OWOR'un ürettiği yeni parti). Döngü koruması: yol kendi içinde zaten varsa durur (`CHARINDEX` ile sınır karakterli alt-dize arama). Derinlik sınırı 12 (`WHERE Y.Derinlik < 12`).
   - `Seviye1..12`, `ItemAdi1..12`, `SiparisNo1..12`, `TipArr1..12`, `TuketilenMiktarArr1..12`, `UretilenMiktarArr1..12` — hepsi PARALEL diziler, her biri o adımda eklenen düğümün KENDİ bilgisini taşır (12 sabit kolon, pivot/split fonksiyonu YOK — kod tabanının STRING_SPLIT/XML.nodes() kullanmama kararıyla tutarlı).
5. Final SELECT'te **ters-çevirme** yapılıyor: `Lvl[k] = Seviye[Derinlik-k+1]` — yani **Lvl1 HER ZAMAN yolun nihai/son ürünü**, Lvl sayısı arttıkça hammaddeye doğru gidiliyor. Aynı ters-çevirme `ItemAdiLvl`, `SiparisNoLvl`, `TipLvl`, `TuketilenMiktarLvl`, `UretilenMiktarLvl`, `MiktarLvl` (1..12) için de uygulanıyor — bunlar Power BI tarafında ISINSCOPE ölçüleri tarafından okunacak (bkz. Bölüm 6).
6. Köken (satın alma) bilgisi — `KokHareket`/`KokKaynak` CTE'leri, kökün (ilk ham maddenin) tedarikçi/belge/tarih bilgisini çözüyor; final SELECT'te `Y.KokItemCode`/`Y.KokDistNumber` üzerinden LEFT JOIN ediliyor (Derinlik=1 şartı KASITLI OLARAK YOK — her satır kendi gerçek kökünün bilgisini taşımalı, Matrix'te sadece tam kök seviyesine inilince görünsün mantığı `HASONEVALUE(YolID)` guard'lı DAX ölçüsüne taşındı).

**Toplam satır sayısı:** ~238.816 (Test_Berrmak'ta ölçüldü, derinlik arttıkça önce artıp sonra azalıyor, patlama riski yok).

**C# kaynağı:** `ClassLayer/UserForms/UretimTakipSql.cs` → `GetUretimPartiYollariSQL` metodu (satır ~562-1222).

```csharp
        /// <summary>
        /// [[GetUretimPartiDugumleriSQL]]'in YANINA eklenen, ESKİSİNİ DEĞİŞTİRMEYEN bir
        /// alternatif: orada her düğüme TEK bir kanonik ebeveyn seçiliyordu (DAX PATH() tek
        /// ebeveyn varsayıyor diye) -- bu YÜZDEN bir düğümün ikincil bileşenleri (ör. OWOR
        /// 27795'in iki bileşeninden sadece 1.000 birim tüketilen gösterilip, 0.083 birim
        /// tüketilen hammadde Matrix'ten KAYBOLUYORDU). Kullanıcı AÇIKÇA "tüm bileşenlerin
        /// görünmesi lazım" dedi -- bu metod, Seviye1..12'yi artık DAX'ta DEĞİL, burada
        /// (SQL'de) bir ÖZYİNELEMELİ CTE ile hesaplıyor: aynı parti, kendisine ulaşan HER
        /// FARKLI YOL için birden fazla satırda tekrar edebiliyor (DAG'ın gerçek çok-ebeveyn
        /// yapısı kaybolmuyor).
        ///
        /// Satır sayısı riski ÖLÇÜLDÜ (canlı, Test_Berrmak): bazı partiler 1185 farklı emre
        /// dağılmış (fan-out), bazıları 106 farklı bileşenden oluşmuş (fan-in) -- teorik
        /// olarak zincirlenirse patlayabilirdi. Gerçek veride ölçüm: derinlik arttıkça satır
        /// sayısı ~52.558'e (derinlik 4) çıkıp sonra hızla düşüyor (yollar doğal olarak
        /// bitiyor), TOPLAM ~240.000 satır -- güvenle uygulanabilir.
        ///
        /// Döngü koruması: eski [[GetUretimPartiDugumleriSQL]]'deki `DonguTespiti` SADECE
        /// bilinen 1 tane 2-düğümlü döngüyü hedefliyordu (kanonik-ebeveyn seçimine özel bir
        /// yama). Burada daha genel bir çözüm var: yol dizesine (`YolAnahtar`) her düğüm
        /// CHAR(31) (birim ayracı) ile sarılarak ekleniyor, bir sonraki adımda eklenecek
        /// çocuk zaten KENDİ YOLUNDA varsa (`CHARINDEX` ile tam-token eşleşmesi) o yol orada
        /// durduruluyor -- HERHANGİ boyuttaki döngüyü çözer, özel bir vaka değil.
        ///
        /// Derinlik sınırı 12 (`WHERE Derinlik &lt; 12`) -- GERÇEK sınırlayıcı budur,
        /// `OPTION (MAXRECURSION 20)` sadece ek güvenlik ağı (asıl sınırı o uygulamıyor,
        /// aşılırsa sert hata verir). 12'de hâlâ ileri gidilebilecek bir dal varsa
        /// `KesildiMi=1` işaretlenir (ölçümde pratikte neredeyse hiç olmuyor).
        ///
        /// Köken (satın alma) bilgisi -- [[GetUretimPartiDugumleriSQL]]'deki AYNI
        /// KokHareket/KokKaynak mantığı -- ÖZYİNELEMENİN İÇİNDE DEĞİL, sonuçta kökün sabit
        /// kimliğine (KokItemCode/KokDistNumber, özyineleme boyunca değişmeden taşınan) göre
        /// JOIN ediliyor; 12 kez yeniden hesaplamaya gerek yok.
        ///
        /// ⚠️ KRİTİK -- Power BI tarafında: bu tabloda aynı üretim-tüketim KENARI, kendisinden
        /// sonra birden fazla yol dallanıyorsa BİRDEN FAZLA satırda tekrar eder. Bu yüzden
        /// Sum(TuketilenMiktar)/Sum(UretilenMiktar) gibi toplamlar burada ÇİFT SAYABİLİR --
        /// bu iki ölçü hâlâ tekrarsız olan [[GetUretimPartiKenarlariSQL]]'den beslenmeli, bu
        /// tablo SADECE ağaç görünümü (Seviye1-12 + hangi partiler) için kullanılmalı.
        ///
        /// Kolonlar: YolID (bu spesifik yolun kendi anahtarı -- NodeKey DEĞİL, çünkü aynı
        /// parti birden fazla YolID'de görünebilir), Derinlik, KesildiMi, ItemCode,
        /// DistNumber, TakipTipi (bu yolun UCUNDAKİ/son düğüm -- nihai ürün), Lvl1..Lvl12,
        /// ItemAdiLvl1..ItemAdiLvl12 (Lvl[k]'nin okunur kalem adı), SiparisNoLvl1..
        /// SiparisNoLvl12 (Lvl[k]'yi üreten OWOR -- kökte NULL), OwrDocEntry, OwrPostDate,
        /// Tip ('H'/'M'/'YM' -- bu satırın KENDİ kaleminin rolü, aşağıda ayrıntılı),
        /// TuketilenMiktar (bu kalemin TOPLAM tüketilen miktarı -- 'M' için NULL),
        /// UretilenMiktar (= Miktar/OWOR.CmpltQty -- 'H' için NULL), Miktar (OWOR.CmpltQty --
        /// bu satırın kendi üretim siparişinin tamamlanan miktarı, kökte NULL),
        /// KokenBelgeTuru, KokenBelgeNo, KokenTedarikci, KokenTarih
        /// ([[GetUretimPartiDugumleriSQL]] ile aynı anlam).
        ///
        /// Tip ve TuketilenMiktar/UretilenMiktar -- kullanıcı isteği: H (Ham Madde) = hiç
        /// üretilmemiş (kök), SADECE tüketilen miktarı olabilir. M (Mamül) = üretilmiş AMA
        /// hiçbir zaman başka bir üretime bileşen olarak girmemiş (nihai ürün), SADECE
        /// üretilen miktarı (CmpltQty) olabilir. YM (Yarı Mamül) = üretilmiş VE başka bir
        /// üretime de bileşen olmuş, HEM üretilen HEM tüketilen miktarı olabilir. Eski
        /// TuketilenMiktar/UretilenMiktar tanımı ("beni üreten kenarın -- yani bileşenimin
        /// tüketilen miktarı, benim üretilen miktarım") bu sınıflandırmayla UYUMSUZDU (kök/H
        /// satırlarda ikisi de NULL kalıyordu) -- yeniden tanımlandı: TuketilenMiktar artık
        /// bu kalemin [[GetUretimPartiKenarlariSQL]]'de PARENT olarak göründüğü TÜM
        /// kenarların TOPLAMI (şirket çapında, bu YolID'ye özgü değil -- Miktar/OWOR.CmpltQty
        /// gibi, bu yüzden Power BI'da da AYNI Max toplama mantığı kullanılmalı, Sum değil).
        /// UretilenMiktar artık doğrudan Miktar'ın (OW.CmpltQty) AYNISI.
        ///
        /// Lvl1..Lvl12 (eski adı Adim1..12, kullanıcı tercihiyle Lvl'ye çevrildi) -- YÖN
        /// TERSİNE: kullanıcı geri bildirimi ("elimde nihai ürün var, hammaddeye GERİYE
        /// gitmek istiyorum, mevcut sıra ters mantık") sonrası, gösterim sırası kök-önce'den
        /// NİHAİ-ÜRÜN-ÖNCE'ye çevrildi. Lvl1 HER ZAMAN bu yolun nihai ürünü (ItemCode+
        /// DistNumber ile aynı) -- eski Seviye1..12'de nihai ürün yolun uzunluğuna göre
        /// farklı kolonda çıkıyordu (bazen Seviye3, bazen Seviye9), bu da onu her zaman
        /// bulunabilir kılmıyordu. Lvl sayısı arttıkça hammaddeye/köke doğru gidilir
        /// (`Lvl[k] = eski Seviye[Derinlik-k+1]`) -- özyineleme mantığı DEĞİŞMEDİ, sadece
        /// Derinlik'e göre final SELECT'te indeks ters çevrildi.
        ///
        /// Üretim siparişi (OWOR) no'su -- kullanıcı önce "12 ayrı OwrDocNum kolonu ekleyelim"
        /// dedi, canlı denendi, sonra "12 docnum mantıklı değil, birleştirerek getirelim"
        /// diye DÜZELTTİ -- her Lvl[k] (k&gt;=2) metninin SONUNA, o adımı üreten OWOR
        /// `' (OWOR &lt;no&gt;)'` olarak GÖMÜLÜYOR (ayrı SiparisNo1..12 dizisi kaldırıldı,
        /// gömme işlemi doğrudan Yol CTE'sinin Seviye2..12'sini oluşturduğu adımda yapılıyor).
        /// Lvl1 için de aynı ekleme Y.OwrDocNum kullanılarak final SELECT'te yapılıyor --
        /// kökte (Y.OwrDocNum NULL) ek yok, sadece çıplak ItemCode::DistNumber.
        ///
        /// ItemAdiLvl1..12 / SiparisNoLvl1..12 -- kullanıcı AYRI "ItemName"/"UretimNo"
        /// kolonları istedi ama düz tek kolon (Y.ItemCode'un/Y.OwrDocNum'un kendi değeri)
        /// HER Lvl seviyesinde AYNI (sadece Lvl1'in) değeri YANLIŞLIKLA tekrarlıyordu --
        /// çünkü bir kolon, Matrix'in hangi Lvl'de durduğunu bilemez. Çözüm: Seviye1..12'nin
        /// PARALELİ olan ItemAdi1..12 (#Kenarlar'ın zaten taşıdığı ParentItemName/
        /// ChildItemName'den, Seviye ile AYNI özyinelemede dolduruluyor) ve SiparisNo1..12
        /// (eski, "12 docnum mantıklı değil" diye kaldırılan dizinin AYNISI, bu sefer farklı
        /// bir amaçla geri eklendi), final SELECT'te Lvl[k] ile BİREBİR AYNI ters-çevirme
        /// deseniyle ItemAdiLvl[k]/SiparisNoLvl[k]'ye dönüştürülüyor. Power BI tarafında
        /// `ISINSCOPE(Lvl[k])` ile hangi seviyede durulduğu anlaşılıp DOĞRU ItemAdiLvl[k]/
        /// SiparisNoLvl[k] döndürülüyor (bkz. model.bim DAX ölçüleri).
        ///
        /// TipLvl1..12 / TuketilenMiktarLvl1..12 / UretilenMiktarLvl1..12 / MiktarLvl1..12 --
        /// kullanıcı geri bildirimi: düz tek bir Tip/TuketilenMiktar/UretilenMiktar/Miktar
        /// kolonu HER satırda SADECE Y.ItemCode/DistNumber'in (= Lvl1, yolun nihai ürünü)
        /// değerini taşıyordu -- Matrix'te Lvl2+ seviyelere inildiğinde de o nihai ürünün
        /// değeri YANLIŞLIKLA tekrar tekrar görünüyordu (örn. "KSA400002406::OGZ_2" 4 farklı
        /// yoldan ulaşılıyordu, her birinde UretilenMiktar=1 görünmesi gerekirken Sum ile 4
        /// toplanıyordu; altındaki ham madde kalemleri de kendi H tipini/1'lik tüketilen
        /// miktarını değil, OGZ_2'nin M/boş değerlerini miras alıyordu). Çözüm ItemAdiLvl/
        /// SiparisNoLvl ile AYNI: TipArr1..12/TuketilenMiktarArr1..12/UretilenMiktarArr1..12
        /// (Seviye1..12'nin paraleli, Yol CTE'sinde dolduruluyor) final SELECT'te ters-çevirme
        /// ile TipLvl[k]/TuketilenMiktarLvl[k]/UretilenMiktarLvl[k]'ye dönüştürülüyor, Power
        /// BI'da ISINSCOPE ile doğru seviyenin kendi değeri döndürülüyor (bkz. model.bim).
        /// MiktarLvl, UretilenMiktarLvl ile AYNI değeri (OWOR.CmpltQty) taşır -- kullanıcı
        /// "ayrı kolon olsun" dediği için ikisi de korunuyor.
        /// </summary>
        public static string GetUretimPartiYollariSQL(string Preparetype)
        {
            string prefix = (Preparetype == "C") ? "CREATE " : "ALTER ";
            string sql = @"
                      PROCEDURE dbo.HS_URETIM_PARTI_YOLLARI
AS
BEGIN
    SET FMTONLY OFF;
    SET NOCOUNT ON;

    IF OBJECT_ID('tempdb..#Kenarlar') IS NOT NULL DROP TABLE #Kenarlar;
    SELECT * INTO #Kenarlar FROM dbo.HS_URETIM_PARTI_KENARLARI;
    CREATE CLUSTERED INDEX IX_Kenarlar_Parent ON #Kenarlar (ParentItemCode, ParentDistNumber);
    CREATE NONCLUSTERED INDEX IX_Kenarlar_Child ON #Kenarlar (ChildItemCode, ChildDistNumber);

    ;WITH KalemTuketim AS (
        -- Her ItemCode/DistNumber'in (Child olarak #Kenarlar'da gorunen -- yani en az bir
        -- OWOR ile uretilmis -- HER kalemin) KENDI toplam tuketilen miktari ve tekrar
        -- tuketilmis mi bayragi -- TEK SEFERDE onceden hesaplaniyor. SQL Server, recursive
        -- CTE'nin (Yol) OZYINELEMELI kismindan aggregate fonksiyona, subquery'ye VE outer
        -- join'e izin vermiyor (Msg 467 / Msg 462) -- bu yuzden SUM burada, Yol'un DISINDA,
        -- bir kez hesaplanip; alt sorgu U, #Kenarlar'daki HER Child icin bir satir garanti
        -- ediyor (LEFT JOIN burada da Yol disi, serbest) -- boylece Yol'un ozyinelemeli
        -- kisminda INNER JOIN yeterli olup disinda kalan satir riski yok.
        SELECT U.ItemCode, U.DistNumber, T.TuketilenMiktarKendi,
               CASE WHEN T.ItemCode IS NULL THEN 0 ELSE 1 END AS TekrarTuketilmis
        FROM (SELECT DISTINCT ChildItemCode AS ItemCode, ChildDistNumber AS DistNumber FROM #Kenarlar) U
        LEFT JOIN (
            SELECT K.ParentItemCode AS ItemCode, K.ParentDistNumber AS DistNumber, CAST(SUM(K.TuketilenMiktar) AS FLOAT) AS TuketilenMiktarKendi
            FROM #Kenarlar K
            GROUP BY K.ParentItemCode, K.ParentDistNumber
        ) T ON T.ItemCode = U.ItemCode AND T.DistNumber = U.DistNumber
    ),
    Kok AS (
        -- Kok partiler: sadece ebeveyn olarak gorunen, hic cocuk olarak gorunmeyen partiler.
        -- ParentItemName (#Kenarlar'da zaten var -- HS_URETIM_PARTI_KENARLARI'den) = kok
        -- kalemin okunur adi.
        SELECT DISTINCT K.ParentItemCode AS ItemCode, K.ParentDistNumber AS DistNumber, K.ParentTakipTipi AS TakipTipi, K.ParentItemName AS ItemAdi
        FROM #Kenarlar K
        WHERE NOT EXISTS (
            SELECT 1 FROM #Kenarlar K2
            WHERE K2.ChildItemCode = K.ParentItemCode AND K2.ChildDistNumber = K.ParentDistNumber
        )
    ),
    Yol AS (
        -- Taban: her kok kendi yolunun 1. (ve suan icin tek) dugumu.
        SELECT
              CAST(ItemCode AS NVARCHAR(50))                                   AS ItemCode
            , CAST(DistNumber AS NVARCHAR(254))                                AS DistNumber
            , TakipTipi
            , 1                                                                 AS Derinlik
            , CAST(NULL AS INT)                                                 AS OwrDocEntry
            , CAST(NULL AS INT)                                                 AS OwrDocNum
            , CAST(NULL AS DATETIME)                                           AS OwrPostDate
            , CAST(ItemCode AS NVARCHAR(50))                                   AS KokItemCode
            , CAST(DistNumber AS NVARCHAR(254))                                AS KokDistNumber
            , CAST(ItemCode + '::' + DistNumber AS NVARCHAR(600))              AS Seviye1
            , CAST(NULL AS NVARCHAR(600)) AS Seviye2,  CAST(NULL AS NVARCHAR(600)) AS Seviye3
            , CAST(NULL AS NVARCHAR(600)) AS Seviye4,  CAST(NULL AS NVARCHAR(600)) AS Seviye5
            , CAST(NULL AS NVARCHAR(600)) AS Seviye6,  CAST(NULL AS NVARCHAR(600)) AS Seviye7
            , CAST(NULL AS NVARCHAR(600)) AS Seviye8,  CAST(NULL AS NVARCHAR(600)) AS Seviye9
            , CAST(NULL AS NVARCHAR(600)) AS Seviye10, CAST(NULL AS NVARCHAR(600)) AS Seviye11
            , CAST(NULL AS NVARCHAR(600)) AS Seviye12
            -- TipArr1..12 / TuketilenMiktarArr1..12 / UretilenMiktarArr1..12: Seviye1..12'nin
            -- PARALELI -- kullanici geri bildirimi: Tip/TuketilenMiktar/UretilenMiktar
            -- SADECE Y.ItemCode/DistNumber'in (= Lvl1, yolun NIHAI urunu) degerini
            -- tasiyordu, Lvl2+ seviyelere inildiginde de YANLISLIKLA Lvl1'in degeri
            -- tekrar tekrar gorunuyordu. Cozum ItemAdi1..12 ile AYNI: final SELECT'te
            -- ters-cevirme ile TipLvl[k]/TuketilenMiktarLvl[k]/UretilenMiktarLvl[k]
            -- uretilip ISINSCOPE ile dogru seviyenin kendi degeri donduruluyor (bkz.
            -- model.bim). Kok (Derinlik=1) HER ZAMAN Tip='H' (Kok CTE'nin tanimi geregi
            -- hic Child olarak gorunmeyen, yani hic uretilmemis kalemler).
            , CAST(N'H' AS NVARCHAR(5)) AS TipArr1
            , CAST(NULL AS NVARCHAR(5)) AS TipArr2,  CAST(NULL AS NVARCHAR(5)) AS TipArr3
            , CAST(NULL AS NVARCHAR(5)) AS TipArr4,  CAST(NULL AS NVARCHAR(5)) AS TipArr5
            , CAST(NULL AS NVARCHAR(5)) AS TipArr6,  CAST(NULL AS NVARCHAR(5)) AS TipArr7
            , CAST(NULL AS NVARCHAR(5)) AS TipArr8,  CAST(NULL AS NVARCHAR(5)) AS TipArr9
            , CAST(NULL AS NVARCHAR(5)) AS TipArr10, CAST(NULL AS NVARCHAR(5)) AS TipArr11
            , CAST(NULL AS NVARCHAR(5)) AS TipArr12
            , CAST((SELECT SUM(K1b.TuketilenMiktar) FROM #Kenarlar K1b WHERE K1b.ParentItemCode = ItemCode AND K1b.ParentDistNumber = DistNumber) AS FLOAT) AS TuketilenMiktarArr1
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr2,  CAST(NULL AS FLOAT) AS TuketilenMiktarArr3
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr4,  CAST(NULL AS FLOAT) AS TuketilenMiktarArr5
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr6,  CAST(NULL AS FLOAT) AS TuketilenMiktarArr7
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr8,  CAST(NULL AS FLOAT) AS TuketilenMiktarArr9
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr10, CAST(NULL AS FLOAT) AS TuketilenMiktarArr11
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr12
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr1
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr2,  CAST(NULL AS FLOAT) AS UretilenMiktarArr3
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr4,  CAST(NULL AS FLOAT) AS UretilenMiktarArr5
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr6,  CAST(NULL AS FLOAT) AS UretilenMiktarArr7
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr8,  CAST(NULL AS FLOAT) AS UretilenMiktarArr9
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr10, CAST(NULL AS FLOAT) AS UretilenMiktarArr11
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr12
            -- ItemAdi1..12 ve SiparisNo1..12: Seviye1..12'nin PARALELI -- Seviye[i]'deki
            -- kalemin okunur adi ve onu ureten OWOR no'su. Lvl ile AYNI final SELECT'teki
            -- ters-cevirme deseniyle ItemAdiLvl1..12/SiparisNoLvl1..12'ye donusturulecek --
            -- kullanici geri bildirimi: duz tek bir ItemName/UretimNo kolonu HER satirin
            -- SADECE KENDI (Lvl1) degerini tasiyor, Lvl2+ seviyelerinde de YANLISLIKLA
            -- tekrarlaniyordu -- cozum: Matrix'te ISINSCOPE ile hangi Lvl'de oldugumuzu
            -- anlayip O SEVIYENIN kendi degerini donduren bir DAX olcusu (bkz. model.bim).
            , CAST(ItemAdi AS NVARCHAR(254)) AS ItemAdi1
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi2,  CAST(NULL AS NVARCHAR(254)) AS ItemAdi3
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi4,  CAST(NULL AS NVARCHAR(254)) AS ItemAdi5
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi6,  CAST(NULL AS NVARCHAR(254)) AS ItemAdi7
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi8,  CAST(NULL AS NVARCHAR(254)) AS ItemAdi9
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi10, CAST(NULL AS NVARCHAR(254)) AS ItemAdi11
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi12
            , CAST(NULL AS INT) AS SiparisNo1,  CAST(NULL AS INT) AS SiparisNo2
            , CAST(NULL AS INT) AS SiparisNo3,  CAST(NULL AS INT) AS SiparisNo4
            , CAST(NULL AS INT) AS SiparisNo5,  CAST(NULL AS INT) AS SiparisNo6
            , CAST(NULL AS INT) AS SiparisNo7,  CAST(NULL AS INT) AS SiparisNo8
            , CAST(NULL AS INT) AS SiparisNo9,  CAST(NULL AS INT) AS SiparisNo10
            , CAST(NULL AS INT) AS SiparisNo11, CAST(NULL AS INT) AS SiparisNo12
            , CAST(CHAR(31) + ItemCode + '::' + DistNumber + CHAR(31) AS NVARCHAR(4000)) AS YolAnahtar
        FROM Kok

        UNION ALL

        -- Ozyineleme: onceki dugumden (Y) #Kenarlar uzerinden bir adim ileri (Parent->Child).
        -- Kullanici geri bildirimi: ayri 12 OwrDocNum[k] kolonu mantikli degil (cogu
        -- NULL/bos gorunuyordu) -- siparis no'su artik Seviye metninin KENDISINE
        -- gomuluyor (' (OWOR <no>)' eki), ayri bir SiparisNo1..12 dizisine gerek kalmadi.
        SELECT
              CAST(K.ChildItemCode AS NVARCHAR(50))
            , CAST(K.ChildDistNumber AS NVARCHAR(254))
            , K.ChildTakipTipi
            , Y.Derinlik + 1
            , K.OwrDocEntry
            , K.OwrDocNum
            , K.OwrPostDate
            , Y.KokItemCode
            , Y.KokDistNumber
            , CASE WHEN Y.Derinlik + 1 = 1  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye12 END
            , CASE WHEN Y.Derinlik + 1 = 1  THEN N'H' ELSE Y.TipArr1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr12 END
            , CASE WHEN Y.Derinlik + 1 = 1  THEN CAST(NULL AS FLOAT) ELSE Y.TuketilenMiktarArr1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr12 END
            , CASE WHEN Y.Derinlik + 1 = 1  THEN CAST(NULL AS FLOAT) ELSE Y.UretilenMiktarArr1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr12 END
            , CASE WHEN Y.Derinlik + 1 = 1  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi12 END
            , CASE WHEN Y.Derinlik + 1 = 1  THEN CAST(NULL AS INT) ELSE Y.SiparisNo1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN K.OwrDocNum ELSE Y.SiparisNo2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN K.OwrDocNum ELSE Y.SiparisNo3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN K.OwrDocNum ELSE Y.SiparisNo4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN K.OwrDocNum ELSE Y.SiparisNo5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN K.OwrDocNum ELSE Y.SiparisNo6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN K.OwrDocNum ELSE Y.SiparisNo7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN K.OwrDocNum ELSE Y.SiparisNo8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN K.OwrDocNum ELSE Y.SiparisNo9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN K.OwrDocNum ELSE Y.SiparisNo10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN K.OwrDocNum ELSE Y.SiparisNo11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN K.OwrDocNum ELSE Y.SiparisNo12 END
            , CAST(Y.YolAnahtar + K.ChildItemCode + '::' + K.ChildDistNumber + CHAR(31) AS NVARCHAR(4000))
        FROM Yol Y
        JOIN #Kenarlar K ON K.ParentItemCode = Y.ItemCode AND K.ParentDistNumber = Y.DistNumber
        JOIN KalemTuketim KT ON KT.ItemCode = K.ChildItemCode AND KT.DistNumber = K.ChildDistNumber
        WHERE Y.Derinlik < 12
          AND CHARINDEX(CHAR(31) + K.ChildItemCode + '::' + K.ChildDistNumber + CHAR(31), Y.YolAnahtar) = 0
    ),
    KokHareket AS (
        -- [[GetUretimPartiDugumleriSQL]]'deki AYNI koken-hareket cozumlemesi (A/B dallari,
        -- erken TransType filtresi OLMADAN) -- sadece Kok kumesiyle sinirli. -- YOLLARI --
        SELECT KL.ItemCode, KL.DistNumber, H.DocEntry, H.TransType, H.CreateDate, H.CreateTime,
               ROW_NUMBER() OVER (PARTITION BY KL.ItemCode, KL.DistNumber ORDER BY H.CreateDate, H.CreateTime) AS rn
        FROM Kok KL
        JOIN (
            SELECT T0.ItemCode, ISNULL(T0.DistNumber,'') AS DistNumber, T2.DocEntry, T2.TransType, T0.CreateDate, T0.CreateTime
            FROM OBVL T0
            JOIN OILM T2 ON T0.ILMEntry = T2.MessageID
            WHERE NOT (T0.DistNumber IS NULL AND T0.InvValue = 0 AND T0.Quantity = 0)

            UNION ALL

            SELECT T4.ItemCode, ISNULL(OBTN.DistNumber, OSRN.DistNumber) AS DistNumber, T4.DocEntry, T4.TransType, T0.CreateDate, T0.CreateTime
            FROM OIVL T0
            JOIN IVL1 T1 ON T0.TransSeq = T1.TransSeq
            JOIN OILM T4 ON T0.MessageID = T4.MessageID
            JOIN ILM1 T5 ON T5.MessageID = T4.MessageID
            LEFT JOIN OBTN ON T5.MdAbsEntry = OBTN.AbsEntry AND T5.SysNumber = OBTN.SysNumber
            LEFT JOIN OSRN ON T5.MdAbsEntry = OSRN.AbsEntry AND T5.SysNumber = OSRN.SysNumber
            WHERE T0.CostMethod <> 'B'
                AND NOT (T1.TransValue = 0 AND (ISNULL(T1.LayerInQty,0) - ISNULL(T1.LayerOutQ,0)) = 0)
        ) H ON H.ItemCode = KL.ItemCode COLLATE DATABASE_DEFAULT AND H.DistNumber = KL.DistNumber COLLATE DATABASE_DEFAULT
    ),
    KokKaynak AS (
        SELECT KH.ItemCode, KH.DistNumber, KH.DocEntry, KH.TransType, KH.CreateDate,
            ISNULL(COALESCE(D18.DocNum, D20.DocNum), KH.DocEntry) AS KokenBelgeNo,
            CASE KH.TransType
                WHEN 18  THEN N'Satın Alma Faturası'
                WHEN 19  THEN N'Satın Alma İade Faturası'
                WHEN 20  THEN N'Satın Alma Sip. Mal Girişi'
                WHEN 21  THEN N'Mal Girişi İadesi'
                WHEN 59  THEN N'Stok Girişi'
                WHEN 67  THEN N'Stok Transferi'
                WHEN 162 THEN N'Stok Yeniden Değerleme'
                WHEN 10000071 THEN N'Stok Kaydı'
                WHEN 69  THEN N'İthalat Maliyeti'
                WHEN 310000001 THEN N'Açılış Bakiyesi'
                ELSE N'Diğer (' + CAST(KH.TransType AS NVARCHAR(20)) + N')'
            END AS KokenBelgeTuru,
            CASE WHEN KH.TransType IN (18,20) THEN COALESCE(D18.CardName, D20.CardName) ELSE NULL END AS KokenTedarikci
            -- KokenTarih: kullanici istegi -- hareketin (KH.CreateDate) DEGIL, belgenin
            -- KENDI DocDate'i. TransType 18/20 disinda gercek bir belge DocDate'i yok
            -- (acilis bakiyesi gibi), bu durumda KH.CreateDate'e geri donuluyor.
            , COALESCE(D18.DocDate, D20.DocDate, KH.CreateDate) AS KokenTarih
        FROM KokHareket KH
        LEFT JOIN OPCH D18 ON KH.TransType = 18 AND D18.DocEntry = KH.DocEntry
        LEFT JOIN OPDN D20 ON KH.TransType = 20 AND D20.DocEntry = KH.DocEntry
        WHERE KH.rn = 1
    )
    SELECT
          Y.YolAnahtar                                                            AS YolID
        , Y.Derinlik
        , CASE WHEN Y.Derinlik = 12 AND EXISTS (
              SELECT 1 FROM #Kenarlar K3 WHERE K3.ParentItemCode = Y.ItemCode AND K3.ParentDistNumber = Y.DistNumber
          ) THEN 1 ELSE 0 END                                                      AS KesildiMi
        , Y.ItemCode, Y.DistNumber, Y.TakipTipi
        -- Lvl1..12 (eski adi Adim1..12 -- kullanici tercihiyle Lvl'ye cevrildi): GORUNTULEME
        -- SIRASI TERSINE CEVRILMIS -- Lvl1 HER ZAMAN bu yolun NIHAI/SON urunu (Y.ItemCode+
        -- DistNumber ile ayni), Lvl sayisi arttikca geriye (hammaddeye/koke) dogru gidilir.
        -- Kullanici geri bildirimi: elimde nihai urun var, hammaddeye geriye gitmek
        -- istiyorum -- nihai urun eskiden farkli yollarda farkli Seviye numaralarinda
        -- cikiyordu (bazen 3, bazen 9), bu yuzden HER ZAMAN Lvl1'de sabit olacak sekilde
        -- Derinlik'e gore Y.Seviye1..12'nin (kok-once sirasi, degismedi) INDEKSI TERS
        -- CEVRILIYOR: Lvl[k] = Seviye[Derinlik-k+1]. Uretim siparis (OWOR) no'su -- kullanici
        -- geri bildirimi uzerine (12 ayri OwrDocNum kolonu mantikli degil) -- AYRI
        -- kolonlar olarak DEGIL, her Lvl metninin ICINE gomulu (' (OWOR <no>)' eki, Yol
        -- CTE'sindeki Seviye2..12'ye zaten o adimda eklendi). Lvl1 icin Y.OwrDocNum (kokte
        -- NULL) buraya ayni sekilde gomuluyor.
        , CAST(Y.ItemCode + '::' + Y.DistNumber
               + CASE WHEN Y.OwrDocNum IS NULL THEN N'' ELSE N' (OWOR ' + CAST(Y.OwrDocNum AS NVARCHAR(20)) + N')' END
               AS NVARCHAR(600))                                                    AS Lvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.Seviye1 WHEN 3  THEN Y.Seviye2 WHEN 4  THEN Y.Seviye3
                          WHEN 5  THEN Y.Seviye4 WHEN 6  THEN Y.Seviye5 WHEN 7  THEN Y.Seviye6
                          WHEN 8  THEN Y.Seviye7 WHEN 9  THEN Y.Seviye8 WHEN 10 THEN Y.Seviye9
                          WHEN 11 THEN Y.Seviye10 WHEN 12 THEN Y.Seviye11 END        AS Lvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.Seviye1 WHEN 4  THEN Y.Seviye2 WHEN 5  THEN Y.Seviye3
                          WHEN 6  THEN Y.Seviye4 WHEN 7  THEN Y.Seviye5 WHEN 8  THEN Y.Seviye6
                          WHEN 9  THEN Y.Seviye7 WHEN 10 THEN Y.Seviye8 WHEN 11 THEN Y.Seviye9
                          WHEN 12 THEN Y.Seviye10 END                                AS Lvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.Seviye1 WHEN 5  THEN Y.Seviye2 WHEN 6  THEN Y.Seviye3
                          WHEN 7  THEN Y.Seviye4 WHEN 8  THEN Y.Seviye5 WHEN 9  THEN Y.Seviye6
                          WHEN 10 THEN Y.Seviye7 WHEN 11 THEN Y.Seviye8 WHEN 12 THEN Y.Seviye9
                          END                                                        AS Lvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.Seviye1 WHEN 6  THEN Y.Seviye2 WHEN 7  THEN Y.Seviye3
                          WHEN 8  THEN Y.Seviye4 WHEN 9  THEN Y.Seviye5 WHEN 10 THEN Y.Seviye6
                          WHEN 11 THEN Y.Seviye7 WHEN 12 THEN Y.Seviye8 END          AS Lvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.Seviye1 WHEN 7  THEN Y.Seviye2 WHEN 8  THEN Y.Seviye3
                          WHEN 9  THEN Y.Seviye4 WHEN 10 THEN Y.Seviye5 WHEN 11 THEN Y.Seviye6
                          WHEN 12 THEN Y.Seviye7 END                                 AS Lvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.Seviye1 WHEN 8  THEN Y.Seviye2 WHEN 9  THEN Y.Seviye3
                          WHEN 10 THEN Y.Seviye4 WHEN 11 THEN Y.Seviye5 WHEN 12 THEN Y.Seviye6
                          END                                                        AS Lvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.Seviye1 WHEN 9  THEN Y.Seviye2 WHEN 10 THEN Y.Seviye3
                          WHEN 11 THEN Y.Seviye4 WHEN 12 THEN Y.Seviye5 END          AS Lvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.Seviye1 WHEN 10 THEN Y.Seviye2 WHEN 11 THEN Y.Seviye3
                          WHEN 12 THEN Y.Seviye4 END                                AS Lvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.Seviye1 WHEN 11 THEN Y.Seviye2 WHEN 12 THEN Y.Seviye3
                          END                                                        AS Lvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.Seviye1 WHEN 12 THEN Y.Seviye2 END         AS Lvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.Seviye1 END                                AS Lvl12
        -- ItemAdiLvl1..12 / SiparisNoLvl1..12: Lvl1..12 ile BIREBIR AYNI ters-cevirme deseni
        -- (Lvl[k] = Seviye[Derinlik-k+1] idi, burda ItemAdiLvl[k] = ItemAdi[Derinlik-k+1],
        -- SiparisNoLvl[k] = SiparisNo[Derinlik-k+1]) -- Power BI'da ISINSCOPE ile hangi Lvl
        -- seviyesinde oldugumuzu anlayip DOGRU ItemAdiLvl[k]/SiparisNoLvl[k]'yi donduren bir
        -- DAX olcusu bunlari kullanir (bkz. model.bim) -- duz tek bir kolonun (eski ItemName/
        -- UretimNo) HER Lvl'de ayni (sadece kendi/Lvl1) degeri tekrarlamasi sorununu cozer.
        , CASE Y.Derinlik WHEN 1  THEN Y.ItemAdi1 WHEN 2  THEN Y.ItemAdi2 WHEN 3  THEN Y.ItemAdi3
                          WHEN 4  THEN Y.ItemAdi4 WHEN 5  THEN Y.ItemAdi5 WHEN 6  THEN Y.ItemAdi6
                          WHEN 7  THEN Y.ItemAdi7 WHEN 8  THEN Y.ItemAdi8 WHEN 9  THEN Y.ItemAdi9
                          WHEN 10 THEN Y.ItemAdi10 WHEN 11 THEN Y.ItemAdi11 WHEN 12 THEN Y.ItemAdi12 END AS ItemAdiLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.ItemAdi1 WHEN 3  THEN Y.ItemAdi2 WHEN 4  THEN Y.ItemAdi3
                          WHEN 5  THEN Y.ItemAdi4 WHEN 6  THEN Y.ItemAdi5 WHEN 7  THEN Y.ItemAdi6
                          WHEN 8  THEN Y.ItemAdi7 WHEN 9  THEN Y.ItemAdi8 WHEN 10 THEN Y.ItemAdi9
                          WHEN 11 THEN Y.ItemAdi10 WHEN 12 THEN Y.ItemAdi11 END                      AS ItemAdiLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.ItemAdi1 WHEN 4  THEN Y.ItemAdi2 WHEN 5  THEN Y.ItemAdi3
                          WHEN 6  THEN Y.ItemAdi4 WHEN 7  THEN Y.ItemAdi5 WHEN 8  THEN Y.ItemAdi6
                          WHEN 9  THEN Y.ItemAdi7 WHEN 10 THEN Y.ItemAdi8 WHEN 11 THEN Y.ItemAdi9
                          WHEN 12 THEN Y.ItemAdi10 END                                                AS ItemAdiLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.ItemAdi1 WHEN 5  THEN Y.ItemAdi2 WHEN 6  THEN Y.ItemAdi3
                          WHEN 7  THEN Y.ItemAdi4 WHEN 8  THEN Y.ItemAdi5 WHEN 9  THEN Y.ItemAdi6
                          WHEN 10 THEN Y.ItemAdi7 WHEN 11 THEN Y.ItemAdi8 WHEN 12 THEN Y.ItemAdi9
                          END                                                                          AS ItemAdiLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.ItemAdi1 WHEN 6  THEN Y.ItemAdi2 WHEN 7  THEN Y.ItemAdi3
                          WHEN 8  THEN Y.ItemAdi4 WHEN 9  THEN Y.ItemAdi5 WHEN 10 THEN Y.ItemAdi6
                          WHEN 11 THEN Y.ItemAdi7 WHEN 12 THEN Y.ItemAdi8 END                        AS ItemAdiLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.ItemAdi1 WHEN 7  THEN Y.ItemAdi2 WHEN 8  THEN Y.ItemAdi3
                          WHEN 9  THEN Y.ItemAdi4 WHEN 10 THEN Y.ItemAdi5 WHEN 11 THEN Y.ItemAdi6
                          WHEN 12 THEN Y.ItemAdi7 END                                                 AS ItemAdiLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.ItemAdi1 WHEN 8  THEN Y.ItemAdi2 WHEN 9  THEN Y.ItemAdi3
                          WHEN 10 THEN Y.ItemAdi4 WHEN 11 THEN Y.ItemAdi5 WHEN 12 THEN Y.ItemAdi6
                          END                                                                          AS ItemAdiLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.ItemAdi1 WHEN 9  THEN Y.ItemAdi2 WHEN 10 THEN Y.ItemAdi3
                          WHEN 11 THEN Y.ItemAdi4 WHEN 12 THEN Y.ItemAdi5 END                        AS ItemAdiLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.ItemAdi1 WHEN 10 THEN Y.ItemAdi2 WHEN 11 THEN Y.ItemAdi3
                          WHEN 12 THEN Y.ItemAdi4 END                                                 AS ItemAdiLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.ItemAdi1 WHEN 11 THEN Y.ItemAdi2 WHEN 12 THEN Y.ItemAdi3
                          END                                                                          AS ItemAdiLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.ItemAdi1 WHEN 12 THEN Y.ItemAdi2 END                       AS ItemAdiLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.ItemAdi1 END                                                AS ItemAdiLvl12
        , CASE Y.Derinlik WHEN 1  THEN Y.SiparisNo1 WHEN 2  THEN Y.SiparisNo2 WHEN 3  THEN Y.SiparisNo3
                          WHEN 4  THEN Y.SiparisNo4 WHEN 5  THEN Y.SiparisNo5 WHEN 6  THEN Y.SiparisNo6
                          WHEN 7  THEN Y.SiparisNo7 WHEN 8  THEN Y.SiparisNo8 WHEN 9  THEN Y.SiparisNo9
                          WHEN 10 THEN Y.SiparisNo10 WHEN 11 THEN Y.SiparisNo11 WHEN 12 THEN Y.SiparisNo12 END AS SiparisNoLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.SiparisNo1 WHEN 3  THEN Y.SiparisNo2 WHEN 4  THEN Y.SiparisNo3
                          WHEN 5  THEN Y.SiparisNo4 WHEN 6  THEN Y.SiparisNo5 WHEN 7  THEN Y.SiparisNo6
                          WHEN 8  THEN Y.SiparisNo7 WHEN 9  THEN Y.SiparisNo8 WHEN 10 THEN Y.SiparisNo9
                          WHEN 11 THEN Y.SiparisNo10 WHEN 12 THEN Y.SiparisNo11 END                 AS SiparisNoLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.SiparisNo1 WHEN 4  THEN Y.SiparisNo2 WHEN 5  THEN Y.SiparisNo3
                          WHEN 6  THEN Y.SiparisNo4 WHEN 7  THEN Y.SiparisNo5 WHEN 8  THEN Y.SiparisNo6
                          WHEN 9  THEN Y.SiparisNo7 WHEN 10 THEN Y.SiparisNo8 WHEN 11 THEN Y.SiparisNo9
                          WHEN 12 THEN Y.SiparisNo10 END                                              AS SiparisNoLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.SiparisNo1 WHEN 5  THEN Y.SiparisNo2 WHEN 6  THEN Y.SiparisNo3
                          WHEN 7  THEN Y.SiparisNo4 WHEN 8  THEN Y.SiparisNo5 WHEN 9  THEN Y.SiparisNo6
                          WHEN 10 THEN Y.SiparisNo7 WHEN 11 THEN Y.SiparisNo8 WHEN 12 THEN Y.SiparisNo9
                          END                                                                          AS SiparisNoLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.SiparisNo1 WHEN 6  THEN Y.SiparisNo2 WHEN 7  THEN Y.SiparisNo3
                          WHEN 8  THEN Y.SiparisNo4 WHEN 9  THEN Y.SiparisNo5 WHEN 10 THEN Y.SiparisNo6
                          WHEN 11 THEN Y.SiparisNo7 WHEN 12 THEN Y.SiparisNo8 END                    AS SiparisNoLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.SiparisNo1 WHEN 7  THEN Y.SiparisNo2 WHEN 8  THEN Y.SiparisNo3
                          WHEN 9  THEN Y.SiparisNo4 WHEN 10 THEN Y.SiparisNo5 WHEN 11 THEN Y.SiparisNo6
                          WHEN 12 THEN Y.SiparisNo7 END                                               AS SiparisNoLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.SiparisNo1 WHEN 8  THEN Y.SiparisNo2 WHEN 9  THEN Y.SiparisNo3
                          WHEN 10 THEN Y.SiparisNo4 WHEN 11 THEN Y.SiparisNo5 WHEN 12 THEN Y.SiparisNo6
                          END                                                                          AS SiparisNoLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.SiparisNo1 WHEN 9  THEN Y.SiparisNo2 WHEN 10 THEN Y.SiparisNo3
                          WHEN 11 THEN Y.SiparisNo4 WHEN 12 THEN Y.SiparisNo5 END                    AS SiparisNoLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.SiparisNo1 WHEN 10 THEN Y.SiparisNo2 WHEN 11 THEN Y.SiparisNo3
                          WHEN 12 THEN Y.SiparisNo4 END                                               AS SiparisNoLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.SiparisNo1 WHEN 11 THEN Y.SiparisNo2 WHEN 12 THEN Y.SiparisNo3
                          END                                                                          AS SiparisNoLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.SiparisNo1 WHEN 12 THEN Y.SiparisNo2 END                   AS SiparisNoLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.SiparisNo1 END                                              AS SiparisNoLvl12
        , Y.OwrDocEntry
        , Y.OwrPostDate
        -- TipLvl1..12 / TuketilenMiktarLvl1..12 / UretilenMiktarLvl1..12 / MiktarLvl1..12:
        -- ItemAdiLvl/SiparisNoLvl ile BIREBIR AYNI ters-cevirme deseni (Lvl[k] =
        -- Arr[Derinlik-k+1]) -- kullanici geri bildirimi: duz tek bir Tip/TuketilenMiktar/
        -- UretilenMiktar kolonu HER satirda SADECE Lvl1'in (yolun nihai urununun) degerini
        -- tasiyordu, Lvl2+ seviyelere inildiginde de o nihai urunun degeri YANLISLIKLA
        -- tekrar tekrar gorunuyordu (ornegin M tipi bir nihai urunun altindaki ham madde
        -- kalemleri de M, tuketilen bos gosteriyordu, kendi H/gercek miktari degil).
        -- Power BI'da ISINSCOPE ile hangi Lvl'de durulduğu anlasilip O SEVIYENIN kendi
        -- degeri donduruluyor (bkz. model.bim). H (Ham Madde): hic uretilmemis. M (Mamul):
        -- uretilmis AMA hic baska bir uretime bilesen olmamis. YM (Yari Mamul): uretilmis
        -- VE baska bir uretime de bilesen olmus. MiktarLvl, UretilenMiktarLvl ile AYNI
        -- degeri tasir (OWOR.CmpltQty) -- kullanici ayri kolon olsun dedigi icin
        -- ikisi de korunuyor.
        , CASE Y.Derinlik WHEN 1  THEN Y.TipArr1 WHEN 2  THEN Y.TipArr2 WHEN 3  THEN Y.TipArr3
                          WHEN 4  THEN Y.TipArr4 WHEN 5  THEN Y.TipArr5 WHEN 6  THEN Y.TipArr6
                          WHEN 7  THEN Y.TipArr7 WHEN 8  THEN Y.TipArr8 WHEN 9  THEN Y.TipArr9
                          WHEN 10 THEN Y.TipArr10 WHEN 11 THEN Y.TipArr11 WHEN 12 THEN Y.TipArr12 END AS TipLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.TipArr1 WHEN 3  THEN Y.TipArr2 WHEN 4  THEN Y.TipArr3
                          WHEN 5  THEN Y.TipArr4 WHEN 6  THEN Y.TipArr5 WHEN 7  THEN Y.TipArr6
                          WHEN 8  THEN Y.TipArr7 WHEN 9  THEN Y.TipArr8 WHEN 10 THEN Y.TipArr9
                          WHEN 11 THEN Y.TipArr10 WHEN 12 THEN Y.TipArr11 END                      AS TipLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.TipArr1 WHEN 4  THEN Y.TipArr2 WHEN 5  THEN Y.TipArr3
                          WHEN 6  THEN Y.TipArr4 WHEN 7  THEN Y.TipArr5 WHEN 8  THEN Y.TipArr6
                          WHEN 9  THEN Y.TipArr7 WHEN 10 THEN Y.TipArr8 WHEN 11 THEN Y.TipArr9
                          WHEN 12 THEN Y.TipArr10 END                                              AS TipLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.TipArr1 WHEN 5  THEN Y.TipArr2 WHEN 6  THEN Y.TipArr3
                          WHEN 7  THEN Y.TipArr4 WHEN 8  THEN Y.TipArr5 WHEN 9  THEN Y.TipArr6
                          WHEN 10 THEN Y.TipArr7 WHEN 11 THEN Y.TipArr8 WHEN 12 THEN Y.TipArr9
                          END                                                                      AS TipLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.TipArr1 WHEN 6  THEN Y.TipArr2 WHEN 7  THEN Y.TipArr3
                          WHEN 8  THEN Y.TipArr4 WHEN 9  THEN Y.TipArr5 WHEN 10 THEN Y.TipArr6
                          WHEN 11 THEN Y.TipArr7 WHEN 12 THEN Y.TipArr8 END                        AS TipLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.TipArr1 WHEN 7  THEN Y.TipArr2 WHEN 8  THEN Y.TipArr3
                          WHEN 9  THEN Y.TipArr4 WHEN 10 THEN Y.TipArr5 WHEN 11 THEN Y.TipArr6
                          WHEN 12 THEN Y.TipArr7 END                                               AS TipLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.TipArr1 WHEN 8  THEN Y.TipArr2 WHEN 9  THEN Y.TipArr3
                          WHEN 10 THEN Y.TipArr4 WHEN 11 THEN Y.TipArr5 WHEN 12 THEN Y.TipArr6
                          END                                                                      AS TipLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.TipArr1 WHEN 9  THEN Y.TipArr2 WHEN 10 THEN Y.TipArr3
                          WHEN 11 THEN Y.TipArr4 WHEN 12 THEN Y.TipArr5 END                        AS TipLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.TipArr1 WHEN 10 THEN Y.TipArr2 WHEN 11 THEN Y.TipArr3
                          WHEN 12 THEN Y.TipArr4 END                                               AS TipLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.TipArr1 WHEN 11 THEN Y.TipArr2 WHEN 12 THEN Y.TipArr3
                          END                                                                      AS TipLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.TipArr1 WHEN 12 THEN Y.TipArr2 END                       AS TipLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.TipArr1 END                                               AS TipLvl12
        , CASE Y.Derinlik WHEN 1  THEN Y.TuketilenMiktarArr1 WHEN 2  THEN Y.TuketilenMiktarArr2 WHEN 3  THEN Y.TuketilenMiktarArr3
                          WHEN 4  THEN Y.TuketilenMiktarArr4 WHEN 5  THEN Y.TuketilenMiktarArr5 WHEN 6  THEN Y.TuketilenMiktarArr6
                          WHEN 7  THEN Y.TuketilenMiktarArr7 WHEN 8  THEN Y.TuketilenMiktarArr8 WHEN 9  THEN Y.TuketilenMiktarArr9
                          WHEN 10 THEN Y.TuketilenMiktarArr10 WHEN 11 THEN Y.TuketilenMiktarArr11 WHEN 12 THEN Y.TuketilenMiktarArr12 END AS TuketilenMiktarLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.TuketilenMiktarArr1 WHEN 3  THEN Y.TuketilenMiktarArr2 WHEN 4  THEN Y.TuketilenMiktarArr3
                          WHEN 5  THEN Y.TuketilenMiktarArr4 WHEN 6  THEN Y.TuketilenMiktarArr5 WHEN 7  THEN Y.TuketilenMiktarArr6
                          WHEN 8  THEN Y.TuketilenMiktarArr7 WHEN 9  THEN Y.TuketilenMiktarArr8 WHEN 10 THEN Y.TuketilenMiktarArr9
                          WHEN 11 THEN Y.TuketilenMiktarArr10 WHEN 12 THEN Y.TuketilenMiktarArr11 END                             AS TuketilenMiktarLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.TuketilenMiktarArr1 WHEN 4  THEN Y.TuketilenMiktarArr2 WHEN 5  THEN Y.TuketilenMiktarArr3
                          WHEN 6  THEN Y.TuketilenMiktarArr4 WHEN 7  THEN Y.TuketilenMiktarArr5 WHEN 8  THEN Y.TuketilenMiktarArr6
                          WHEN 9  THEN Y.TuketilenMiktarArr7 WHEN 10 THEN Y.TuketilenMiktarArr8 WHEN 11 THEN Y.TuketilenMiktarArr9
                          WHEN 12 THEN Y.TuketilenMiktarArr10 END                                                                 AS TuketilenMiktarLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.TuketilenMiktarArr1 WHEN 5  THEN Y.TuketilenMiktarArr2 WHEN 6  THEN Y.TuketilenMiktarArr3
                          WHEN 7  THEN Y.TuketilenMiktarArr4 WHEN 8  THEN Y.TuketilenMiktarArr5 WHEN 9  THEN Y.TuketilenMiktarArr6
                          WHEN 10 THEN Y.TuketilenMiktarArr7 WHEN 11 THEN Y.TuketilenMiktarArr8 WHEN 12 THEN Y.TuketilenMiktarArr9
                          END                                                                                                     AS TuketilenMiktarLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.TuketilenMiktarArr1 WHEN 6  THEN Y.TuketilenMiktarArr2 WHEN 7  THEN Y.TuketilenMiktarArr3
                          WHEN 8  THEN Y.TuketilenMiktarArr4 WHEN 9  THEN Y.TuketilenMiktarArr5 WHEN 10 THEN Y.TuketilenMiktarArr6
                          WHEN 11 THEN Y.TuketilenMiktarArr7 WHEN 12 THEN Y.TuketilenMiktarArr8 END                               AS TuketilenMiktarLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.TuketilenMiktarArr1 WHEN 7  THEN Y.TuketilenMiktarArr2 WHEN 8  THEN Y.TuketilenMiktarArr3
                          WHEN 9  THEN Y.TuketilenMiktarArr4 WHEN 10 THEN Y.TuketilenMiktarArr5 WHEN 11 THEN Y.TuketilenMiktarArr6
                          WHEN 12 THEN Y.TuketilenMiktarArr7 END                                                                  AS TuketilenMiktarLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.TuketilenMiktarArr1 WHEN 8  THEN Y.TuketilenMiktarArr2 WHEN 9  THEN Y.TuketilenMiktarArr3
                          WHEN 10 THEN Y.TuketilenMiktarArr4 WHEN 11 THEN Y.TuketilenMiktarArr5 WHEN 12 THEN Y.TuketilenMiktarArr6
                          END                                                                                                     AS TuketilenMiktarLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.TuketilenMiktarArr1 WHEN 9  THEN Y.TuketilenMiktarArr2 WHEN 10 THEN Y.TuketilenMiktarArr3
                          WHEN 11 THEN Y.TuketilenMiktarArr4 WHEN 12 THEN Y.TuketilenMiktarArr5 END                               AS TuketilenMiktarLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.TuketilenMiktarArr1 WHEN 10 THEN Y.TuketilenMiktarArr2 WHEN 11 THEN Y.TuketilenMiktarArr3
                          WHEN 12 THEN Y.TuketilenMiktarArr4 END                                                                  AS TuketilenMiktarLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.TuketilenMiktarArr1 WHEN 11 THEN Y.TuketilenMiktarArr2 WHEN 12 THEN Y.TuketilenMiktarArr3
                          END                                                                                                     AS TuketilenMiktarLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.TuketilenMiktarArr1 WHEN 12 THEN Y.TuketilenMiktarArr2 END                              AS TuketilenMiktarLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.TuketilenMiktarArr1 END                                                                  AS TuketilenMiktarLvl12
        , CASE Y.Derinlik WHEN 1  THEN Y.UretilenMiktarArr1 WHEN 2  THEN Y.UretilenMiktarArr2 WHEN 3  THEN Y.UretilenMiktarArr3
                          WHEN 4  THEN Y.UretilenMiktarArr4 WHEN 5  THEN Y.UretilenMiktarArr5 WHEN 6  THEN Y.UretilenMiktarArr6
                          WHEN 7  THEN Y.UretilenMiktarArr7 WHEN 8  THEN Y.UretilenMiktarArr8 WHEN 9  THEN Y.UretilenMiktarArr9
                          WHEN 10 THEN Y.UretilenMiktarArr10 WHEN 11 THEN Y.UretilenMiktarArr11 WHEN 12 THEN Y.UretilenMiktarArr12 END AS UretilenMiktarLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.UretilenMiktarArr1 WHEN 3  THEN Y.UretilenMiktarArr2 WHEN 4  THEN Y.UretilenMiktarArr3
                          WHEN 5  THEN Y.UretilenMiktarArr4 WHEN 6  THEN Y.UretilenMiktarArr5 WHEN 7  THEN Y.UretilenMiktarArr6
                          WHEN 8  THEN Y.UretilenMiktarArr7 WHEN 9  THEN Y.UretilenMiktarArr8 WHEN 10 THEN Y.UretilenMiktarArr9
                          WHEN 11 THEN Y.UretilenMiktarArr10 WHEN 12 THEN Y.UretilenMiktarArr11 END                               AS UretilenMiktarLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.UretilenMiktarArr1 WHEN 4  THEN Y.UretilenMiktarArr2 WHEN 5  THEN Y.UretilenMiktarArr3
                          WHEN 6  THEN Y.UretilenMiktarArr4 WHEN 7  THEN Y.UretilenMiktarArr5 WHEN 8  THEN Y.UretilenMiktarArr6
                          WHEN 9  THEN Y.UretilenMiktarArr7 WHEN 10 THEN Y.UretilenMiktarArr8 WHEN 11 THEN Y.UretilenMiktarArr9
                          WHEN 12 THEN Y.UretilenMiktarArr10 END                                                                  AS UretilenMiktarLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.UretilenMiktarArr1 WHEN 5  THEN Y.UretilenMiktarArr2 WHEN 6  THEN Y.UretilenMiktarArr3
                          WHEN 7  THEN Y.UretilenMiktarArr4 WHEN 8  THEN Y.UretilenMiktarArr5 WHEN 9  THEN Y.UretilenMiktarArr6
                          WHEN 10 THEN Y.UretilenMiktarArr7 WHEN 11 THEN Y.UretilenMiktarArr8 WHEN 12 THEN Y.UretilenMiktarArr9
                          END                                                                                                     AS UretilenMiktarLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.UretilenMiktarArr1 WHEN 6  THEN Y.UretilenMiktarArr2 WHEN 7  THEN Y.UretilenMiktarArr3
                          WHEN 8  THEN Y.UretilenMiktarArr4 WHEN 9  THEN Y.UretilenMiktarArr5 WHEN 10 THEN Y.UretilenMiktarArr6
                          WHEN 11 THEN Y.UretilenMiktarArr7 WHEN 12 THEN Y.UretilenMiktarArr8 END                                 AS UretilenMiktarLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.UretilenMiktarArr1 WHEN 7  THEN Y.UretilenMiktarArr2 WHEN 8  THEN Y.UretilenMiktarArr3
                          WHEN 9  THEN Y.UretilenMiktarArr4 WHEN 10 THEN Y.UretilenMiktarArr5 WHEN 11 THEN Y.UretilenMiktarArr6
                          WHEN 12 THEN Y.UretilenMiktarArr7 END                                                                   AS UretilenMiktarLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.UretilenMiktarArr1 WHEN 8  THEN Y.UretilenMiktarArr2 WHEN 9  THEN Y.UretilenMiktarArr3
                          WHEN 10 THEN Y.UretilenMiktarArr4 WHEN 11 THEN Y.UretilenMiktarArr5 WHEN 12 THEN Y.UretilenMiktarArr6
                          END                                                                                                     AS UretilenMiktarLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.UretilenMiktarArr1 WHEN 9  THEN Y.UretilenMiktarArr2 WHEN 10 THEN Y.UretilenMiktarArr3
                          WHEN 11 THEN Y.UretilenMiktarArr4 WHEN 12 THEN Y.UretilenMiktarArr5 END                                 AS UretilenMiktarLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.UretilenMiktarArr1 WHEN 10 THEN Y.UretilenMiktarArr2 WHEN 11 THEN Y.UretilenMiktarArr3
                          WHEN 12 THEN Y.UretilenMiktarArr4 END                                                                   AS UretilenMiktarLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.UretilenMiktarArr1 WHEN 11 THEN Y.UretilenMiktarArr2 WHEN 12 THEN Y.UretilenMiktarArr3
                          END                                                                                                     AS UretilenMiktarLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.UretilenMiktarArr1 WHEN 12 THEN Y.UretilenMiktarArr2 END                                AS UretilenMiktarLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.UretilenMiktarArr1 END                                                                  AS UretilenMiktarLvl12
        , CASE Y.Derinlik WHEN 1  THEN Y.UretilenMiktarArr1 WHEN 2  THEN Y.UretilenMiktarArr2 WHEN 3  THEN Y.UretilenMiktarArr3
                          WHEN 4  THEN Y.UretilenMiktarArr4 WHEN 5  THEN Y.UretilenMiktarArr5 WHEN 6  THEN Y.UretilenMiktarArr6
                          WHEN 7  THEN Y.UretilenMiktarArr7 WHEN 8  THEN Y.UretilenMiktarArr8 WHEN 9  THEN Y.UretilenMiktarArr9
                          WHEN 10 THEN Y.UretilenMiktarArr10 WHEN 11 THEN Y.UretilenMiktarArr11 WHEN 12 THEN Y.UretilenMiktarArr12 END AS MiktarLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.UretilenMiktarArr1 WHEN 3  THEN Y.UretilenMiktarArr2 WHEN 4  THEN Y.UretilenMiktarArr3
                          WHEN 5  THEN Y.UretilenMiktarArr4 WHEN 6  THEN Y.UretilenMiktarArr5 WHEN 7  THEN Y.UretilenMiktarArr6
                          WHEN 8  THEN Y.UretilenMiktarArr7 WHEN 9  THEN Y.UretilenMiktarArr8 WHEN 10 THEN Y.UretilenMiktarArr9
                          WHEN 11 THEN Y.UretilenMiktarArr10 WHEN 12 THEN Y.UretilenMiktarArr11 END                               AS MiktarLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.UretilenMiktarArr1 WHEN 4  THEN Y.UretilenMiktarArr2 WHEN 5  THEN Y.UretilenMiktarArr3
                          WHEN 6  THEN Y.UretilenMiktarArr4 WHEN 7  THEN Y.UretilenMiktarArr5 WHEN 8  THEN Y.UretilenMiktarArr6
                          WHEN 9  THEN Y.UretilenMiktarArr7 WHEN 10 THEN Y.UretilenMiktarArr8 WHEN 11 THEN Y.UretilenMiktarArr9
                          WHEN 12 THEN Y.UretilenMiktarArr10 END                                                                  AS MiktarLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.UretilenMiktarArr1 WHEN 5  THEN Y.UretilenMiktarArr2 WHEN 6  THEN Y.UretilenMiktarArr3
                          WHEN 7  THEN Y.UretilenMiktarArr4 WHEN 8  THEN Y.UretilenMiktarArr5 WHEN 9  THEN Y.UretilenMiktarArr6
                          WHEN 10 THEN Y.UretilenMiktarArr7 WHEN 11 THEN Y.UretilenMiktarArr8 WHEN 12 THEN Y.UretilenMiktarArr9
                          END                                                                                                     AS MiktarLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.UretilenMiktarArr1 WHEN 6  THEN Y.UretilenMiktarArr2 WHEN 7  THEN Y.UretilenMiktarArr3
                          WHEN 8  THEN Y.UretilenMiktarArr4 WHEN 9  THEN Y.UretilenMiktarArr5 WHEN 10 THEN Y.UretilenMiktarArr6
                          WHEN 11 THEN Y.UretilenMiktarArr7 WHEN 12 THEN Y.UretilenMiktarArr8 END                                 AS MiktarLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.UretilenMiktarArr1 WHEN 7  THEN Y.UretilenMiktarArr2 WHEN 8  THEN Y.UretilenMiktarArr3
                          WHEN 9  THEN Y.UretilenMiktarArr4 WHEN 10 THEN Y.UretilenMiktarArr5 WHEN 11 THEN Y.UretilenMiktarArr6
                          WHEN 12 THEN Y.UretilenMiktarArr7 END                                                                   AS MiktarLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.UretilenMiktarArr1 WHEN 8  THEN Y.UretilenMiktarArr2 WHEN 9  THEN Y.UretilenMiktarArr3
                          WHEN 10 THEN Y.UretilenMiktarArr4 WHEN 11 THEN Y.UretilenMiktarArr5 WHEN 12 THEN Y.UretilenMiktarArr6
                          END                                                                                                     AS MiktarLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.UretilenMiktarArr1 WHEN 9  THEN Y.UretilenMiktarArr2 WHEN 10 THEN Y.UretilenMiktarArr3
                          WHEN 11 THEN Y.UretilenMiktarArr4 WHEN 12 THEN Y.UretilenMiktarArr5 END                                 AS MiktarLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.UretilenMiktarArr1 WHEN 10 THEN Y.UretilenMiktarArr2 WHEN 11 THEN Y.UretilenMiktarArr3
                          WHEN 12 THEN Y.UretilenMiktarArr4 END                                                                   AS MiktarLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.UretilenMiktarArr1 WHEN 11 THEN Y.UretilenMiktarArr2 WHEN 12 THEN Y.UretilenMiktarArr3
                          END                                                                                                     AS MiktarLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.UretilenMiktarArr1 WHEN 12 THEN Y.UretilenMiktarArr2 END                                AS MiktarLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.UretilenMiktarArr1 END                                                                  AS MiktarLvl12
        , KK.KokenBelgeTuru, KK.KokenBelgeNo, KK.KokenTedarikci, CAST(KK.KokenTarih AS DATE) AS KokenTarih
    FROM Yol Y
    -- NOT: bu JOIN'e Y.Derinlik = 1 eklemek YANLIS bir duzeltme olurdu (denendi, geri
    -- alindi) -- Derinlik, yolun TOPLAM uzunlugu, kok bu satirda mi anlamina gelmiyor;
    -- coklu-seviyeli her satirin kendi ItemCode/DistNumber'i HER ZAMAN LEAF (Lvl1), asla kok
    -- degil, bu yuzden Derinlik=1 sadece hic tuketilmemis TEK BASINA partilerde dogru olurdu
    -- ve %99 gercek zincirde tedarikciyi YANLISLIKLA bosaltirdi. Her satir KENDI gercek
    -- kokunun bilgisini tasimali (asagidaki gibi, kosulsuz) -- Matrix'te sadece tam kok
    -- seviyesine inilince gorunsun mantigi DAX olcusune tasindi (HASONEVALUE(YolID) guard,
    -- bkz. model.bim).
    LEFT JOIN KokKaynak KK ON KK.ItemCode = Y.KokItemCode AND KK.DistNumber = Y.KokDistNumber
    LEFT JOIN OWOR OW ON OW.DocEntry = Y.OwrDocEntry
    OPTION (MAXRECURSION 20);

    DROP TABLE IF EXISTS #Kenarlar;
END
";
            return prefix + sql;
        }
```


**Dağıtılabilir T-SQL script:**

```sql
IF OBJECT_ID('dbo.HS_URETIM_PARTI_YOLLARI','P') IS NOT NULL
    DROP PROCEDURE dbo.HS_URETIM_PARTI_YOLLARI;
GO
CREATE
                      PROCEDURE dbo.HS_URETIM_PARTI_YOLLARI
AS
BEGIN
    SET FMTONLY OFF;
    SET NOCOUNT ON;

    IF OBJECT_ID('tempdb..#Kenarlar') IS NOT NULL DROP TABLE #Kenarlar;
    SELECT * INTO #Kenarlar FROM dbo.HS_URETIM_PARTI_KENARLARI;
    CREATE CLUSTERED INDEX IX_Kenarlar_Parent ON #Kenarlar (ParentItemCode, ParentDistNumber);
    CREATE NONCLUSTERED INDEX IX_Kenarlar_Child ON #Kenarlar (ChildItemCode, ChildDistNumber);

    ;WITH KalemTuketim AS (
        -- Her ItemCode/DistNumber'in (Child olarak #Kenarlar'da gorunen -- yani en az bir
        -- OWOR ile uretilmis -- HER kalemin) KENDI toplam tuketilen miktari ve tekrar
        -- tuketilmis mi bayragi -- TEK SEFERDE onceden hesaplaniyor. SQL Server, recursive
        -- CTE'nin (Yol) OZYINELEMELI kismindan aggregate fonksiyona, subquery'ye VE outer
        -- join'e izin vermiyor (Msg 467 / Msg 462) -- bu yuzden SUM burada, Yol'un DISINDA,
        -- bir kez hesaplanip; alt sorgu U, #Kenarlar'daki HER Child icin bir satir garanti
        -- ediyor (LEFT JOIN burada da Yol disi, serbest) -- boylece Yol'un ozyinelemeli
        -- kisminda INNER JOIN yeterli olup disinda kalan satir riski yok.
        SELECT U.ItemCode, U.DistNumber, T.TuketilenMiktarKendi,
               CASE WHEN T.ItemCode IS NULL THEN 0 ELSE 1 END AS TekrarTuketilmis
        FROM (SELECT DISTINCT ChildItemCode AS ItemCode, ChildDistNumber AS DistNumber FROM #Kenarlar) U
        LEFT JOIN (
            SELECT K.ParentItemCode AS ItemCode, K.ParentDistNumber AS DistNumber, CAST(SUM(K.TuketilenMiktar) AS FLOAT) AS TuketilenMiktarKendi
            FROM #Kenarlar K
            GROUP BY K.ParentItemCode, K.ParentDistNumber
        ) T ON T.ItemCode = U.ItemCode AND T.DistNumber = U.DistNumber
    ),
    Kok AS (
        -- Kok partiler: sadece ebeveyn olarak gorunen, hic cocuk olarak gorunmeyen partiler.
        -- ParentItemName (#Kenarlar'da zaten var -- HS_URETIM_PARTI_KENARLARI'den) = kok
        -- kalemin okunur adi.
        SELECT DISTINCT K.ParentItemCode AS ItemCode, K.ParentDistNumber AS DistNumber, K.ParentTakipTipi AS TakipTipi, K.ParentItemName AS ItemAdi
        FROM #Kenarlar K
        WHERE NOT EXISTS (
            SELECT 1 FROM #Kenarlar K2
            WHERE K2.ChildItemCode = K.ParentItemCode AND K2.ChildDistNumber = K.ParentDistNumber
        )
    ),
    Yol AS (
        -- Taban: her kok kendi yolunun 1. (ve suan icin tek) dugumu.
        SELECT
              CAST(ItemCode AS NVARCHAR(50))                                   AS ItemCode
            , CAST(DistNumber AS NVARCHAR(254))                                AS DistNumber
            , TakipTipi
            , 1                                                                 AS Derinlik
            , CAST(NULL AS INT)                                                 AS OwrDocEntry
            , CAST(NULL AS INT)                                                 AS OwrDocNum
            , CAST(NULL AS DATETIME)                                           AS OwrPostDate
            , CAST(ItemCode AS NVARCHAR(50))                                   AS KokItemCode
            , CAST(DistNumber AS NVARCHAR(254))                                AS KokDistNumber
            , CAST(ItemCode + '::' + DistNumber AS NVARCHAR(600))              AS Seviye1
            , CAST(NULL AS NVARCHAR(600)) AS Seviye2,  CAST(NULL AS NVARCHAR(600)) AS Seviye3
            , CAST(NULL AS NVARCHAR(600)) AS Seviye4,  CAST(NULL AS NVARCHAR(600)) AS Seviye5
            , CAST(NULL AS NVARCHAR(600)) AS Seviye6,  CAST(NULL AS NVARCHAR(600)) AS Seviye7
            , CAST(NULL AS NVARCHAR(600)) AS Seviye8,  CAST(NULL AS NVARCHAR(600)) AS Seviye9
            , CAST(NULL AS NVARCHAR(600)) AS Seviye10, CAST(NULL AS NVARCHAR(600)) AS Seviye11
            , CAST(NULL AS NVARCHAR(600)) AS Seviye12
            -- TipArr1..12 / TuketilenMiktarArr1..12 / UretilenMiktarArr1..12: Seviye1..12'nin
            -- PARALELI -- kullanici geri bildirimi: Tip/TuketilenMiktar/UretilenMiktar
            -- SADECE Y.ItemCode/DistNumber'in (= Lvl1, yolun NIHAI urunu) degerini
            -- tasiyordu, Lvl2+ seviyelere inildiginde de YANLISLIKLA Lvl1'in degeri
            -- tekrar tekrar gorunuyordu. Cozum ItemAdi1..12 ile AYNI: final SELECT'te
            -- ters-cevirme ile TipLvl[k]/TuketilenMiktarLvl[k]/UretilenMiktarLvl[k]
            -- uretilip ISINSCOPE ile dogru seviyenin kendi degeri donduruluyor (bkz.
            -- model.bim). Kok (Derinlik=1) HER ZAMAN Tip='H' (Kok CTE'nin tanimi geregi
            -- hic Child olarak gorunmeyen, yani hic uretilmemis kalemler).
            , CAST(N'H' AS NVARCHAR(5)) AS TipArr1
            , CAST(NULL AS NVARCHAR(5)) AS TipArr2,  CAST(NULL AS NVARCHAR(5)) AS TipArr3
            , CAST(NULL AS NVARCHAR(5)) AS TipArr4,  CAST(NULL AS NVARCHAR(5)) AS TipArr5
            , CAST(NULL AS NVARCHAR(5)) AS TipArr6,  CAST(NULL AS NVARCHAR(5)) AS TipArr7
            , CAST(NULL AS NVARCHAR(5)) AS TipArr8,  CAST(NULL AS NVARCHAR(5)) AS TipArr9
            , CAST(NULL AS NVARCHAR(5)) AS TipArr10, CAST(NULL AS NVARCHAR(5)) AS TipArr11
            , CAST(NULL AS NVARCHAR(5)) AS TipArr12
            , CAST((SELECT SUM(K1b.TuketilenMiktar) FROM #Kenarlar K1b WHERE K1b.ParentItemCode = ItemCode AND K1b.ParentDistNumber = DistNumber) AS FLOAT) AS TuketilenMiktarArr1
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr2,  CAST(NULL AS FLOAT) AS TuketilenMiktarArr3
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr4,  CAST(NULL AS FLOAT) AS TuketilenMiktarArr5
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr6,  CAST(NULL AS FLOAT) AS TuketilenMiktarArr7
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr8,  CAST(NULL AS FLOAT) AS TuketilenMiktarArr9
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr10, CAST(NULL AS FLOAT) AS TuketilenMiktarArr11
            , CAST(NULL AS FLOAT) AS TuketilenMiktarArr12
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr1
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr2,  CAST(NULL AS FLOAT) AS UretilenMiktarArr3
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr4,  CAST(NULL AS FLOAT) AS UretilenMiktarArr5
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr6,  CAST(NULL AS FLOAT) AS UretilenMiktarArr7
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr8,  CAST(NULL AS FLOAT) AS UretilenMiktarArr9
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr10, CAST(NULL AS FLOAT) AS UretilenMiktarArr11
            , CAST(NULL AS FLOAT) AS UretilenMiktarArr12
            -- ItemAdi1..12 ve SiparisNo1..12: Seviye1..12'nin PARALELI -- Seviye[i]'deki
            -- kalemin okunur adi ve onu ureten OWOR no'su. Lvl ile AYNI final SELECT'teki
            -- ters-cevirme deseniyle ItemAdiLvl1..12/SiparisNoLvl1..12'ye donusturulecek --
            -- kullanici geri bildirimi: duz tek bir ItemName/UretimNo kolonu HER satirin
            -- SADECE KENDI (Lvl1) degerini tasiyor, Lvl2+ seviyelerinde de YANLISLIKLA
            -- tekrarlaniyordu -- cozum: Matrix'te ISINSCOPE ile hangi Lvl'de oldugumuzu
            -- anlayip O SEVIYENIN kendi degerini donduren bir DAX olcusu (bkz. model.bim).
            , CAST(ItemAdi AS NVARCHAR(254)) AS ItemAdi1
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi2,  CAST(NULL AS NVARCHAR(254)) AS ItemAdi3
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi4,  CAST(NULL AS NVARCHAR(254)) AS ItemAdi5
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi6,  CAST(NULL AS NVARCHAR(254)) AS ItemAdi7
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi8,  CAST(NULL AS NVARCHAR(254)) AS ItemAdi9
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi10, CAST(NULL AS NVARCHAR(254)) AS ItemAdi11
            , CAST(NULL AS NVARCHAR(254)) AS ItemAdi12
            , CAST(NULL AS INT) AS SiparisNo1,  CAST(NULL AS INT) AS SiparisNo2
            , CAST(NULL AS INT) AS SiparisNo3,  CAST(NULL AS INT) AS SiparisNo4
            , CAST(NULL AS INT) AS SiparisNo5,  CAST(NULL AS INT) AS SiparisNo6
            , CAST(NULL AS INT) AS SiparisNo7,  CAST(NULL AS INT) AS SiparisNo8
            , CAST(NULL AS INT) AS SiparisNo9,  CAST(NULL AS INT) AS SiparisNo10
            , CAST(NULL AS INT) AS SiparisNo11, CAST(NULL AS INT) AS SiparisNo12
            , CAST(CHAR(31) + ItemCode + '::' + DistNumber + CHAR(31) AS NVARCHAR(4000)) AS YolAnahtar
        FROM Kok

        UNION ALL

        -- Ozyineleme: onceki dugumden (Y) #Kenarlar uzerinden bir adim ileri (Parent->Child).
        -- Kullanici geri bildirimi: ayri 12 OwrDocNum[k] kolonu mantikli degil (cogu
        -- NULL/bos gorunuyordu) -- siparis no'su artik Seviye metninin KENDISINE
        -- gomuluyor (' (OWOR <no>)' eki), ayri bir SiparisNo1..12 dizisine gerek kalmadi.
        SELECT
              CAST(K.ChildItemCode AS NVARCHAR(50))
            , CAST(K.ChildDistNumber AS NVARCHAR(254))
            , K.ChildTakipTipi
            , Y.Derinlik + 1
            , K.OwrDocEntry
            , K.OwrDocNum
            , K.OwrPostDate
            , Y.KokItemCode
            , Y.KokDistNumber
            , CASE WHEN Y.Derinlik + 1 = 1  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN CAST(K.ChildItemCode + '::' + K.ChildDistNumber + N' (OWOR ' + CAST(K.OwrDocNum AS NVARCHAR(20)) + N')' AS NVARCHAR(600)) ELSE Y.Seviye12 END
            , CASE WHEN Y.Derinlik + 1 = 1  THEN N'H' ELSE Y.TipArr1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN CASE WHEN KT.TekrarTuketilmis = 0 THEN N'M' ELSE N'YM' END ELSE Y.TipArr12 END
            , CASE WHEN Y.Derinlik + 1 = 1  THEN CAST(NULL AS FLOAT) ELSE Y.TuketilenMiktarArr1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN KT.TuketilenMiktarKendi ELSE Y.TuketilenMiktarArr12 END
            , CASE WHEN Y.Derinlik + 1 = 1  THEN CAST(NULL AS FLOAT) ELSE Y.UretilenMiktarArr1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN CAST(K.UretilenMiktar AS FLOAT) ELSE Y.UretilenMiktarArr12 END
            , CASE WHEN Y.Derinlik + 1 = 1  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN CAST(K.ChildItemName AS NVARCHAR(254)) ELSE Y.ItemAdi12 END
            , CASE WHEN Y.Derinlik + 1 = 1  THEN CAST(NULL AS INT) ELSE Y.SiparisNo1  END
            , CASE WHEN Y.Derinlik + 1 = 2  THEN K.OwrDocNum ELSE Y.SiparisNo2  END
            , CASE WHEN Y.Derinlik + 1 = 3  THEN K.OwrDocNum ELSE Y.SiparisNo3  END
            , CASE WHEN Y.Derinlik + 1 = 4  THEN K.OwrDocNum ELSE Y.SiparisNo4  END
            , CASE WHEN Y.Derinlik + 1 = 5  THEN K.OwrDocNum ELSE Y.SiparisNo5  END
            , CASE WHEN Y.Derinlik + 1 = 6  THEN K.OwrDocNum ELSE Y.SiparisNo6  END
            , CASE WHEN Y.Derinlik + 1 = 7  THEN K.OwrDocNum ELSE Y.SiparisNo7  END
            , CASE WHEN Y.Derinlik + 1 = 8  THEN K.OwrDocNum ELSE Y.SiparisNo8  END
            , CASE WHEN Y.Derinlik + 1 = 9  THEN K.OwrDocNum ELSE Y.SiparisNo9  END
            , CASE WHEN Y.Derinlik + 1 = 10 THEN K.OwrDocNum ELSE Y.SiparisNo10 END
            , CASE WHEN Y.Derinlik + 1 = 11 THEN K.OwrDocNum ELSE Y.SiparisNo11 END
            , CASE WHEN Y.Derinlik + 1 = 12 THEN K.OwrDocNum ELSE Y.SiparisNo12 END
            , CAST(Y.YolAnahtar + K.ChildItemCode + '::' + K.ChildDistNumber + CHAR(31) AS NVARCHAR(4000))
        FROM Yol Y
        JOIN #Kenarlar K ON K.ParentItemCode = Y.ItemCode AND K.ParentDistNumber = Y.DistNumber
        JOIN KalemTuketim KT ON KT.ItemCode = K.ChildItemCode AND KT.DistNumber = K.ChildDistNumber
        WHERE Y.Derinlik < 12
          AND CHARINDEX(CHAR(31) + K.ChildItemCode + '::' + K.ChildDistNumber + CHAR(31), Y.YolAnahtar) = 0
    ),
    KokHareket AS (
        -- [[GetUretimPartiDugumleriSQL]]'deki AYNI koken-hareket cozumlemesi (A/B dallari,
        -- erken TransType filtresi OLMADAN) -- sadece Kok kumesiyle sinirli. -- YOLLARI --
        SELECT KL.ItemCode, KL.DistNumber, H.DocEntry, H.TransType, H.CreateDate, H.CreateTime,
               ROW_NUMBER() OVER (PARTITION BY KL.ItemCode, KL.DistNumber ORDER BY H.CreateDate, H.CreateTime) AS rn
        FROM Kok KL
        JOIN (
            SELECT T0.ItemCode, ISNULL(T0.DistNumber,'') AS DistNumber, T2.DocEntry, T2.TransType, T0.CreateDate, T0.CreateTime
            FROM OBVL T0
            JOIN OILM T2 ON T0.ILMEntry = T2.MessageID
            WHERE NOT (T0.DistNumber IS NULL AND T0.InvValue = 0 AND T0.Quantity = 0)

            UNION ALL

            SELECT T4.ItemCode, ISNULL(OBTN.DistNumber, OSRN.DistNumber) AS DistNumber, T4.DocEntry, T4.TransType, T0.CreateDate, T0.CreateTime
            FROM OIVL T0
            JOIN IVL1 T1 ON T0.TransSeq = T1.TransSeq
            JOIN OILM T4 ON T0.MessageID = T4.MessageID
            JOIN ILM1 T5 ON T5.MessageID = T4.MessageID
            LEFT JOIN OBTN ON T5.MdAbsEntry = OBTN.AbsEntry AND T5.SysNumber = OBTN.SysNumber
            LEFT JOIN OSRN ON T5.MdAbsEntry = OSRN.AbsEntry AND T5.SysNumber = OSRN.SysNumber
            WHERE T0.CostMethod <> 'B'
                AND NOT (T1.TransValue = 0 AND (ISNULL(T1.LayerInQty,0) - ISNULL(T1.LayerOutQ,0)) = 0)
        ) H ON H.ItemCode = KL.ItemCode COLLATE DATABASE_DEFAULT AND H.DistNumber = KL.DistNumber COLLATE DATABASE_DEFAULT
    ),
    KokKaynak AS (
        SELECT KH.ItemCode, KH.DistNumber, KH.DocEntry, KH.TransType, KH.CreateDate,
            ISNULL(COALESCE(D18.DocNum, D20.DocNum), KH.DocEntry) AS KokenBelgeNo,
            CASE KH.TransType
                WHEN 18  THEN N'Satın Alma Faturası'
                WHEN 19  THEN N'Satın Alma İade Faturası'
                WHEN 20  THEN N'Satın Alma Sip. Mal Girişi'
                WHEN 21  THEN N'Mal Girişi İadesi'
                WHEN 59  THEN N'Stok Girişi'
                WHEN 67  THEN N'Stok Transferi'
                WHEN 162 THEN N'Stok Yeniden Değerleme'
                WHEN 10000071 THEN N'Stok Kaydı'
                WHEN 69  THEN N'İthalat Maliyeti'
                WHEN 310000001 THEN N'Açılış Bakiyesi'
                ELSE N'Diğer (' + CAST(KH.TransType AS NVARCHAR(20)) + N')'
            END AS KokenBelgeTuru,
            CASE WHEN KH.TransType IN (18,20) THEN COALESCE(D18.CardName, D20.CardName) ELSE NULL END AS KokenTedarikci
            -- KokenTarih: kullanici istegi -- hareketin (KH.CreateDate) DEGIL, belgenin
            -- KENDI DocDate'i. TransType 18/20 disinda gercek bir belge DocDate'i yok
            -- (acilis bakiyesi gibi), bu durumda KH.CreateDate'e geri donuluyor.
            , COALESCE(D18.DocDate, D20.DocDate, KH.CreateDate) AS KokenTarih
        FROM KokHareket KH
        LEFT JOIN OPCH D18 ON KH.TransType = 18 AND D18.DocEntry = KH.DocEntry
        LEFT JOIN OPDN D20 ON KH.TransType = 20 AND D20.DocEntry = KH.DocEntry
        WHERE KH.rn = 1
    )
    SELECT
          Y.YolAnahtar                                                            AS YolID
        , Y.Derinlik
        , CASE WHEN Y.Derinlik = 12 AND EXISTS (
              SELECT 1 FROM #Kenarlar K3 WHERE K3.ParentItemCode = Y.ItemCode AND K3.ParentDistNumber = Y.DistNumber
          ) THEN 1 ELSE 0 END                                                      AS KesildiMi
        , Y.ItemCode, Y.DistNumber, Y.TakipTipi
        -- Lvl1..12 (eski adi Adim1..12 -- kullanici tercihiyle Lvl'ye cevrildi): GORUNTULEME
        -- SIRASI TERSINE CEVRILMIS -- Lvl1 HER ZAMAN bu yolun NIHAI/SON urunu (Y.ItemCode+
        -- DistNumber ile ayni), Lvl sayisi arttikca geriye (hammaddeye/koke) dogru gidilir.
        -- Kullanici geri bildirimi: elimde nihai urun var, hammaddeye geriye gitmek
        -- istiyorum -- nihai urun eskiden farkli yollarda farkli Seviye numaralarinda
        -- cikiyordu (bazen 3, bazen 9), bu yuzden HER ZAMAN Lvl1'de sabit olacak sekilde
        -- Derinlik'e gore Y.Seviye1..12'nin (kok-once sirasi, degismedi) INDEKSI TERS
        -- CEVRILIYOR: Lvl[k] = Seviye[Derinlik-k+1]. Uretim siparis (OWOR) no'su -- kullanici
        -- geri bildirimi uzerine (12 ayri OwrDocNum kolonu mantikli degil) -- AYRI
        -- kolonlar olarak DEGIL, her Lvl metninin ICINE gomulu (' (OWOR <no>)' eki, Yol
        -- CTE'sindeki Seviye2..12'ye zaten o adimda eklendi). Lvl1 icin Y.OwrDocNum (kokte
        -- NULL) buraya ayni sekilde gomuluyor.
        , CAST(Y.ItemCode + '::' + Y.DistNumber
               + CASE WHEN Y.OwrDocNum IS NULL THEN N'' ELSE N' (OWOR ' + CAST(Y.OwrDocNum AS NVARCHAR(20)) + N')' END
               AS NVARCHAR(600))                                                    AS Lvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.Seviye1 WHEN 3  THEN Y.Seviye2 WHEN 4  THEN Y.Seviye3
                          WHEN 5  THEN Y.Seviye4 WHEN 6  THEN Y.Seviye5 WHEN 7  THEN Y.Seviye6
                          WHEN 8  THEN Y.Seviye7 WHEN 9  THEN Y.Seviye8 WHEN 10 THEN Y.Seviye9
                          WHEN 11 THEN Y.Seviye10 WHEN 12 THEN Y.Seviye11 END        AS Lvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.Seviye1 WHEN 4  THEN Y.Seviye2 WHEN 5  THEN Y.Seviye3
                          WHEN 6  THEN Y.Seviye4 WHEN 7  THEN Y.Seviye5 WHEN 8  THEN Y.Seviye6
                          WHEN 9  THEN Y.Seviye7 WHEN 10 THEN Y.Seviye8 WHEN 11 THEN Y.Seviye9
                          WHEN 12 THEN Y.Seviye10 END                                AS Lvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.Seviye1 WHEN 5  THEN Y.Seviye2 WHEN 6  THEN Y.Seviye3
                          WHEN 7  THEN Y.Seviye4 WHEN 8  THEN Y.Seviye5 WHEN 9  THEN Y.Seviye6
                          WHEN 10 THEN Y.Seviye7 WHEN 11 THEN Y.Seviye8 WHEN 12 THEN Y.Seviye9
                          END                                                        AS Lvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.Seviye1 WHEN 6  THEN Y.Seviye2 WHEN 7  THEN Y.Seviye3
                          WHEN 8  THEN Y.Seviye4 WHEN 9  THEN Y.Seviye5 WHEN 10 THEN Y.Seviye6
                          WHEN 11 THEN Y.Seviye7 WHEN 12 THEN Y.Seviye8 END          AS Lvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.Seviye1 WHEN 7  THEN Y.Seviye2 WHEN 8  THEN Y.Seviye3
                          WHEN 9  THEN Y.Seviye4 WHEN 10 THEN Y.Seviye5 WHEN 11 THEN Y.Seviye6
                          WHEN 12 THEN Y.Seviye7 END                                 AS Lvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.Seviye1 WHEN 8  THEN Y.Seviye2 WHEN 9  THEN Y.Seviye3
                          WHEN 10 THEN Y.Seviye4 WHEN 11 THEN Y.Seviye5 WHEN 12 THEN Y.Seviye6
                          END                                                        AS Lvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.Seviye1 WHEN 9  THEN Y.Seviye2 WHEN 10 THEN Y.Seviye3
                          WHEN 11 THEN Y.Seviye4 WHEN 12 THEN Y.Seviye5 END          AS Lvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.Seviye1 WHEN 10 THEN Y.Seviye2 WHEN 11 THEN Y.Seviye3
                          WHEN 12 THEN Y.Seviye4 END                                AS Lvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.Seviye1 WHEN 11 THEN Y.Seviye2 WHEN 12 THEN Y.Seviye3
                          END                                                        AS Lvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.Seviye1 WHEN 12 THEN Y.Seviye2 END         AS Lvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.Seviye1 END                                AS Lvl12
        -- ItemAdiLvl1..12 / SiparisNoLvl1..12: Lvl1..12 ile BIREBIR AYNI ters-cevirme deseni
        -- (Lvl[k] = Seviye[Derinlik-k+1] idi, burda ItemAdiLvl[k] = ItemAdi[Derinlik-k+1],
        -- SiparisNoLvl[k] = SiparisNo[Derinlik-k+1]) -- Power BI'da ISINSCOPE ile hangi Lvl
        -- seviyesinde oldugumuzu anlayip DOGRU ItemAdiLvl[k]/SiparisNoLvl[k]'yi donduren bir
        -- DAX olcusu bunlari kullanir (bkz. model.bim) -- duz tek bir kolonun (eski ItemName/
        -- UretimNo) HER Lvl'de ayni (sadece kendi/Lvl1) degeri tekrarlamasi sorununu cozer.
        , CASE Y.Derinlik WHEN 1  THEN Y.ItemAdi1 WHEN 2  THEN Y.ItemAdi2 WHEN 3  THEN Y.ItemAdi3
                          WHEN 4  THEN Y.ItemAdi4 WHEN 5  THEN Y.ItemAdi5 WHEN 6  THEN Y.ItemAdi6
                          WHEN 7  THEN Y.ItemAdi7 WHEN 8  THEN Y.ItemAdi8 WHEN 9  THEN Y.ItemAdi9
                          WHEN 10 THEN Y.ItemAdi10 WHEN 11 THEN Y.ItemAdi11 WHEN 12 THEN Y.ItemAdi12 END AS ItemAdiLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.ItemAdi1 WHEN 3  THEN Y.ItemAdi2 WHEN 4  THEN Y.ItemAdi3
                          WHEN 5  THEN Y.ItemAdi4 WHEN 6  THEN Y.ItemAdi5 WHEN 7  THEN Y.ItemAdi6
                          WHEN 8  THEN Y.ItemAdi7 WHEN 9  THEN Y.ItemAdi8 WHEN 10 THEN Y.ItemAdi9
                          WHEN 11 THEN Y.ItemAdi10 WHEN 12 THEN Y.ItemAdi11 END                      AS ItemAdiLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.ItemAdi1 WHEN 4  THEN Y.ItemAdi2 WHEN 5  THEN Y.ItemAdi3
                          WHEN 6  THEN Y.ItemAdi4 WHEN 7  THEN Y.ItemAdi5 WHEN 8  THEN Y.ItemAdi6
                          WHEN 9  THEN Y.ItemAdi7 WHEN 10 THEN Y.ItemAdi8 WHEN 11 THEN Y.ItemAdi9
                          WHEN 12 THEN Y.ItemAdi10 END                                                AS ItemAdiLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.ItemAdi1 WHEN 5  THEN Y.ItemAdi2 WHEN 6  THEN Y.ItemAdi3
                          WHEN 7  THEN Y.ItemAdi4 WHEN 8  THEN Y.ItemAdi5 WHEN 9  THEN Y.ItemAdi6
                          WHEN 10 THEN Y.ItemAdi7 WHEN 11 THEN Y.ItemAdi8 WHEN 12 THEN Y.ItemAdi9
                          END                                                                          AS ItemAdiLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.ItemAdi1 WHEN 6  THEN Y.ItemAdi2 WHEN 7  THEN Y.ItemAdi3
                          WHEN 8  THEN Y.ItemAdi4 WHEN 9  THEN Y.ItemAdi5 WHEN 10 THEN Y.ItemAdi6
                          WHEN 11 THEN Y.ItemAdi7 WHEN 12 THEN Y.ItemAdi8 END                        AS ItemAdiLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.ItemAdi1 WHEN 7  THEN Y.ItemAdi2 WHEN 8  THEN Y.ItemAdi3
                          WHEN 9  THEN Y.ItemAdi4 WHEN 10 THEN Y.ItemAdi5 WHEN 11 THEN Y.ItemAdi6
                          WHEN 12 THEN Y.ItemAdi7 END                                                 AS ItemAdiLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.ItemAdi1 WHEN 8  THEN Y.ItemAdi2 WHEN 9  THEN Y.ItemAdi3
                          WHEN 10 THEN Y.ItemAdi4 WHEN 11 THEN Y.ItemAdi5 WHEN 12 THEN Y.ItemAdi6
                          END                                                                          AS ItemAdiLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.ItemAdi1 WHEN 9  THEN Y.ItemAdi2 WHEN 10 THEN Y.ItemAdi3
                          WHEN 11 THEN Y.ItemAdi4 WHEN 12 THEN Y.ItemAdi5 END                        AS ItemAdiLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.ItemAdi1 WHEN 10 THEN Y.ItemAdi2 WHEN 11 THEN Y.ItemAdi3
                          WHEN 12 THEN Y.ItemAdi4 END                                                 AS ItemAdiLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.ItemAdi1 WHEN 11 THEN Y.ItemAdi2 WHEN 12 THEN Y.ItemAdi3
                          END                                                                          AS ItemAdiLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.ItemAdi1 WHEN 12 THEN Y.ItemAdi2 END                       AS ItemAdiLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.ItemAdi1 END                                                AS ItemAdiLvl12
        , CASE Y.Derinlik WHEN 1  THEN Y.SiparisNo1 WHEN 2  THEN Y.SiparisNo2 WHEN 3  THEN Y.SiparisNo3
                          WHEN 4  THEN Y.SiparisNo4 WHEN 5  THEN Y.SiparisNo5 WHEN 6  THEN Y.SiparisNo6
                          WHEN 7  THEN Y.SiparisNo7 WHEN 8  THEN Y.SiparisNo8 WHEN 9  THEN Y.SiparisNo9
                          WHEN 10 THEN Y.SiparisNo10 WHEN 11 THEN Y.SiparisNo11 WHEN 12 THEN Y.SiparisNo12 END AS SiparisNoLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.SiparisNo1 WHEN 3  THEN Y.SiparisNo2 WHEN 4  THEN Y.SiparisNo3
                          WHEN 5  THEN Y.SiparisNo4 WHEN 6  THEN Y.SiparisNo5 WHEN 7  THEN Y.SiparisNo6
                          WHEN 8  THEN Y.SiparisNo7 WHEN 9  THEN Y.SiparisNo8 WHEN 10 THEN Y.SiparisNo9
                          WHEN 11 THEN Y.SiparisNo10 WHEN 12 THEN Y.SiparisNo11 END                 AS SiparisNoLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.SiparisNo1 WHEN 4  THEN Y.SiparisNo2 WHEN 5  THEN Y.SiparisNo3
                          WHEN 6  THEN Y.SiparisNo4 WHEN 7  THEN Y.SiparisNo5 WHEN 8  THEN Y.SiparisNo6
                          WHEN 9  THEN Y.SiparisNo7 WHEN 10 THEN Y.SiparisNo8 WHEN 11 THEN Y.SiparisNo9
                          WHEN 12 THEN Y.SiparisNo10 END                                              AS SiparisNoLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.SiparisNo1 WHEN 5  THEN Y.SiparisNo2 WHEN 6  THEN Y.SiparisNo3
                          WHEN 7  THEN Y.SiparisNo4 WHEN 8  THEN Y.SiparisNo5 WHEN 9  THEN Y.SiparisNo6
                          WHEN 10 THEN Y.SiparisNo7 WHEN 11 THEN Y.SiparisNo8 WHEN 12 THEN Y.SiparisNo9
                          END                                                                          AS SiparisNoLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.SiparisNo1 WHEN 6  THEN Y.SiparisNo2 WHEN 7  THEN Y.SiparisNo3
                          WHEN 8  THEN Y.SiparisNo4 WHEN 9  THEN Y.SiparisNo5 WHEN 10 THEN Y.SiparisNo6
                          WHEN 11 THEN Y.SiparisNo7 WHEN 12 THEN Y.SiparisNo8 END                    AS SiparisNoLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.SiparisNo1 WHEN 7  THEN Y.SiparisNo2 WHEN 8  THEN Y.SiparisNo3
                          WHEN 9  THEN Y.SiparisNo4 WHEN 10 THEN Y.SiparisNo5 WHEN 11 THEN Y.SiparisNo6
                          WHEN 12 THEN Y.SiparisNo7 END                                               AS SiparisNoLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.SiparisNo1 WHEN 8  THEN Y.SiparisNo2 WHEN 9  THEN Y.SiparisNo3
                          WHEN 10 THEN Y.SiparisNo4 WHEN 11 THEN Y.SiparisNo5 WHEN 12 THEN Y.SiparisNo6
                          END                                                                          AS SiparisNoLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.SiparisNo1 WHEN 9  THEN Y.SiparisNo2 WHEN 10 THEN Y.SiparisNo3
                          WHEN 11 THEN Y.SiparisNo4 WHEN 12 THEN Y.SiparisNo5 END                    AS SiparisNoLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.SiparisNo1 WHEN 10 THEN Y.SiparisNo2 WHEN 11 THEN Y.SiparisNo3
                          WHEN 12 THEN Y.SiparisNo4 END                                               AS SiparisNoLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.SiparisNo1 WHEN 11 THEN Y.SiparisNo2 WHEN 12 THEN Y.SiparisNo3
                          END                                                                          AS SiparisNoLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.SiparisNo1 WHEN 12 THEN Y.SiparisNo2 END                   AS SiparisNoLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.SiparisNo1 END                                              AS SiparisNoLvl12
        , Y.OwrDocEntry
        , Y.OwrPostDate
        -- TipLvl1..12 / TuketilenMiktarLvl1..12 / UretilenMiktarLvl1..12 / MiktarLvl1..12:
        -- ItemAdiLvl/SiparisNoLvl ile BIREBIR AYNI ters-cevirme deseni (Lvl[k] =
        -- Arr[Derinlik-k+1]) -- kullanici geri bildirimi: duz tek bir Tip/TuketilenMiktar/
        -- UretilenMiktar kolonu HER satirda SADECE Lvl1'in (yolun nihai urununun) degerini
        -- tasiyordu, Lvl2+ seviyelere inildiginde de o nihai urunun degeri YANLISLIKLA
        -- tekrar tekrar gorunuyordu (ornegin M tipi bir nihai urunun altindaki ham madde
        -- kalemleri de M, tuketilen bos gosteriyordu, kendi H/gercek miktari degil).
        -- Power BI'da ISINSCOPE ile hangi Lvl'de durulduğu anlasilip O SEVIYENIN kendi
        -- degeri donduruluyor (bkz. model.bim). H (Ham Madde): hic uretilmemis. M (Mamul):
        -- uretilmis AMA hic baska bir uretime bilesen olmamis. YM (Yari Mamul): uretilmis
        -- VE baska bir uretime de bilesen olmus. MiktarLvl, UretilenMiktarLvl ile AYNI
        -- degeri tasir (OWOR.CmpltQty) -- kullanici ayri kolon olsun dedigi icin
        -- ikisi de korunuyor.
        , CASE Y.Derinlik WHEN 1  THEN Y.TipArr1 WHEN 2  THEN Y.TipArr2 WHEN 3  THEN Y.TipArr3
                          WHEN 4  THEN Y.TipArr4 WHEN 5  THEN Y.TipArr5 WHEN 6  THEN Y.TipArr6
                          WHEN 7  THEN Y.TipArr7 WHEN 8  THEN Y.TipArr8 WHEN 9  THEN Y.TipArr9
                          WHEN 10 THEN Y.TipArr10 WHEN 11 THEN Y.TipArr11 WHEN 12 THEN Y.TipArr12 END AS TipLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.TipArr1 WHEN 3  THEN Y.TipArr2 WHEN 4  THEN Y.TipArr3
                          WHEN 5  THEN Y.TipArr4 WHEN 6  THEN Y.TipArr5 WHEN 7  THEN Y.TipArr6
                          WHEN 8  THEN Y.TipArr7 WHEN 9  THEN Y.TipArr8 WHEN 10 THEN Y.TipArr9
                          WHEN 11 THEN Y.TipArr10 WHEN 12 THEN Y.TipArr11 END                      AS TipLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.TipArr1 WHEN 4  THEN Y.TipArr2 WHEN 5  THEN Y.TipArr3
                          WHEN 6  THEN Y.TipArr4 WHEN 7  THEN Y.TipArr5 WHEN 8  THEN Y.TipArr6
                          WHEN 9  THEN Y.TipArr7 WHEN 10 THEN Y.TipArr8 WHEN 11 THEN Y.TipArr9
                          WHEN 12 THEN Y.TipArr10 END                                              AS TipLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.TipArr1 WHEN 5  THEN Y.TipArr2 WHEN 6  THEN Y.TipArr3
                          WHEN 7  THEN Y.TipArr4 WHEN 8  THEN Y.TipArr5 WHEN 9  THEN Y.TipArr6
                          WHEN 10 THEN Y.TipArr7 WHEN 11 THEN Y.TipArr8 WHEN 12 THEN Y.TipArr9
                          END                                                                      AS TipLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.TipArr1 WHEN 6  THEN Y.TipArr2 WHEN 7  THEN Y.TipArr3
                          WHEN 8  THEN Y.TipArr4 WHEN 9  THEN Y.TipArr5 WHEN 10 THEN Y.TipArr6
                          WHEN 11 THEN Y.TipArr7 WHEN 12 THEN Y.TipArr8 END                        AS TipLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.TipArr1 WHEN 7  THEN Y.TipArr2 WHEN 8  THEN Y.TipArr3
                          WHEN 9  THEN Y.TipArr4 WHEN 10 THEN Y.TipArr5 WHEN 11 THEN Y.TipArr6
                          WHEN 12 THEN Y.TipArr7 END                                               AS TipLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.TipArr1 WHEN 8  THEN Y.TipArr2 WHEN 9  THEN Y.TipArr3
                          WHEN 10 THEN Y.TipArr4 WHEN 11 THEN Y.TipArr5 WHEN 12 THEN Y.TipArr6
                          END                                                                      AS TipLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.TipArr1 WHEN 9  THEN Y.TipArr2 WHEN 10 THEN Y.TipArr3
                          WHEN 11 THEN Y.TipArr4 WHEN 12 THEN Y.TipArr5 END                        AS TipLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.TipArr1 WHEN 10 THEN Y.TipArr2 WHEN 11 THEN Y.TipArr3
                          WHEN 12 THEN Y.TipArr4 END                                               AS TipLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.TipArr1 WHEN 11 THEN Y.TipArr2 WHEN 12 THEN Y.TipArr3
                          END                                                                      AS TipLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.TipArr1 WHEN 12 THEN Y.TipArr2 END                       AS TipLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.TipArr1 END                                               AS TipLvl12
        , CASE Y.Derinlik WHEN 1  THEN Y.TuketilenMiktarArr1 WHEN 2  THEN Y.TuketilenMiktarArr2 WHEN 3  THEN Y.TuketilenMiktarArr3
                          WHEN 4  THEN Y.TuketilenMiktarArr4 WHEN 5  THEN Y.TuketilenMiktarArr5 WHEN 6  THEN Y.TuketilenMiktarArr6
                          WHEN 7  THEN Y.TuketilenMiktarArr7 WHEN 8  THEN Y.TuketilenMiktarArr8 WHEN 9  THEN Y.TuketilenMiktarArr9
                          WHEN 10 THEN Y.TuketilenMiktarArr10 WHEN 11 THEN Y.TuketilenMiktarArr11 WHEN 12 THEN Y.TuketilenMiktarArr12 END AS TuketilenMiktarLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.TuketilenMiktarArr1 WHEN 3  THEN Y.TuketilenMiktarArr2 WHEN 4  THEN Y.TuketilenMiktarArr3
                          WHEN 5  THEN Y.TuketilenMiktarArr4 WHEN 6  THEN Y.TuketilenMiktarArr5 WHEN 7  THEN Y.TuketilenMiktarArr6
                          WHEN 8  THEN Y.TuketilenMiktarArr7 WHEN 9  THEN Y.TuketilenMiktarArr8 WHEN 10 THEN Y.TuketilenMiktarArr9
                          WHEN 11 THEN Y.TuketilenMiktarArr10 WHEN 12 THEN Y.TuketilenMiktarArr11 END                             AS TuketilenMiktarLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.TuketilenMiktarArr1 WHEN 4  THEN Y.TuketilenMiktarArr2 WHEN 5  THEN Y.TuketilenMiktarArr3
                          WHEN 6  THEN Y.TuketilenMiktarArr4 WHEN 7  THEN Y.TuketilenMiktarArr5 WHEN 8  THEN Y.TuketilenMiktarArr6
                          WHEN 9  THEN Y.TuketilenMiktarArr7 WHEN 10 THEN Y.TuketilenMiktarArr8 WHEN 11 THEN Y.TuketilenMiktarArr9
                          WHEN 12 THEN Y.TuketilenMiktarArr10 END                                                                 AS TuketilenMiktarLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.TuketilenMiktarArr1 WHEN 5  THEN Y.TuketilenMiktarArr2 WHEN 6  THEN Y.TuketilenMiktarArr3
                          WHEN 7  THEN Y.TuketilenMiktarArr4 WHEN 8  THEN Y.TuketilenMiktarArr5 WHEN 9  THEN Y.TuketilenMiktarArr6
                          WHEN 10 THEN Y.TuketilenMiktarArr7 WHEN 11 THEN Y.TuketilenMiktarArr8 WHEN 12 THEN Y.TuketilenMiktarArr9
                          END                                                                                                     AS TuketilenMiktarLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.TuketilenMiktarArr1 WHEN 6  THEN Y.TuketilenMiktarArr2 WHEN 7  THEN Y.TuketilenMiktarArr3
                          WHEN 8  THEN Y.TuketilenMiktarArr4 WHEN 9  THEN Y.TuketilenMiktarArr5 WHEN 10 THEN Y.TuketilenMiktarArr6
                          WHEN 11 THEN Y.TuketilenMiktarArr7 WHEN 12 THEN Y.TuketilenMiktarArr8 END                               AS TuketilenMiktarLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.TuketilenMiktarArr1 WHEN 7  THEN Y.TuketilenMiktarArr2 WHEN 8  THEN Y.TuketilenMiktarArr3
                          WHEN 9  THEN Y.TuketilenMiktarArr4 WHEN 10 THEN Y.TuketilenMiktarArr5 WHEN 11 THEN Y.TuketilenMiktarArr6
                          WHEN 12 THEN Y.TuketilenMiktarArr7 END                                                                  AS TuketilenMiktarLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.TuketilenMiktarArr1 WHEN 8  THEN Y.TuketilenMiktarArr2 WHEN 9  THEN Y.TuketilenMiktarArr3
                          WHEN 10 THEN Y.TuketilenMiktarArr4 WHEN 11 THEN Y.TuketilenMiktarArr5 WHEN 12 THEN Y.TuketilenMiktarArr6
                          END                                                                                                     AS TuketilenMiktarLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.TuketilenMiktarArr1 WHEN 9  THEN Y.TuketilenMiktarArr2 WHEN 10 THEN Y.TuketilenMiktarArr3
                          WHEN 11 THEN Y.TuketilenMiktarArr4 WHEN 12 THEN Y.TuketilenMiktarArr5 END                               AS TuketilenMiktarLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.TuketilenMiktarArr1 WHEN 10 THEN Y.TuketilenMiktarArr2 WHEN 11 THEN Y.TuketilenMiktarArr3
                          WHEN 12 THEN Y.TuketilenMiktarArr4 END                                                                  AS TuketilenMiktarLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.TuketilenMiktarArr1 WHEN 11 THEN Y.TuketilenMiktarArr2 WHEN 12 THEN Y.TuketilenMiktarArr3
                          END                                                                                                     AS TuketilenMiktarLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.TuketilenMiktarArr1 WHEN 12 THEN Y.TuketilenMiktarArr2 END                              AS TuketilenMiktarLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.TuketilenMiktarArr1 END                                                                  AS TuketilenMiktarLvl12
        , CASE Y.Derinlik WHEN 1  THEN Y.UretilenMiktarArr1 WHEN 2  THEN Y.UretilenMiktarArr2 WHEN 3  THEN Y.UretilenMiktarArr3
                          WHEN 4  THEN Y.UretilenMiktarArr4 WHEN 5  THEN Y.UretilenMiktarArr5 WHEN 6  THEN Y.UretilenMiktarArr6
                          WHEN 7  THEN Y.UretilenMiktarArr7 WHEN 8  THEN Y.UretilenMiktarArr8 WHEN 9  THEN Y.UretilenMiktarArr9
                          WHEN 10 THEN Y.UretilenMiktarArr10 WHEN 11 THEN Y.UretilenMiktarArr11 WHEN 12 THEN Y.UretilenMiktarArr12 END AS UretilenMiktarLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.UretilenMiktarArr1 WHEN 3  THEN Y.UretilenMiktarArr2 WHEN 4  THEN Y.UretilenMiktarArr3
                          WHEN 5  THEN Y.UretilenMiktarArr4 WHEN 6  THEN Y.UretilenMiktarArr5 WHEN 7  THEN Y.UretilenMiktarArr6
                          WHEN 8  THEN Y.UretilenMiktarArr7 WHEN 9  THEN Y.UretilenMiktarArr8 WHEN 10 THEN Y.UretilenMiktarArr9
                          WHEN 11 THEN Y.UretilenMiktarArr10 WHEN 12 THEN Y.UretilenMiktarArr11 END                               AS UretilenMiktarLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.UretilenMiktarArr1 WHEN 4  THEN Y.UretilenMiktarArr2 WHEN 5  THEN Y.UretilenMiktarArr3
                          WHEN 6  THEN Y.UretilenMiktarArr4 WHEN 7  THEN Y.UretilenMiktarArr5 WHEN 8  THEN Y.UretilenMiktarArr6
                          WHEN 9  THEN Y.UretilenMiktarArr7 WHEN 10 THEN Y.UretilenMiktarArr8 WHEN 11 THEN Y.UretilenMiktarArr9
                          WHEN 12 THEN Y.UretilenMiktarArr10 END                                                                  AS UretilenMiktarLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.UretilenMiktarArr1 WHEN 5  THEN Y.UretilenMiktarArr2 WHEN 6  THEN Y.UretilenMiktarArr3
                          WHEN 7  THEN Y.UretilenMiktarArr4 WHEN 8  THEN Y.UretilenMiktarArr5 WHEN 9  THEN Y.UretilenMiktarArr6
                          WHEN 10 THEN Y.UretilenMiktarArr7 WHEN 11 THEN Y.UretilenMiktarArr8 WHEN 12 THEN Y.UretilenMiktarArr9
                          END                                                                                                     AS UretilenMiktarLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.UretilenMiktarArr1 WHEN 6  THEN Y.UretilenMiktarArr2 WHEN 7  THEN Y.UretilenMiktarArr3
                          WHEN 8  THEN Y.UretilenMiktarArr4 WHEN 9  THEN Y.UretilenMiktarArr5 WHEN 10 THEN Y.UretilenMiktarArr6
                          WHEN 11 THEN Y.UretilenMiktarArr7 WHEN 12 THEN Y.UretilenMiktarArr8 END                                 AS UretilenMiktarLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.UretilenMiktarArr1 WHEN 7  THEN Y.UretilenMiktarArr2 WHEN 8  THEN Y.UretilenMiktarArr3
                          WHEN 9  THEN Y.UretilenMiktarArr4 WHEN 10 THEN Y.UretilenMiktarArr5 WHEN 11 THEN Y.UretilenMiktarArr6
                          WHEN 12 THEN Y.UretilenMiktarArr7 END                                                                   AS UretilenMiktarLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.UretilenMiktarArr1 WHEN 8  THEN Y.UretilenMiktarArr2 WHEN 9  THEN Y.UretilenMiktarArr3
                          WHEN 10 THEN Y.UretilenMiktarArr4 WHEN 11 THEN Y.UretilenMiktarArr5 WHEN 12 THEN Y.UretilenMiktarArr6
                          END                                                                                                     AS UretilenMiktarLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.UretilenMiktarArr1 WHEN 9  THEN Y.UretilenMiktarArr2 WHEN 10 THEN Y.UretilenMiktarArr3
                          WHEN 11 THEN Y.UretilenMiktarArr4 WHEN 12 THEN Y.UretilenMiktarArr5 END                                 AS UretilenMiktarLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.UretilenMiktarArr1 WHEN 10 THEN Y.UretilenMiktarArr2 WHEN 11 THEN Y.UretilenMiktarArr3
                          WHEN 12 THEN Y.UretilenMiktarArr4 END                                                                   AS UretilenMiktarLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.UretilenMiktarArr1 WHEN 11 THEN Y.UretilenMiktarArr2 WHEN 12 THEN Y.UretilenMiktarArr3
                          END                                                                                                     AS UretilenMiktarLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.UretilenMiktarArr1 WHEN 12 THEN Y.UretilenMiktarArr2 END                                AS UretilenMiktarLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.UretilenMiktarArr1 END                                                                  AS UretilenMiktarLvl12
        , CASE Y.Derinlik WHEN 1  THEN Y.UretilenMiktarArr1 WHEN 2  THEN Y.UretilenMiktarArr2 WHEN 3  THEN Y.UretilenMiktarArr3
                          WHEN 4  THEN Y.UretilenMiktarArr4 WHEN 5  THEN Y.UretilenMiktarArr5 WHEN 6  THEN Y.UretilenMiktarArr6
                          WHEN 7  THEN Y.UretilenMiktarArr7 WHEN 8  THEN Y.UretilenMiktarArr8 WHEN 9  THEN Y.UretilenMiktarArr9
                          WHEN 10 THEN Y.UretilenMiktarArr10 WHEN 11 THEN Y.UretilenMiktarArr11 WHEN 12 THEN Y.UretilenMiktarArr12 END AS MiktarLvl1
        , CASE Y.Derinlik WHEN 2  THEN Y.UretilenMiktarArr1 WHEN 3  THEN Y.UretilenMiktarArr2 WHEN 4  THEN Y.UretilenMiktarArr3
                          WHEN 5  THEN Y.UretilenMiktarArr4 WHEN 6  THEN Y.UretilenMiktarArr5 WHEN 7  THEN Y.UretilenMiktarArr6
                          WHEN 8  THEN Y.UretilenMiktarArr7 WHEN 9  THEN Y.UretilenMiktarArr8 WHEN 10 THEN Y.UretilenMiktarArr9
                          WHEN 11 THEN Y.UretilenMiktarArr10 WHEN 12 THEN Y.UretilenMiktarArr11 END                               AS MiktarLvl2
        , CASE Y.Derinlik WHEN 3  THEN Y.UretilenMiktarArr1 WHEN 4  THEN Y.UretilenMiktarArr2 WHEN 5  THEN Y.UretilenMiktarArr3
                          WHEN 6  THEN Y.UretilenMiktarArr4 WHEN 7  THEN Y.UretilenMiktarArr5 WHEN 8  THEN Y.UretilenMiktarArr6
                          WHEN 9  THEN Y.UretilenMiktarArr7 WHEN 10 THEN Y.UretilenMiktarArr8 WHEN 11 THEN Y.UretilenMiktarArr9
                          WHEN 12 THEN Y.UretilenMiktarArr10 END                                                                  AS MiktarLvl3
        , CASE Y.Derinlik WHEN 4  THEN Y.UretilenMiktarArr1 WHEN 5  THEN Y.UretilenMiktarArr2 WHEN 6  THEN Y.UretilenMiktarArr3
                          WHEN 7  THEN Y.UretilenMiktarArr4 WHEN 8  THEN Y.UretilenMiktarArr5 WHEN 9  THEN Y.UretilenMiktarArr6
                          WHEN 10 THEN Y.UretilenMiktarArr7 WHEN 11 THEN Y.UretilenMiktarArr8 WHEN 12 THEN Y.UretilenMiktarArr9
                          END                                                                                                     AS MiktarLvl4
        , CASE Y.Derinlik WHEN 5  THEN Y.UretilenMiktarArr1 WHEN 6  THEN Y.UretilenMiktarArr2 WHEN 7  THEN Y.UretilenMiktarArr3
                          WHEN 8  THEN Y.UretilenMiktarArr4 WHEN 9  THEN Y.UretilenMiktarArr5 WHEN 10 THEN Y.UretilenMiktarArr6
                          WHEN 11 THEN Y.UretilenMiktarArr7 WHEN 12 THEN Y.UretilenMiktarArr8 END                                 AS MiktarLvl5
        , CASE Y.Derinlik WHEN 6  THEN Y.UretilenMiktarArr1 WHEN 7  THEN Y.UretilenMiktarArr2 WHEN 8  THEN Y.UretilenMiktarArr3
                          WHEN 9  THEN Y.UretilenMiktarArr4 WHEN 10 THEN Y.UretilenMiktarArr5 WHEN 11 THEN Y.UretilenMiktarArr6
                          WHEN 12 THEN Y.UretilenMiktarArr7 END                                                                   AS MiktarLvl6
        , CASE Y.Derinlik WHEN 7  THEN Y.UretilenMiktarArr1 WHEN 8  THEN Y.UretilenMiktarArr2 WHEN 9  THEN Y.UretilenMiktarArr3
                          WHEN 10 THEN Y.UretilenMiktarArr4 WHEN 11 THEN Y.UretilenMiktarArr5 WHEN 12 THEN Y.UretilenMiktarArr6
                          END                                                                                                     AS MiktarLvl7
        , CASE Y.Derinlik WHEN 8  THEN Y.UretilenMiktarArr1 WHEN 9  THEN Y.UretilenMiktarArr2 WHEN 10 THEN Y.UretilenMiktarArr3
                          WHEN 11 THEN Y.UretilenMiktarArr4 WHEN 12 THEN Y.UretilenMiktarArr5 END                                 AS MiktarLvl8
        , CASE Y.Derinlik WHEN 9  THEN Y.UretilenMiktarArr1 WHEN 10 THEN Y.UretilenMiktarArr2 WHEN 11 THEN Y.UretilenMiktarArr3
                          WHEN 12 THEN Y.UretilenMiktarArr4 END                                                                   AS MiktarLvl9
        , CASE Y.Derinlik WHEN 10 THEN Y.UretilenMiktarArr1 WHEN 11 THEN Y.UretilenMiktarArr2 WHEN 12 THEN Y.UretilenMiktarArr3
                          END                                                                                                     AS MiktarLvl10
        , CASE Y.Derinlik WHEN 11 THEN Y.UretilenMiktarArr1 WHEN 12 THEN Y.UretilenMiktarArr2 END                                AS MiktarLvl11
        , CASE Y.Derinlik WHEN 12 THEN Y.UretilenMiktarArr1 END                                                                  AS MiktarLvl12
        , KK.KokenBelgeTuru, KK.KokenBelgeNo, KK.KokenTedarikci, CAST(KK.KokenTarih AS DATE) AS KokenTarih
    FROM Yol Y
    -- NOT: bu JOIN'e Y.Derinlik = 1 eklemek YANLIS bir duzeltme olurdu (denendi, geri
    -- alindi) -- Derinlik, yolun TOPLAM uzunlugu, kok bu satirda mi anlamina gelmiyor;
    -- coklu-seviyeli her satirin kendi ItemCode/DistNumber'i HER ZAMAN LEAF (Lvl1), asla kok
    -- degil, bu yuzden Derinlik=1 sadece hic tuketilmemis TEK BASINA partilerde dogru olurdu
    -- ve %99 gercek zincirde tedarikciyi YANLISLIKLA bosaltirdi. Her satir KENDI gercek
    -- kokunun bilgisini tasimali (asagidaki gibi, kosulsuz) -- Matrix'te sadece tam kok
    -- seviyesine inilince gorunsun mantigi DAX olcusune tasindi (HASONEVALUE(YolID) guard,
    -- bkz. model.bim).
    LEFT JOIN KokKaynak KK ON KK.ItemCode = Y.KokItemCode AND KK.DistNumber = Y.KokDistNumber
    LEFT JOIN OWOR OW ON OW.DocEntry = Y.OwrDocEntry
    OPTION (MAXRECURSION 20);

    DROP TABLE IF EXISTS #Kenarlar;
END

GO

```


## 6. Katman 3: Power BI proje iskeleti (.pbip)

Proje "Power BI Project" (.pbip) formatında — tek .pbix dosyası değil, klasör yapısı:

```
deneme.pbip                   <- ana proje dosyasi (kucuk JSON, Dataset+Report'u isaret eder)
deneme.Dataset/
  model.bim                   <- semantic model (TMSL/JSON), compatibilityLevel 1567
  ...
deneme.Report/
  report.json                 <- rapor sayfalari/gorselleri (LEGACY tek-dosya format, PBIR DEGIL)
  ...
```

**Önemli:** Bu proje **legacy rapor formatını** kullanıyor (`report.json` tek dosya), yeni PBIR (çoklu dosya, her görsel kendi klasöründe) formatını DEĞİL. `mcp__powerbi-report-mcp__pbir_*` araçları bu formatla uyumlu olmayabilir — doğrudan JSON düzenlemesi (PowerShell `ConvertFrom-Json`/`ConvertTo-Json`) kullanılıyor.

- **model.bim** `compatibilityLevel`: 1567, `culture`: en-US.
- Tablo adı: `UretimPartiYollari` (import modu).
- **Veri kaynağı (Power Query / M):**

```m
let
    Source = Sql.Database("HITSOFTDEVSQL", "Test_Berrmak", [Query="EXEC dbo.HS_URETIM_PARTI_YOLLARI"])
in
    Source
```

(Canlı/üretim ortamında sunucu adı ve veritabanı adı değiştirilmeli — şu an test ortamı `Test_Berrmak` / `HITSOFTDEVSQL`'e bağlı.)

- Rapor 2 sayfadan oluşuyor: "Page 1" (name=`ReportSection`, kullanılmıyor/bos) ve **"Tüm Bileşenler"** (name=`ReportSection1`) — asıl Matrix görseli burada.
- Matrix görseli (`visualType: pivotTable`) sayfa 2'de, konum `x=29.68, y=0, width=1250.61, height=650.04`.

## 7. Katman 4: `model.bim` — semantic model kurulum reçetesi

### 7.1 Kolonlar

Proc'tan gelen 96 kolonun TAMAMI `UretimPartiYollari` tablosuna import ediliyor, ama bunların çoğu **gizli** (`isHidden: true`) — sadece DAX ölçülerinin arkasında "ham veri" olarak kullanılıyor, kullanıcıya doğrudan gösterilmiyor. Görünür olanlar: `YolID`, `Derinlik`, `KesildiMi`, `ItemCode`, `DistNumber`, `TakipTipi`, `OwrDocEntry`, `OwrPostDate`, `KokenBelgeTuru`, `KokenBelgeNo`, `KokenTedarikci`, `KokenTarih`, `Lvl1..12`. Gizli olanlar: `ItemAdiLvl1..12`, `SiparisNoLvl1..12`, `TipLvl1..12`, `TuketilenMiktarLvl1..12`, `UretilenMiktarLvl1..12`, `MiktarLvl1..12` (72 kolon).

**NOT — eski/düz kolonlar YOK artık:** `model.bim`'de düz (flat) `Tip`, `TuketilenMiktar`, `UretilenMiktar`, `Miktar`, `ItemName`, `UretimNo` kolonları KASITLI OLARAK YOK — bunlar yerine aynı isimli DAX ÖLÇÜLERİ var (bkz. 7.2). Eğer bu kolonları proc'tan import edip model.bim'e düz kolon olarak eklerseniz, Matrix'te drill-down yapıldığında HER satırda sadece Lvl1'in (en dıştaki/nihai ürünün) değeri tekrarlanır — bu EN ÇOK TEKRARLANAN bug bu projede (bkz. Bölüm 9).

Tam kolon listesi:

| Kolon | Tip | summarizeBy | Gizli mi |
|---|---|---|---|
| YolID | string | none | hayir |
| Derinlik | int64 | none | hayir |
| KesildiMi | int64 | none | hayir |
| ItemCode | string | none | hayir |
| DistNumber | string | none | hayir |
| TakipTipi | string | none | hayir |
| OwrDocEntry | int64 | sum | hayir |
| OwrPostDate | dateTime | none | hayir |
| KokenBelgeTuru | string | none | hayir |
| KokenBelgeNo | int64 | max | hayir |
| KokenTedarikci | string | none | hayir |
| KokenTarih | dateTime | none | hayir |
| Lvl1 | string | none | hayir |
| Lvl2 | string | none | hayir |
| Lvl3 | string | none | hayir |
| Lvl4 | string | none | hayir |
| Lvl5 | string | none | hayir |
| Lvl6 | string | none | hayir |
| Lvl7 | string | none | hayir |
| Lvl8 | string | none | hayir |
| Lvl9 | string | none | hayir |
| Lvl10 | string | none | hayir |
| Lvl11 | string | none | hayir |
| Lvl12 | string | none | hayir |
| ItemAdiLvl1 | string | none | evet |
| ItemAdiLvl2 | string | none | evet |
| ItemAdiLvl3 | string | none | evet |
| ItemAdiLvl4 | string | none | evet |
| ItemAdiLvl5 | string | none | evet |
| ItemAdiLvl6 | string | none | evet |
| ItemAdiLvl7 | string | none | evet |
| ItemAdiLvl8 | string | none | evet |
| ItemAdiLvl9 | string | none | evet |
| ItemAdiLvl10 | string | none | evet |
| ItemAdiLvl11 | string | none | evet |
| ItemAdiLvl12 | string | none | evet |
| SiparisNoLvl1 | int64 | none | evet |
| SiparisNoLvl2 | int64 | none | evet |
| SiparisNoLvl3 | int64 | none | evet |
| SiparisNoLvl4 | int64 | none | evet |
| SiparisNoLvl5 | int64 | none | evet |
| SiparisNoLvl6 | int64 | none | evet |
| SiparisNoLvl7 | int64 | none | evet |
| SiparisNoLvl8 | int64 | none | evet |
| SiparisNoLvl9 | int64 | none | evet |
| SiparisNoLvl10 | int64 | none | evet |
| SiparisNoLvl11 | int64 | none | evet |
| SiparisNoLvl12 | int64 | none | evet |
| TipLvl1 | string | none | evet |
| TipLvl2 | string | none | evet |
| TipLvl3 | string | none | evet |
| TipLvl4 | string | none | evet |
| TipLvl5 | string | none | evet |
| TipLvl6 | string | none | evet |
| TipLvl7 | string | none | evet |
| TipLvl8 | string | none | evet |
| TipLvl9 | string | none | evet |
| TipLvl10 | string | none | evet |
| TipLvl11 | string | none | evet |
| TipLvl12 | string | none | evet |
| TuketilenMiktarLvl1 | double | sum | evet |
| TuketilenMiktarLvl2 | double | sum | evet |
| TuketilenMiktarLvl3 | double | sum | evet |
| TuketilenMiktarLvl4 | double | sum | evet |
| TuketilenMiktarLvl5 | double | sum | evet |
| TuketilenMiktarLvl6 | double | sum | evet |
| TuketilenMiktarLvl7 | double | sum | evet |
| TuketilenMiktarLvl8 | double | sum | evet |
| TuketilenMiktarLvl9 | double | sum | evet |
| TuketilenMiktarLvl10 | double | sum | evet |
| TuketilenMiktarLvl11 | double | sum | evet |
| TuketilenMiktarLvl12 | double | sum | evet |
| UretilenMiktarLvl1 | double | sum | evet |
| UretilenMiktarLvl2 | double | sum | evet |
| UretilenMiktarLvl3 | double | sum | evet |
| UretilenMiktarLvl4 | double | sum | evet |
| UretilenMiktarLvl5 | double | sum | evet |
| UretilenMiktarLvl6 | double | sum | evet |
| UretilenMiktarLvl7 | double | sum | evet |
| UretilenMiktarLvl8 | double | sum | evet |
| UretilenMiktarLvl9 | double | sum | evet |
| UretilenMiktarLvl10 | double | sum | evet |
| UretilenMiktarLvl11 | double | sum | evet |
| UretilenMiktarLvl12 | double | sum | evet |
| MiktarLvl1 | double | sum | evet |
| MiktarLvl2 | double | sum | evet |
| MiktarLvl3 | double | sum | evet |
| MiktarLvl4 | double | sum | evet |
| MiktarLvl5 | double | sum | evet |
| MiktarLvl6 | double | sum | evet |
| MiktarLvl7 | double | sum | evet |
| MiktarLvl8 | double | sum | evet |
| MiktarLvl9 | double | sum | evet |
| MiktarLvl10 | double | sum | evet |
| MiktarLvl11 | double | sum | evet |
| MiktarLvl12 | double | sum | evet |


### 7.2 DAX ölçüleri — ISINSCOPE deseni (bu projenin en önemli tekniği)

**Problem:** Matrix'te `Lvl1..Lvl12` hepsi "Rows" alanına stepped-layout hiyerarşi olarak eklenirse (Lvl1 en dışta/kapalı, Lvl2..12 drill-down ile açılıyor), düz bir kolon (ör. `TuketilenMiktar`) her zaman SADECE o SQL satırının `Y.ItemCode/Y.DistNumber` (= Lvl1, yolun nihai ürünü) değerini taşır. Kullanıcı Lvl3'e drill-down yapıp ara bir ham maddeyi görmek istediğinde, o satırda hâlâ Lvl1'in (nihai ürünün) `TuketilenMiktar` değeri görünür — YANLIŞ.

**Çözüm:** SQL'de her alan için `<Alan>Lvl1..12` adında 12 GİZLİ kolon üretiliyor (final SELECT'teki ters-çevirme ile — bkz. Bölüm 5). `model.bim`'de düz kolon YERİNE aynı isimli bir DAX ölçüsü tanımlanıyor:

```dax
SWITCH(TRUE(),
  ISINSCOPE(UretimPartiYollari[Lvl12]), MAX(UretimPartiYollari[TuketilenMiktarLvl12]),
  ISINSCOPE(UretimPartiYollari[Lvl11]), MAX(UretimPartiYollari[TuketilenMiktarLvl11]),
  ISINSCOPE(UretimPartiYollari[Lvl10]), MAX(UretimPartiYollari[TuketilenMiktarLvl10]),
  ISINSCOPE(UretimPartiYollari[Lvl9]),  MAX(UretimPartiYollari[TuketilenMiktarLvl9]),
  ISINSCOPE(UretimPartiYollari[Lvl8]),  MAX(UretimPartiYollari[TuketilenMiktarLvl8]),
  ISINSCOPE(UretimPartiYollari[Lvl7]),  MAX(UretimPartiYollari[TuketilenMiktarLvl7]),
  ISINSCOPE(UretimPartiYollari[Lvl6]),  MAX(UretimPartiYollari[TuketilenMiktarLvl6]),
  ISINSCOPE(UretimPartiYollari[Lvl5]),  MAX(UretimPartiYollari[TuketilenMiktarLvl5]),
  ISINSCOPE(UretimPartiYollari[Lvl4]),  MAX(UretimPartiYollari[TuketilenMiktarLvl4]),
  ISINSCOPE(UretimPartiYollari[Lvl3]),  MAX(UretimPartiYollari[TuketilenMiktarLvl3]),
  ISINSCOPE(UretimPartiYollari[Lvl2]),  MAX(UretimPartiYollari[TuketilenMiktarLvl2]),
  ISINSCOPE(UretimPartiYollari[Lvl1]),  MAX(UretimPartiYollari[TuketilenMiktarLvl1]),
  BLANK())
```

`ISINSCOPE(Lvl[k])` o anki Matrix hücresinde Lvl[k]'nin AKTİF OLARAK gruplandığı (yani kullanıcının drill-down ile o seviyeye kadar indiği) en İÇ/en SPESİFİK seviyeyi tespit eder; `SWITCH` en derinden (Lvl12) en sığa (Lvl1) doğru kontrol ederek "şu an hangi seviyedeyiz" sorusuna cevap bulur ve O SEVİYENİN kendi `<Alan>Lvl[k]` değerini döndürür.

Bu desen `TuketilenMiktar`, `UretilenMiktar`, `Miktar`, `Tip`, `KalemAdi` (eski adı ItemName), `UretimNo` için BİREBİR AYNI şekilde (12 satırlık SWITCH bloğu, sadece `<Alan>Lvl[k]` kısmı değişiyor) uygulanıyor.

**İstisna — Köken/tedarikçi bilgisi:** Vendor bilgisi bu desenle DEĞİL, `HASONEVALUE` + `CONCATENATEX` ile çözülüyor, çünkü bir düğüme BİRDEN FAZLA farklı yoldan FARKLI tedarikçi ulaşabilir (ör. aynı ara parti hem PULVER KIMYA'dan hem ASCUT LAZER'den gelen ham maddelerle üretilmiş olabilir) — tek bir "doğru seviye" kavramı yetmez, Matrix tam olarak tek bir YolID'ye (yani tek bir spesifik yola) inilmediği sürece BOŞ kalmalı, inildiğinde ise TÜM farklı değerler virgülle birleştirilmeli:

```dax
KokenTedarikciListesi =
IF(
  HASONEVALUE(UretimPartiYollari[YolID]),
  CONCATENATEX(
    FILTER(DISTINCT(UretimPartiYollari[KokenTedarikci]), NOT ISBLANK(UretimPartiYollari[KokenTedarikci])),
    UretimPartiYollari[KokenTedarikci], ", "
  )
)
```

**Tüm ölçülerin tam (üretilmiş) metni:**

```dax

-- Measure: KokenTedarikciListesi
KokenTedarikciListesi = IF(HASONEVALUE(UretimPartiYollari[YolID]), CONCATENATEX(FILTER(DISTINCT(UretimPartiYollari[KokenTedarikci]), NOT ISBLANK(UretimPartiYollari[KokenTedarikci])), UretimPartiYollari[KokenTedarikci], ", "))

-- Measure: KokenBelgeNoListesi
KokenBelgeNoListesi = IF(HASONEVALUE(UretimPartiYollari[YolID]), CONCATENATEX(FILTER(DISTINCT(UretimPartiYollari[KokenBelgeNo]), NOT ISBLANK(UretimPartiYollari[KokenBelgeNo])), UretimPartiYollari[KokenBelgeNo], ", "))

-- Measure: KokenBelgeTuruListesi
KokenBelgeTuruListesi = IF(HASONEVALUE(UretimPartiYollari[YolID]), CONCATENATEX(FILTER(DISTINCT(UretimPartiYollari[KokenBelgeTuru]), NOT ISBLANK(UretimPartiYollari[KokenBelgeTuru])), UretimPartiYollari[KokenBelgeTuru], ", "))

-- Measure: KalemAdi
KalemAdi = SWITCH(TRUE(), ISINSCOPE(UretimPartiYollari[Lvl12]), MAX(UretimPartiYollari[ItemAdiLvl12]), ISINSCOPE(UretimPartiYollari[Lvl11]), MAX(UretimPartiYollari[ItemAdiLvl11]), ISINSCOPE(UretimPartiYollari[Lvl10]), MAX(UretimPartiYollari[ItemAdiLvl10]), ISINSCOPE(UretimPartiYollari[Lvl9]), MAX(UretimPartiYollari[ItemAdiLvl9]), ISINSCOPE(UretimPartiYollari[Lvl8]), MAX(UretimPartiYollari[ItemAdiLvl8]), ISINSCOPE(UretimPartiYollari[Lvl7]), MAX(UretimPartiYollari[ItemAdiLvl7]), ISINSCOPE(UretimPartiYollari[Lvl6]), MAX(UretimPartiYollari[ItemAdiLvl6]), ISINSCOPE(UretimPartiYollari[Lvl5]), MAX(UretimPartiYollari[ItemAdiLvl5]), ISINSCOPE(UretimPartiYollari[Lvl4]), MAX(UretimPartiYollari[ItemAdiLvl4]), ISINSCOPE(UretimPartiYollari[Lvl3]), MAX(UretimPartiYollari[ItemAdiLvl3]), ISINSCOPE(UretimPartiYollari[Lvl2]), MAX(UretimPartiYollari[ItemAdiLvl2]), ISINSCOPE(UretimPartiYollari[Lvl1]), MAX(UretimPartiYollari[ItemAdiLvl1]), BLANK())

-- Measure: UretimNo
UretimNo = SWITCH(TRUE(), ISINSCOPE(UretimPartiYollari[Lvl12]), MAX(UretimPartiYollari[SiparisNoLvl12]), ISINSCOPE(UretimPartiYollari[Lvl11]), MAX(UretimPartiYollari[SiparisNoLvl11]), ISINSCOPE(UretimPartiYollari[Lvl10]), MAX(UretimPartiYollari[SiparisNoLvl10]), ISINSCOPE(UretimPartiYollari[Lvl9]), MAX(UretimPartiYollari[SiparisNoLvl9]), ISINSCOPE(UretimPartiYollari[Lvl8]), MAX(UretimPartiYollari[SiparisNoLvl8]), ISINSCOPE(UretimPartiYollari[Lvl7]), MAX(UretimPartiYollari[SiparisNoLvl7]), ISINSCOPE(UretimPartiYollari[Lvl6]), MAX(UretimPartiYollari[SiparisNoLvl6]), ISINSCOPE(UretimPartiYollari[Lvl5]), MAX(UretimPartiYollari[SiparisNoLvl5]), ISINSCOPE(UretimPartiYollari[Lvl4]), MAX(UretimPartiYollari[SiparisNoLvl4]), ISINSCOPE(UretimPartiYollari[Lvl3]), MAX(UretimPartiYollari[SiparisNoLvl3]), ISINSCOPE(UretimPartiYollari[Lvl2]), MAX(UretimPartiYollari[SiparisNoLvl2]), ISINSCOPE(UretimPartiYollari[Lvl1]), MAX(UretimPartiYollari[SiparisNoLvl1]), BLANK())

-- Measure: Tip
Tip = SWITCH(TRUE(), ISINSCOPE(UretimPartiYollari[Lvl12]), MAX(UretimPartiYollari[TipLvl12]), ISINSCOPE(UretimPartiYollari[Lvl11]), MAX(UretimPartiYollari[TipLvl11]), ISINSCOPE(UretimPartiYollari[Lvl10]), MAX(UretimPartiYollari[TipLvl10]), ISINSCOPE(UretimPartiYollari[Lvl9]), MAX(UretimPartiYollari[TipLvl9]), ISINSCOPE(UretimPartiYollari[Lvl8]), MAX(UretimPartiYollari[TipLvl8]), ISINSCOPE(UretimPartiYollari[Lvl7]), MAX(UretimPartiYollari[TipLvl7]), ISINSCOPE(UretimPartiYollari[Lvl6]), MAX(UretimPartiYollari[TipLvl6]), ISINSCOPE(UretimPartiYollari[Lvl5]), MAX(UretimPartiYollari[TipLvl5]), ISINSCOPE(UretimPartiYollari[Lvl4]), MAX(UretimPartiYollari[TipLvl4]), ISINSCOPE(UretimPartiYollari[Lvl3]), MAX(UretimPartiYollari[TipLvl3]), ISINSCOPE(UretimPartiYollari[Lvl2]), MAX(UretimPartiYollari[TipLvl2]), ISINSCOPE(UretimPartiYollari[Lvl1]), MAX(UretimPartiYollari[TipLvl1]), BLANK())

-- Measure: TuketilenMiktar
TuketilenMiktar = SWITCH(TRUE(), ISINSCOPE(UretimPartiYollari[Lvl12]), MAX(UretimPartiYollari[TuketilenMiktarLvl12]), ISINSCOPE(UretimPartiYollari[Lvl11]), MAX(UretimPartiYollari[TuketilenMiktarLvl11]), ISINSCOPE(UretimPartiYollari[Lvl10]), MAX(UretimPartiYollari[TuketilenMiktarLvl10]), ISINSCOPE(UretimPartiYollari[Lvl9]), MAX(UretimPartiYollari[TuketilenMiktarLvl9]), ISINSCOPE(UretimPartiYollari[Lvl8]), MAX(UretimPartiYollari[TuketilenMiktarLvl8]), ISINSCOPE(UretimPartiYollari[Lvl7]), MAX(UretimPartiYollari[TuketilenMiktarLvl7]), ISINSCOPE(UretimPartiYollari[Lvl6]), MAX(UretimPartiYollari[TuketilenMiktarLvl6]), ISINSCOPE(UretimPartiYollari[Lvl5]), MAX(UretimPartiYollari[TuketilenMiktarLvl5]), ISINSCOPE(UretimPartiYollari[Lvl4]), MAX(UretimPartiYollari[TuketilenMiktarLvl4]), ISINSCOPE(UretimPartiYollari[Lvl3]), MAX(UretimPartiYollari[TuketilenMiktarLvl3]), ISINSCOPE(UretimPartiYollari[Lvl2]), MAX(UretimPartiYollari[TuketilenMiktarLvl2]), ISINSCOPE(UretimPartiYollari[Lvl1]), MAX(UretimPartiYollari[TuketilenMiktarLvl1]), BLANK())

-- Measure: UretilenMiktar
UretilenMiktar = SWITCH(TRUE(), ISINSCOPE(UretimPartiYollari[Lvl12]), MAX(UretimPartiYollari[UretilenMiktarLvl12]), ISINSCOPE(UretimPartiYollari[Lvl11]), MAX(UretimPartiYollari[UretilenMiktarLvl11]), ISINSCOPE(UretimPartiYollari[Lvl10]), MAX(UretimPartiYollari[UretilenMiktarLvl10]), ISINSCOPE(UretimPartiYollari[Lvl9]), MAX(UretimPartiYollari[UretilenMiktarLvl9]), ISINSCOPE(UretimPartiYollari[Lvl8]), MAX(UretimPartiYollari[UretilenMiktarLvl8]), ISINSCOPE(UretimPartiYollari[Lvl7]), MAX(UretimPartiYollari[UretilenMiktarLvl7]), ISINSCOPE(UretimPartiYollari[Lvl6]), MAX(UretimPartiYollari[UretilenMiktarLvl6]), ISINSCOPE(UretimPartiYollari[Lvl5]), MAX(UretimPartiYollari[UretilenMiktarLvl5]), ISINSCOPE(UretimPartiYollari[Lvl4]), MAX(UretimPartiYollari[UretilenMiktarLvl4]), ISINSCOPE(UretimPartiYollari[Lvl3]), MAX(UretimPartiYollari[UretilenMiktarLvl3]), ISINSCOPE(UretimPartiYollari[Lvl2]), MAX(UretimPartiYollari[UretilenMiktarLvl2]), ISINSCOPE(UretimPartiYollari[Lvl1]), MAX(UretimPartiYollari[UretilenMiktarLvl1]), BLANK())

-- Measure: Miktar
Miktar = SWITCH(TRUE(), ISINSCOPE(UretimPartiYollari[Lvl12]), MAX(UretimPartiYollari[MiktarLvl12]), ISINSCOPE(UretimPartiYollari[Lvl11]), MAX(UretimPartiYollari[MiktarLvl11]), ISINSCOPE(UretimPartiYollari[Lvl10]), MAX(UretimPartiYollari[MiktarLvl10]), ISINSCOPE(UretimPartiYollari[Lvl9]), MAX(UretimPartiYollari[MiktarLvl9]), ISINSCOPE(UretimPartiYollari[Lvl8]), MAX(UretimPartiYollari[MiktarLvl8]), ISINSCOPE(UretimPartiYollari[Lvl7]), MAX(UretimPartiYollari[MiktarLvl7]), ISINSCOPE(UretimPartiYollari[Lvl6]), MAX(UretimPartiYollari[MiktarLvl6]), ISINSCOPE(UretimPartiYollari[Lvl5]), MAX(UretimPartiYollari[MiktarLvl5]), ISINSCOPE(UretimPartiYollari[Lvl4]), MAX(UretimPartiYollari[MiktarLvl4]), ISINSCOPE(UretimPartiYollari[Lvl3]), MAX(UretimPartiYollari[MiktarLvl3]), ISINSCOPE(UretimPartiYollari[Lvl2]), MAX(UretimPartiYollari[MiktarLvl2]), ISINSCOPE(UretimPartiYollari[Lvl1]), MAX(UretimPartiYollari[MiktarLvl1]), BLANK())

```

## 8. Katman 5: `report.json` — Matrix görseli kurulum reçetesi

Sayfa "Tüm Bileşenler" (`ReportSection1`) üzerindeki Matrix (`pivotTable`) görseli:

**Rows (hiyerarşi, sırayla — stepped layout, Power BI tüm bu alanları TEK indentli kolonda birleştirir):**
`Lvl1, Lvl2, Lvl3, Lvl4, Lvl5, Lvl6, Lvl7, Lvl8, Lvl9, Lvl10, Lvl11, Lvl12`

**Values (sırayla):**
`KokenTedarikciListesi, KokenBelgeNoListesi, KokenBelgeTuruListesi, KalemAdi, UretimNo, Tip, TuketilenMiktar, UretilenMiktar, Miktar`

**Alan bağlama tipi — ÇOK ÖNEMLİ:** `Lvl1..12` düz KOLON referansı (`{"Column":{...}}`). `KokenTedarikciListesi` vb. ile `KalemAdi`/`UretimNo`/`Tip`/`TuketilenMiktar`/`UretilenMiktar`/`Miktar` ise hepsi **ÖLÇÜ (Measure)** referansı — `report.json`'un `prototypeQuery.Select` dizisinde şu formatta olmalı:

```json
{
  "Measure": {
    "Expression": { "SourceRef": { "Source": "u" } },
    "Property": "TuketilenMiktar"
  },
  "Name": "UretimPartiYollari.TuketilenMiktar",
  "NativeReferenceName": "TuketilenMiktar"
}
```

(Measure tipi `Sum(...)`/`Max(...)` sarmalayıcı İSTEMİYOR, sade `TabloAdi.OlcuAdi` — bir Aggregation/Column tipi referanstan FARKLI.) Aynı obje `projections.Values` dizisinde `{"queryRef": "UretimPartiYollari.TuketilenMiktar"}` olarak da bulunmalı — **Select ve Values dizilerindeki `Name`/`queryRef` STRING'LERİ BİREBİR AYNI OLMALI**, aksi halde Power BI alanı çözemez (boş görünür) veya eski/yanlış bir aggregation davranışı sergiler.

**Kayıtlı filtre (test/doğrulama için kullanılan örnek):** Matrix'te `Lvl1 = 'KSA400002406::OGZ_2 (OWOR 27796)'` filtresi var.

## 9. Kritik gotcha'lar (bu projede gerçekten yaşanmış, tekrar düşülmemesi gereken hatalar)

1. **Düz kolon = yanlış seviye bug'ı (bkz. Bölüm 7.2).** Bu projenin EN ÇOK tekrarlanan hatası: `TuketilenMiktar`/`UretilenMiktar`/`Tip`/`Miktar`/`ItemName`/`UretimNo` gibi alanları SQL'den gelen düz kolon olarak Matrix'e eklemek, drill-down'da sadece Lvl1'in (nihai ürünün) değerini tekrar tekrar gösterir. HER ZAMAN ISINSCOPE deseni kullanılmalı.

2. **Power BI Desktop açıkken `model.bim`/`report.json` dışarıdan düzenleme.** Desktop açıkken dosyalar dışarıdan (Claude/elle) değiştirilirse, Desktop bunu fark ETMEZ. Kullanıcı Desktop'ı kapattığında, Desktop kendi (eski, değişiklikten habersiz) hafızasındaki hâli diskin üzerine YAZIP yapılan değişiklikleri SİLER. **Kural:** dosya düzenlemeden ÖNCE `mcp__powerbi-modeling__connection_operations` → `ListLocalInstances` ile Desktop'ın GERÇEKTEN kapalı olduğunu doğrula (0 instance dönmeli).

3. **C# `@"..."` verbatim string içinde SQL yorumlarına düz tırnak (`"..."`) koymak.** String'i erken sonlandırıp garip derleme hataları üretir (CS1002, CS1010, CS1044 vb. — hepsi "string disinda kaldik" belirtisi). Yorumlarda tırnak gerekiyorsa kaldır ya da `""` ile escape et. Derleme hatası bu şekilde patlarsa, kök sebep genelde satırlarca aşağıda değil, string'in GERÇEKTEN bittiği noktada arayın (bir Python/PowerShell scripti ile `""`'leri atlayarak ilk gerçek `"` karakterini bulmak en hızlı teşhis yöntemi).

4. **`sqlcmd -i` için deployment script'i UTF-8 BOM ile yazılmalı** (`New-Object System.Text.UTF8Encoding($true)`), yoksa Türkçe karakterler (`ı`, `ş`, `ğ`, `İ`, `Ç`, `Ö`, `Ü` vb.) bozuk kodlanır (`sqlcmd` BOM yoksa yanlış codepage varsayıyor). **`model.bim`/`report.json` için ise BOM OLMAMALI** (`UTF8Encoding($false)`) — Power BI bu dosyaları BOM'suz bekliyor.

5. **Windows PowerShell 5.1'in `Get-Content` / string okuma varsayılan encoding'i, BOM'suz UTF-8 dosyalarda Türkçe karakterleri bozabilir (mojibake: `İ` → `Ã„Â°` gibi).** Kaynak dosyaları okurken HER ZAMAN `[System.IO.File]::ReadAllText($path, [System.Text.Encoding]::UTF8)` kullanın, çıplak `Get-Content $path -Raw` değil.

6. **SQL Server recursive CTE kısıtları (özyinelemeli kısımda):** aggregate fonksiyon YOK (Msg 467), subquery YOK, outer join (LEFT/RIGHT/FULL) YOK (Msg 462) — hiçbirine izin verilmiyor; "recursive member" sadece INNER JOIN + düz CASE/skaler ifade kullanabilir. Aggregate/lookup gereken her şey ÖNCEDEN, ayrı (özyineleme-dışı) bir CTE'de hesaplanıp JOIN ile okunmalı (bkz. `KalemTuketim` CTE'si, Bölüm 5).

7. **Recursive CTE anchor/recursive tip uyumu (Msg 240):** anchor (taban) ve recursive (özyinelemeli) kısımdaki AYNI sütun TAM OLARAK aynı tipte olmalı — `FLOAT` vs ima edilen `NUMERIC/DECIMAL` farkı bile hata verir. Her iki tarafta da açıkça `CAST(... AS FLOAT)` kullanın.

8. **Yeni eklenen gizli yardımcı kolonların `isHidden` bayrağı, Power BI Desktop'ın kendi save mekanizmasıyla sıfırlanabiliyor** (gotcha #2'nin bir yan etkisi olarak gözlemlendi — columns korunmuş ama isHidden kaybolmuştu). `model.bim` değişikliğinden sonra `isHidden: true` olması gereken TÜM kolonları tekrar kontrol edin.

## 10. Build/deploy sırası (adım adım, sıfırdan)

1. `ClassLayer/UserForms/UretimTakipSql.cs` içine `GetUretimPartiKenarlariSQL` (Bölüm 4) ve `GetUretimPartiYollariSQL` (Bölüm 5) metodlarını ekle/doğrula.
2. `MSBuild "Hitsoft_Eklentiler.csproj" /p:Configuration=Debug /nologo /v:minimal` ile derle. (Git Bash'te `/p:` bayraklarının MSYS tarafından path'e çevrilmesini önlemek için `export MSYS2_ARG_CONV_EXCL="*"` şart.)
3. Derlenen metinden SQL'i PowerShell ile çıkar (`@"..."` arası, `""` → `"` dönüşümüyle, `[System.IO.File]::ReadAllText(..., [System.Text.Encoding]::UTF8)` kullanarak), `DROP VIEW/PROCEDURE IF EXISTS` + `CREATE VIEW/PROCEDURE` olarak `.sql` dosyasına yaz (UTF-8 BOM ile).
4. ÖNCE `HS_URETIM_PARTI_KENARLARI` view'ını, SONRA `HS_URETIM_PARTI_YOLLARI` proc'unu `sqlcmd -i <script>` ile hedef veritabanına deploy et (proc, view'a bağımlı — sıra önemli).
5. Doğrulama: proc'u `INSERT INTO #temp EXEC dbo.HS_URETIM_PARTI_YOLLARI` ile çalıştırıp spesifik örnek satırları kontrol et (bkz. Bölüm 11).
6. `deneme.pbip`'i Power BI Desktop'ta aç (veya `model.bim`/`report.json`'u Bölüm 6-8'deki reçeteye göre sıfırdan oluştur), veri kaynağını (Bölüm 6, M query) hedef sunucu/veritabanına göre güncelle, Refresh yap.
7. Matrix'i drill-down ile test et — her seviyede `Tip`/`TuketilenMiktar`/`UretilenMiktar`/`KalemAdi`/`UretimNo`'nun O SEVİYENİN kendi kalemine ait değerleri gösterdiğini doğrula (Lvl1'in değerlerinin tekrarlanmadığını kontrol et — bkz. gotcha #1).

## 11. Doğrulama / test sorguları

```sql
-- Proc'u gecici tabloya calistirip ornek bir zinciri kontrol et
IF OBJECT_ID('tempdb..#R') IS NOT NULL DROP TABLE #R;
-- (CREATE TABLE #R (...) bolum 5'teki tum kolonlarla, sonra:)
INSERT INTO #R EXEC dbo.HS_URETIM_PARTI_YOLLARI;

SELECT COUNT(*) FROM #R;  -- ~238.816 civari beklenir, asiri buyume olmamali

-- Belirli bir zincirin her seviyede KENDI dogru degerlerini verdigini dogrula
SELECT Derinlik, Lvl1, Lvl2, Lvl3, Lvl4,
       TipLvl1, TipLvl2, TipLvl3, TipLvl4,
       TuketilenMiktarLvl1, TuketilenMiktarLvl2, TuketilenMiktarLvl3, TuketilenMiktarLvl4,
       UretilenMiktarLvl1, UretilenMiktarLvl2, UretilenMiktarLvl3, UretilenMiktarLvl4
FROM #R
WHERE Lvl1 = 'KSA400002406::OGZ_2 (OWOR 27796)' AND Lvl4 IS NOT NULL;
```

Beklenen: her `Lvl[k]` sütunundaki kalemin `TipLvl[k]`/`TuketilenMiktarLvl[k]`/`UretilenMiktarLvl[k]` değerleri O KALEMİN kendi gerçek niteliğini yansıtmalı (ör. bir ham madde `TipLvl4='H'`, kendi tükettiği miktar dolu, kendi ürettiği miktar NULL olmalı) — Lvl1'in (nihai ürünün) değerleri HİÇBİR ZAMAN diğer seviyelere sızmamalı.
