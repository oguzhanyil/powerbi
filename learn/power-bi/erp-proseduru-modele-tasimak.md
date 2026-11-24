# ERP rapor prosedürünü Power BI modeline taşımak

| | |
|---|---|
| Kategori | power-bi |
| Seviye | ileri |
| Ön koşul | [parent-child-hiyerarsi.md](parent-child-hiyerarsi.md), [dax-filtre-baglami.md](dax-filtre-baglami.md), [power-query-parametre.md](power-query-parametre.md) |
| Kaynak | bir ERP'nin mizan rapor prosedürü (21 parametre) Power BI raporuna uyarlanırken |
| Doğrulama | [examples/para-birimi-modlari.sql](../examples/para-birimi-modlari.sql) HANA'da çalıştırıldı; model tarafı Desktop'ta **doğrulanmadı** ([reviews/2026-11-12-erp-proseduru-modele-tasimak.md](../reviews/2026-11-12-erp-proseduru-modele-tasimak.md)) |

## 1. Öğrenme hedefi

Bu dersin sonunda:
- bir rapor prosedürünün parametrelerini **dilimleyici / ölçü / sütun / hiç taşınmaz** diye sınıflandırabileceksin,
- "bağlantısız tablo + `SELECTEDVALUE`" desenini bir mod seçici olarak kurabileceksin,
- ERP'nin önceden hesaplamış olduğu kolonları kullanmanın ne zaman doğru olduğunu söyleyebileceksin,
- taşıma sonrası mutabakatın neden parametre parametre yapılması gerektiğini açıklayabileceksin.

## 2. Hangi problemi çözer?

Çoğu ERP'de rapor ekranı bir saklı yordamı (stored procedure) parametrelerle çağırır. Kullanıcı "aynı raporu Power BI'da istiyorum" dediğinde iki yanlış yol var:

| Yanlış yol | Ne olur |
|---|---|
| Prosedürü Power BI'dan çağırmak | Her dilimleyici değişiminde sunucuya gidilir, parametreler Power BI'da seçilemez (prosedür sabit girdi bekler), Import modunda da tek bir parametre setine kilitlenirsin. |
| Prosedürün SQL'ini olduğu gibi kopyalamak | Prosedürün gövdesi parametreler için `CASE WHEN :param = ...` ile doludur. Bu mantık SQL'de kalırsa Power BI'da seçilebilir olmaz; raporun esnekliği kaybolur. |

Doğru yol: prosedürü **okuyup mantığını katmanlara dağıtmak**. Her parametre, modelde bir yere karşılık gelir ya da hiç gelmez.

## 3. Temel kavramlar

- **Saklı yordam (stored procedure):** Veritabanında duran, parametre alan kod. Rapor ekranının arkasındaki hesap.
- **Bağlantısız tablo (disconnected table):** Hiçbir tabloyla ilişkisi olmayan tablo. Hiçbir şeyi filtrelemez; dilimleyicide seçilen değeri ölçüler okur. Bir "ayar düğmesi"dir.
- **Mod seçici:** Ölçünün hangi kaynak sütunu toplayacağını kullanıcının seçmesi.
- **Önceden hesaplanmış kolon:** ERP'nin aynı tutarı birden fazla para biriminde saklaması.

## 4. Adım adım: parametre → model eşlemesi

Prosedürün parametrelerini dört kovaya ayır. Soru şu: **bu parametre neyi değiştiriyor?**

| Parametre neyi değiştiriyor | Modeldeki yeri | Örnek |
|---|---|---|
| Hangi **satırların** hesaba katılacağını | Sütun + dilimleyici | "Açılış/kapanış fişleri dahil mi?" → satırı etiketleyen bir sütun, dilimleyiciden seçilir |
| **Hangi kaynak sütunun** toplanacağını | Bağlantısız mod tablosu + `SWITCH`'li ölçü | "Hangi para biriminde?" |
| Satırların **nasıl gruplanacağını** | Hiyerarşi seviyesi / alan parametresi | "Cari detay göster", "hesap seviyesi" |
| Yalnız **ekran biçimini** | Hiç taşınmaz | Sayfa boyutu, yazı tipi, "sıfır bakiyeleri gizle" (Power BI bunu kendi yapar) |

Sınıflandırmayı yapmadan koda başlamak, bu dersin çıktığı projede birkaç tur kaybettirdi: aynı istek üç farklı şekilde kurulup ikisi atıldı.

### 4.1. "Hangi satırlar" — sütun + dilimleyici

Prosedürde tipik kalıp şudur: bir bayrak 0 ise belirli fiş türleri dışlanır, değilse hepsi girer.

```sql
-- Prosedürdeki kalıp (sadeleştirilmiş)
AND IFNULL(CASE WHEN :bayrak = 0 THEN t."FisTuru" END, 0) NOT IN (-2, -3)
```

Bu ifade şöyle çalışır: `bayrak = 0` ise `CASE` fiş türünü döndürür ve koşul "−2 ve −3 olmasın" demeye gelir. `bayrak ≠ 0` ise `CASE` `NULL` döner, `IFNULL` onu `0` yapar ve `0 NOT IN (-2,-3)` her zaman doğru olur; yani **hiçbir satır dışlanmaz**. Parametreyi `WHERE`'den çıkarmanın yaygın bir hilesidir.

Power BI'da bu bir `WHERE` olmaz. Satırı **etiketleyen** bir sütun üretilir:

```sql
CASE WHEN t."FisTuru" IN (-2,-3) THEN 'Açılış/kapanış fişi' ELSE 'Normal hareket' END AS "FisTuru"
```

Dilimleyicinin varsayılanı prosedürün varsayılanıyla aynı olmalı; yoksa toplamlar ERP ekranıyla tutmaz.

**ERP'deki onay kutusunu onay kutusu olarak kurmak.** Yukarıdaki sütuna doğrudan dilimleyici koyarsan iki seçenekli bir liste çıkar ("Normal hareket" / "Açılış/kapanış fişi"). Oysa ERP ekranında bu **tek bir tik**tir: işaretliyse göster, değilse gösterme.

Power BI'ın yerleşik onay kutusu yoktur, ama **tek satırlık bağlantısız tablo** aynı işi görür:

```dax
Gösterim = DATATABLE ( "Seçenek", STRING, { { "Açılış / kapanış belgelerini göster" } } )

Açılış Dahil = ISFILTERED ( 'Gösterim'[Seçenek] )

Borç = IF ( [Açılış Dahil], [Borç Ham], CALCULATE ( [Borç Ham], Hareket[FisTuru] = "Normal hareket" ) )
```

Dilimleyicide tek öğe görünür: tıklayınca seçilir, tekrar tıklayınca kalkar. `ISFILTERED` seçili olup olmadığını söyler. Seçili değilken prosedürün varsayılanı uygulanır.

> ⚠️ `CALCULATE` içine **ölçü referansı** (`[Borç Ham]`) yazılır, `VAR` yazılmaz. `VAR` dış bağlamda bir kez hesaplanır ve `CALCULATE` onu yeniden değerlendirmez; filtre hiç işlemez. Klasik bir DAX tuzağıdır.

Bu yüzden ölçüler ikili yazılır: filtre uygulanmamış `… Ham` ölçüsü ve onu saran asıl ölçü. Koşul tek yerde durur, türevler (`Bakiye`, `Devir`, `Kapanış`) kendiliğinden uyar.

### 4.2. "Hangi kolon" — bağlantısız mod tablosu

ERP, aynı tutarı genellikle üç kolonda saklar:

| Kolon ailesi | Ne tutar | Mod kodu |
|---|---|---|
| Borç / Alacak | Yerel para birimi (şirketin ana PB'si) | yerel |
| Sistem Borç / Alacak | Sistem para birimi (grup raporlama PB'si) | sistem |
| Döviz Borç / Alacak + PB kodu | Satırın kendi para birimi | işlem |

ERP ekranında bunlar **tek bir açılır listedir**: üç mod ve ayrıca tek tek para birimleri. Modeli de öyle kur; iki ayrı dilimleyici (önce mod, sonra para birimi) kullanıcıyı yorar ve geçersiz birleşimler üretir.

Liste sabit yazılmaz: mod satırları sabit, para birimi satırları veriden üretilir. Yeni bir döviz kullanılırsa liste kendiliğinden büyür.

```dax
Para Birimi =
UNION (
    DATATABLE ( "Para Birimi", STRING, "Kod", STRING, "Sıra", INTEGER,
        { {"Tüm PB (TPB)", "TPB", 1}, {"Yerel PB (UPB)", "UPB", 2}, {"Sistem PB (SPB)", "SPB", 3} } ),
    SELECTCOLUMNS (
        FILTER ( DISTINCT ( Hareket[ParaBirimi] ), NOT ISBLANK ( Hareket[ParaBirimi] ) ),
        "Para Birimi", Hareket[ParaBirimi], "Kod", Hareket[ParaBirimi], "Sıra", 4 ) )

Borç Ham =
VAR Kod = SELECTEDVALUE ( 'Para Birimi'[Kod], "UPB" )   -- seçim yoksa yerel
RETURN
    SWITCH ( Kod,
        "UPB", SUM ( Hareket[BorcTutar] ),
        "SPB", SUM ( Hareket[SistemBorcTutar] ),
        "TPB", SUM ( Hareket[IslemBorcTutar] ),
        -- tek para birimi: hem satırı süz hem döviz kolonunu topla
        CALCULATE ( SUM ( Hareket[DovizBorcTutar] ), Hareket[ParaBirimi] = Kod ) )
```

`SWITCH`'in **son argümanı** (eşleşme yoksa) tek para birimi seçimini karşılar: `Kod` artık "EUR" gibi bir değerdir, hem filtre hem kolon seçimi orada yapılır.

### 4.2.1. Hangi para birimde gösteriyoruz? — dinamik etiket

Tutarın hangi para biriminde olduğunu kullanıcı görmeli. Bunu sabit yazma; seçime göre türet:

```dax
Para Birimi =
VAR Kod = SELECTEDVALUE ( 'Para Birimi'[Kod], "UPB" )
RETURN
    SWITCH ( Kod,
        "UPB", CONCATENATEX ( VALUES ( Hareket[YerelPB] ),  Hareket[YerelPB],  ", " ),
        "SPB", CONCATENATEX ( VALUES ( Hareket[SistemPB] ), Hareket[SistemPB], ", " ),
        "TPB", CONCATENATEX ( VALUES ( Hareket[IslemParaBirimi] ), Hareket[IslemParaBirimi], ", " ),
        Kod )
```

Yerel ve sistem PB kodları ERP'nin şirket ayarından gelen **sütunlardır**, ölçüye sabit yazılmaz: çok şirketli bir modelde şirketler farklı yerel para birimi kullanabilir. `CONCATENATEX` tek değer varsa onu, birden fazlaysa hepsini yazar ("EUR, TRY") — karma satırı gizlemek yerine görünür kılar.

Türetilmiş ölçüler kendiliğinden moda uyar: `Bakiye = [Borç] - [Alacak]` yazıldıysa üç modda da doğru çalışır. Koşulu **tek bir yerde**, en alttaki iki ölçüde tutmak bu yüzden önemlidir.

**İşlem PB modunun tuzağı:** Aynı hesapta TRY, USD, EUR birikebilir. Bunları toplamak anlamsızdır: "1.000 TRY + 50 USD = 1.050" diye bir şey yoktur.

Prosedür bu riski satırları para birimine göre ayırarak çözer. Power BI'da matris her seviyede ara toplam ürettiği için bu yetmez; kullanıcı kırılımı kapattığında ölçü yine toplar. Çözüm, **ölçünün kendisinin karma satırı reddetmesidir**:

```dax
Karma PB = COUNTROWS ( VALUES ( Hareket[IslemParaBirimi] ) ) > 1

Borç Ham =
VAR Kod = SELECTEDVALUE ( 'Para Birimi'[Kod], "UPB" )
RETURN
    SWITCH ( Kod,
        "UPB", SUM ( Hareket[BorcTutar] ),
        "SPB", SUM ( Hareket[SistemBorcTutar] ),
        "TPB", IF ( [Karma PB], BLANK (), SUM ( Hareket[IslemBorcTutar] ) ),
        CALCULATE ( SUM ( Hareket[DovizBorcTutar] ), Hareket[ParaBirimi] = Kod ) )
```

`VALUES` bulunulan satırın filtre bağlamındaki para birimlerini verir; birden fazlaysa `BLANK()` döner. Boş hücre "toplanamaz" demektir ve yanlış bir sayı göstermekten iyidir.

Kontrolü yalnız `TPB` dalına koy: UPB ve SPB'de her satır zaten tek para birimine çevrilmiştir, tek para birimi seçiminde de satırlar süzülür.

Boş hücrenin **nedenini** de yaz, yoksa kullanıcı "veri yok" sanır. Para birimi etiketi bunu üstlenir (§4.2.1): karma satırda `Karma: EUR, TRY`.

Bu kararın bedeli: üst seviyelerde (genel toplam, firma) çoğu hücre boşalır. Doğru olan budur — ama kullanıcıya **tutarları nasıl göreceğini** söylemek gerekir. İki yol var:

| Yol | Sonuç | Ne zaman |
|---|---|---|
| Para birimini matrise **kırılım seviyesi** olarak eklemek | Her satır tek para birimine düşer, bütün tutarlar görünür; üst ara toplamlar yine boş | Kullanıcı aynı ekranda bütün para birimlerini yan yana görmek istiyorsa |
| Listeden **tek bir para birimi** seçmek | Satırlar o para birimine süzülür, matris normal çalışır | Kullanıcı "USD bakiyeleri" gibi tek bir para birimiyle ilgileniyorsa |

Dersin çıktığı projede ikincisi seçildi: para birimi zaten bir ölçü kolonu olarak gösteriliyordu, bir de kırılım seviyesi olarak eklenmesi matrisi gereksiz derinleştiriyordu. **Aynı bilgiyi iki yerden sunma**; hangisinin kullanıcının işine yaradığını sor.

Daha kötüsü: **işlem PB modunda "Borç = Alacak" değişmezi geçerli değildir.** Bir fişin bir satırı dövizli, karşı satırı yerel olabilir (kur farkı satırı gibi); o fiş iki ayrı para birimi kovasına düşer. [examples/para-birimi-modlari.sql](../examples/para-birimi-modlari.sql) bunu uydurma veriyle gösterir. Bu bir hesap hatası değildir, ama doğrulama yaparken bilmek gerekir (§8).

### 4.3. "Nasıl gruplanır" — hiyerarşi seviyesi

"Detay göster" tipi parametreler satır kırılımını değiştirir. Prosedür bunu ek bir `UNION ALL` bloğuyla yapar: aynı tutarları bir de alt kırılımla üretip işaretli satırlar olarak ekler.

Power BI'da `UNION ALL` gerekmez. Kırılım alanı hiyerarşiye bir seviye olarak eklenir ya da alan parametresine bir giriş olarak konur; kullanıcı seçtiğinde matris o alanı satıra alır. Ayrıntı: [parent-child-hiyerarsi.md → seviye filtresi C](parent-child-hiyerarsi.md#ek-seviye-filtresi-erp-mizanlarındaki-seviye-seçeneği).

**Kırılımı olmayan satırlarda boş alt satır.** Prosedür alt kırılım satırlarını yalnız *gerekli olduğunda* üretir. Power BI'da ise alan satıra konduğu anda **her** üst satır bir çocuk alır; kırılım değeri boşsa adı boş, üst satırı tekrarlayan bir satır belirir.

Çözüm, o satırda ölçüleri boşaltmaktır — matris bütün değer kolonları boş olan satırı göstermez:

```dax
Cari Dışı Satır = ISINSCOPE ( Hareket[CariAdi] ) && ISBLANK ( SELECTEDVALUE ( Hareket[CariAdi] ) )

Borç = IF ( [Cari Dışı Satır], BLANK (), <normal hesap> )
```

`ISINSCOPE` "bu alan şu anda bir satır seviyesi mi?" sorusunu cevaplar. Kırılım kapalıyken `FALSE` döner ve koruma devreye girmez — bu önemlidir, yoksa kırılımsız görünümde hesap satırları da boşalırdı.

İki tuzak:

1. **Bütün değer kolonlarını boşalt.** Tek bir kolon (ör. bir metin etiketi) dolu kalırsa matris satırı yine gösterir.
2. **Önce veriyi kontrol et.** Bir üst satırın hem kırılımlı hem kırılımsız alt kayıtları varsa, kırılımsız kısmı gizlemek tutarı ekrandan siler ama üst toplamda bırakır: çocuklar toplamı ana satırı tutmaz. Bu dersin çıktığı projede böyle bir karma kayıt olmadığı SQL ile doğrulandı, o yüzden gizlemek güvenliydi. Karma varsa gizlemek yerine etiketlemek (ör. "(cari dışı)") gerekir.

### 4.4. Aralık parametreleri (başlangıç – bitiş)

ERP ekranlarında "şu koddan şu koda" tipi iki kutu yaygındır (`kod1` / `kod2`). Power BI'da tek bir dilimleyici bunu yapamaz: metin sütunlarında "arasında" kipi yoktur.

Desen, mod seçicinin ikizidir — **iki bağımsız tablo**, her biri olası değerlerin listesi:

```dax
Kod Aralığı Başlangıç = SELECTCOLUMNS ( DISTINCT ( Hesap[HesapKodu] ), "Başlangıç", Hesap[HesapKodu] )
-- Bitiş tablosu da aynı

Borç =
VAR Bas = SELECTEDVALUE ( 'Kod Aralığı Başlangıç'[Başlangıç] )
VAR Bit = SELECTEDVALUE ( 'Kod Aralığı Bitiş'[Bitiş] )
RETURN
    CALCULATE (
        [Borç Ham],
        KEEPFILTERS ( FILTER ( VALUES ( Hesap[HesapKodu] ),
            ( ISBLANK ( Bas ) || Hesap[HesapKodu] >= Bas )
                && ( ISBLANK ( Bit ) || Hesap[HesapKodu] <= Bit ) ) )
    )
```

Üç ayrıntı:

- **`ISBLANK` kontrolü** sınır seçilmediğinde o tarafı etkisiz bırakır. Olmazsa boş seçim her şeyi süzer.
- **`VALUES`, `ALL` değil.** `VALUES` o anki bağlamda görünen kodları verir (bir hesap satırında tek kod); `ALL` bütün kodları getirip gereksiz iş yapar. Sonuç aynı, maliyet farklı.
- **Filtre, üst toplamları da keser.** Aralık dışındaki hesaplar hiçbir seviyede toplama girmez — istenen de budur.
- **Dilimleyiciyi aranabilir yap.** Liste binlerce kod içerebilir; arama kutusu olmadan kullanılamaz. PBIR'da bu, slicer'ın `objects.general` bloğundaki `selfFilterEnabled` özelliğidir (Desktop'ta: Biçim → Dilimleyici ayarları → Arama). Tek seçim için ayrıca `objects.selection.singleSelect`.
- **İki sınırı ters sırala.** Başlangıç artan, bitiş azalan (`query.sortDefinition` → `Descending`); böylece iki sınır da listenin başından seçilir.

### 4.4.1. Alan parametresinde sıra: tıklama sırası kazanır

Alan parametresi tablosundaki sıra sütunu (`sortByColumn`) alanların **dilimleyicide** görünme sırasını belirler. Ama matrise **tıklama sırasıyla** yerleşirler: kullanıcı önce "Seviye 4" sonra "Seviye 3" seçerse kırılım `4 > 3` olur — hiyerarşi ters döner.

Bunu dosyadan doğrulayabilirsin: Desktop hem dilimleyicinin kayıtlı seçimini hem görselin satır alanlarını tıklama sırasıyla yazar.

```
"projections": [ … "Hesap.LV 4", "Hesap.LV 3" ]     ← tıklama sırası, Sıra değil
```

Yapılabilecekler:

| Yol | Sonuç |
|---|---|
| Kayıtlı durumu dosyada sıraya sokmak | Rapor **doğru sırayla açılır**; sonraki tıklamalarda yine bozulabilir. Riskli: bkz. aşağıdaki uyarı |
| Kullanıcıya "artan sırada seç" demek | İşe yarar ama hatırlanması gerekir |
| Alan parametresinden vazgeçip sabit hiyerarşi | Sıra garanti olur, seviye seçme özelliği kaybolur |

Model tarafından değiştirilemez; sıra sütunu burada devreye girmez. Kayıtlı durumu düzeltmek, dosyaya yazılan üç yeri birlikte sıraya sokmayı gerektirir: görselin `projections` dizisi, `expansionStates.levels` ve dilimleyicinin kayıtlı seçimi (`Values`, `decomposedIdentities.values`, `valueMap` — üçü paralel dizidir, birini sıralayıp ötekini unutursan etiketler değerlerle karışır).

> ⚠️ Bu dosyalardaki `Values` ve `decomposedIdentities.values` **dizi içinde dizi**dir. Bir JSON aracından geçirip yeniden yazarken bu yapı düzleşebilir ve rapor açılmaz olur. Gerçek bir denemede tam olarak bu oldu. Yöntem ve korunma: [node-json-oku-degistir-yaz.md §7](../programming/node-json-oku-degistir-yaz.md#7-sık-yapılan-hatalar).

**Metin mi sayı mı?** Kod sütunu metinse karşılaştırma **alfabetik** olur ve kodlar farklı uzunluktaysa sezgiye ters sonuç verir: `"2" < "200"` doğrudur, yani `100`–`200` aralığı `2` kodunu da içine alır. Bu bir hata değil; prosedürün `WHERE kod >= :kod1 AND kod <= :kod2` ifadesi de aynı şeyi yapar. Önemli olan **aynı davranışı** üretmektir, çünkü kullanıcı iki raporu karşılaştıracaktır. Sayıya çevirmek daha "doğru" görünebilir ama kodlarda harf varsa (ör. `A00…`) çevrim patlar ve ERP'yle tutmaz.

### 4.5. Küçük ama önemli: ayraç seçimi

Kod ve adı tek sütunda birleştirmek yaygındır (`1000100001 > KASA HESABI TL`). Ayracı seçerken **veriye bak**: bu dersin çıktığı projede ayraç `-` idi ve hesap adlarının dörtte birinde zaten `-` geçiyordu; kullanıcı Excel'de "metni sütunlara böl" yaptığında satırlar yanlış yerden kırılıyordu.

Kod sütununu ararken de acele etme: ERP'lerde aynı anlamdaki alan beklediğin tabloda ve beklediğin yazımla olmayabilir (bir harf farkı, ya da ana tablo yerine onun uzantı tablosu). "Yok" demeden önce şema genelinde kolon adını ara:

```sql
SELECT table_name, column_name
FROM bilgi_semasi_kolonlari
WHERE UPPER(column_name) LIKE '%ARADIGIN_PARCA%';
```

Ayraç adayını seçmeden önce de tek bir sorgu yeter:

```sql
SELECT COUNT(*) AS toplam,
       SUM(CASE WHEN ad LIKE '%-%' THEN 1 ELSE 0 END) AS tire,
       SUM(CASE WHEN ad LIKE '%>%' THEN 1 ELSE 0 END) AS buyuktur
FROM hesaplar;
```

Hiç geçmeyen karakteri seç. Birleştirilen bütün alanlarda (hesap, cari, şirket) **aynı** ayracı kullan; kullanıcı tek bir kuralla ayrıştırabilsin.

## 5. Açıklamalı örnek

[examples/para-birimi-modlari.sql](../examples/para-birimi-modlari.sql) — HANA'da çalıştırıldı.

Dört uydurma fiş kurar: tamamı yerel bir fiş, iki satırı da dövizli bir fiş, **karma** bir fiş (dövizli satır + yerel kur farkı satırı) ve PB kodu girilmiş ama döviz tutarı boş bırakılmış bir fiş. Sonra üç modun toplamlarını yan yana koyar.

Özü şu iki satırdır:

```sql
-- Satır yerel para birimindeyse yerel tutarı al, değilse döviz tutarını al
CASE WHEN COALESCE(h.fcpb, y.pb) = y.pb THEN h.borc ELSE COALESCE(h.fcborc, 0) END AS islem_borc
```

`COALESCE(h.fcpb, y.pb)`: PB kodu boşsa satır yereldir. İkinci `COALESCE(h.fcborc, 0)`: döviz tutarı girilmemişse 0 sayılır — veri kalitesi hatasını sessizce yutmak yerine bunu bilerek seçeriz, çünkü `NULL` toplama girerse satır tamamen kaybolur.

## 6. Örnek girdi ve çıktı

Örneğin gerçek çıktısı:

| Mod | PB | Borç | Alacak | Net |
|---|---|---|---|---|
| UPB – yerel (TRY) | TRY | 11.500 | 11.500 | **0** |
| SPB – sistem (USD) | USD | 460 | 460 | **0** |
| TPB – işlem PB | TRY | 1.000 | 6.500 | **−5.500** |
| TPB – işlem PB | USD | 300 | 200 | **+100** |
| TPB – işlem PB | EUR | 0 | 0 | 0 |

Yerel ve sistem modunda net sıfır. İşlem modunda sıfır değil: karma fiş iki kovaya bölündü, eksik veri girilen satır da EUR kovasına 0 yazdı.

## 7. Sık yapılan hatalar

**1. Parametreyi doğrudan filtre yapmak.**
"Seviye ≤ 3" ya da "yalnız TRY" gibi bir filtre, kayıtların en alt seviyede/başka PB'de durduğu durumda tutarları yok eder. Parametrenin *neyi* değiştirdiğini sınıflandırmadan filtre kurma (§4).

**2. Mod koşulunu her ölçüye kopyalamak.**
`SWITCH`'i yalnız `Borç` ve `Alacak`'a koy; `Bakiye`, `Devir`, `Kapanış` bunlardan türesin. Her ölçüye ayrı ayrı yazılırsa biri güncellenmeyi unutur.

**3. Dilimleyicinin varsayılanını prosedürden farklı bırakmak.**
Prosedür belirli fişleri varsayılan olarak dışlıyorsa ve sen dahil ediyorsan, raporun ERP ekranıyla asla tutmaz. Fark büyük de olabilir: bu dersin çıktığı projede açılış fişleri toplam borcun yarısından fazlasıydı.

**4. Devir ölçüsünün diğer filtreleri de kaldırması.**
`CALCULATE([Bakiye], REMOVEFILTERS(Tarih), Tarih[Tarih] < IlkGun)` yalnız **tarih** filtresini kaldırır. `REMOVEFILTERS()` boş yazılırsa fiş türü ve para birimi seçimleri de uçar; devir bakiyesi dönem bakiyesiyle tutarsız olur.

**5. "Borç = Alacak" değişmezine her modda güvenmek.**
İşlem PB modunda bu değişmez geçerli değildir (§4.2).

**6. Farklı para birimlerini sessizce toplamak.**
En tehlikelisi budur, çünkü hata **görünmez**: matris "1.050" yazar, kimse 1.000 TRY ile 50 USD'nin toplandığını fark etmez. Ölçü karma satırı reddetmeli (§4.2). Boş hücre, yanlış sayıdan iyidir.

## 8. Doğrulama

Taşımayı tek seferde değil **parametre parametre** doğrula. Her adımda ERP ekranını aynı parametrelerle çalıştırıp toplamları karşılaştır:

1. **Varsayılan hâl:** Bütün dilimleyiciler prosedürün varsayılanındayken genel toplam Borç = Alacak mı?
2. **Her mod ayrı:** Yerel ve sistem modunda net sıfır olmalı. İşlem modunda **olmayabilir** — önce §4.2'deki nedenleri ayıkla (karma fiş sayısı, PB kodu dolu ama tutarı boş satır sayısı), sonra kalan farkı açıkla.
3. **Bayrağı çevir:** Fiş türü dilimleyicisini değiştirince toplam, dışlanan fişlerin toplamı kadar değişmeli. Bu, SQL'de tek sorguyla ölçülebilir.
4. **Kırılım değişmezi:** Cari/seviye kırılımı açılıp kapandığında **üst toplam değişmemeli**. Değişiyorsa ilişki ya da satır çoğaltma sorunu var.

Genel yöntem: [toplam-mutabakati.md](../debugging/toplam-mutabakati.md).

## 9. Alıştırma

[exercises/erp-proseduru-modele-tasimak.md](../exercises/erp-proseduru-modele-tasimak.md)

## 10. İlgili konular

- [kur-cevrimi.md](kur-cevrimi.md): kuru **kendimiz** çevirdiğimiz durum. Bölüm 11 iki yaklaşımın farkını ve hangisinin ne zaman seçileceğini anlatır.
- [parent-child-hiyerarsi.md](parent-child-hiyerarsi.md): hesap planı hiyerarşisi ve seviye seçici.
- [filtre-mi-yeniden-kurma.md](filtre-mi-yeniden-kurma.md): isteğin filtre mi yoksa yeniden hesaplama mı olduğunu ayırmak.
- [power-query-parametre.md](power-query-parametre.md): parametrenin SQL metnine güvenli konması.
- Gerçek projede: [projects/dinamik-finans.md](../projects/dinamik-finans.md).
