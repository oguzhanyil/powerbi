# Parent-child (father/child) hiyerarşiden mizan

| | |
|---|---|
| Kategori | power-bi |
| Seviye | orta |
| Ön koşul | ROADMAP 7 (ilişkiler, hesaplanmış sütun), [dax-filtre-baglami.md](dax-filtre-baglami.md) (§7'deki devir ölçüsü için) |
| Kaynak | bir ERP hesap planından çok firmalı mizan raporu |
| Doğrulama | PowerShell örneği çalıştırıldı; DAX kısmı **Desktop'ta henüz doğrulanmadı** ([reviews/2026-10-26-parent-child-hiyerarsi.md](../reviews/2026-10-26-parent-child-hiyerarsi.md)) |

## 1. Öğrenme hedefi

Bu dersin sonunda:
- "Her satır yalnız üstünü bilir" biçimindeki bir tabloyu (parent-child) matrisin anlayacağı **seviye sütunlarına** (LV 1, LV 2, …) nasıl çevirdiğimizi açıklayabileceksin,
- `PATH`, `PATHITEM`, `PATHLENGTH`, `LOOKUPVALUE` ile bunu DAX'ta yazabileceksin,
- çok firmalı bir modelde **neden birleşik anahtar** gerektiğini ve `|` ayıracının tuzağını görebileceksin.

## 2. Hangi problemi çözer?

Hesap planlarında her hesap yalnız **bir üst hesabını** tutar:

| Kod | Ad | Üst |
|---|---|---|
| 1 | Varlıklar | — |
| 10 | Hazır Değerler | 1 |
| 100 | Kasa | 10 |
| 100001 | Kasa TL | 100 |

Yevmiye kayıtları en alttaki hesaba (100001) atılır. Mizan ise **her seviyede** ara toplam ister: Kasa ne kadar, Hazır Değerler ne kadar, Varlıklar ne kadar?

Power BI matrisi bu "üstünü bilen" yapıyı doğrudan anlamaz. Matris **sütunlarla** çalışır: satırlara LV 1, LV 2, LV 3 sütunlarını koyarsın, o da her sütunun değerine göre gruplar. Bu yüzden önce zinciri sütunlara açmak, yani **düzleştirmek** gerekir.

## 3. Temel kavramlar

- **Parent-child (ebeveyn-çocuk):** Her satır kendi anahtarını ve üst satırın anahtarını tutar. ERP hesap planlarında bunlar genellikle "hesap kodu" ve "üst hesap kodu" sütunlarıdır.
- **Kök:** Üstü olmayan satır (Varlıklar, Kaynaklar, Gelirler…).
- **Yol (path):** Kökten bir satıra kadar anahtarların sırayla yazılmış hâli: `1|10|100|100001`.
- **Düzleştirme:** Yolun 1. elemanını LV 1 sütununa, 2. elemanını LV 2 sütununa… yazmak.
- **Ragged (düzensiz) hiyerarşi:** Bazı dallar diğerlerinden kısa. Örneğin bir hesap 3 seviyede biter, öteki 7 seviyede.

| DAX | Ne yapar |
|---|---|
| `PATH(Anahtar, ÜstAnahtar)` | Satırın yolunu metin olarak verir: `"1\|10\|100"` |
| `PATHLENGTH(yol)` | Yoldaki eleman sayısı, yani derinlik |
| `PATHITEM(yol, n)` | Yolun n. elemanı. Yol daha kısaysa boş döner |
| `LOOKUPVALUE(Sonuç, AramaSütunu, Değer)` | Aynı tabloda o anahtarın adını bulur (SQL'deki self-join) |

## 4. Adım adım çalışma mantığı

1. **Girdi:** hesap tablosu (anahtar, üst anahtar, ad) ve hareket tablosu (hesap anahtarı, borç, alacak).
2. **Yol:** Her hesap için `PATH` kökten kendisine kadar zinciri kurar. İçeride yaptığı iş şu: hesaptan başla, üst hesaba çık, üstü olmayan satıra gelince dur, sonra zinciri ters çevir.
3. **Düzleştir:** `LV n = LOOKUPVALUE(Ad, Anahtar, PATHITEM(Yol, n))`.
4. **İlişki:** Hareket[HesapAnahtarı] → Hesap[Anahtar] (çok-bir).
5. **Matris:** Satırlarda LV 1 → LV 7 hiyerarşisi, değerlerde `Borç`, `Alacak`, `Bakiye` ölçüleri. Her satırın filtresi o seviyedeki hesapların tamamını seçer. Ara toplamlar bu yüzden kendiliğinden doğru çıkar.

```mermaid
flowchart LR
  H["Hesap<br/>Anahtar, ÜstAnahtar, Ad"] -->|PATH| Y["Yol<br/>1|10|100|100001"]
  Y -->|"PATHITEM + LOOKUPVALUE"| L["LV 1 … LV 7"]
  L --> M["Matris: her seviyede ara toplam"]
  R["Hareket<br/>Hesap, Borç, Alacak"] -->|"çok-bir ilişki"| H
```

### Çok firma: birleşik anahtar

Aynı hesap kodu (`100001`) her firmada var. Anahtar yalnız kod olursa iki sorun çıkar:
- `PATH` hata verir, çünkü anahtar tekil değildir;
- B firmasının hareketi A firmasının hesabına bağlanır.

Çözüm, anahtarı `Firma:Kod` biçiminde kurmak. Üst anahtar da aynı biçimde kurulur: `Firma:ÜstKod`.

**Ayıraç neden `:`?** `PATH` elemanları `|` ile birleştirir. Anahtarın içinde de `|` olsaydı (`A|1`), yol `A|1|A|10` olurdu. `PATHITEM` bunu 4 parça sanır ve bütün seviyeler kayar.

## 5. Açıklamalı örnek

Çalıştırılabilir örnek: [examples/parent-child-yol.ps1](../examples/parent-child-yol.ps1)

```powershell
powershell -File learn/examples/parent-child-yol.ps1
```

`PATH`'in yaptığı işi döngüyle gösterir:

```powershell
function Yol($anahtar) {
  $zincir = @()
  while ($anahtar) {                      # anahtar boş olana kadar (köke gelene kadar)
    $zincir += $anahtar                   # bulunduğun hesabı zincire ekle
    $h = $sozluk[$anahtar]                # LOOKUPVALUE: anahtardan hesaba
    $anahtar = Anahtar $h.Firma $h.UstKod # bir üst hesaba çık
  }
  [array]::Reverse($zincir)               # kökten başlasın
  return ($zincir -join '|')
}
```

Aynı iş DAX'ta tek satırda yapılır:

```dax
Yol  = PATH ( Hesap[HesapKey], Hesap[UstHesapKey] )
LV 1 = LOOKUPVALUE ( Hesap[HesapAdi], Hesap[HesapKey], PATHITEM ( Hesap[Yol], 1 ) )
LV 2 = LOOKUPVALUE ( Hesap[HesapAdi], Hesap[HesapKey], PATHITEM ( Hesap[Yol], 2 ) )
-- ... LV 7'ye kadar
```

## 6. Örnek girdi ve çıktı

Örneğin çıktısı (uydurma veri):

| Anahtar | Yol | Derinlik | LV 1 | LV 2 | LV 3 | LV 4 |
|---|---|---|---|---|---|---|
| A:100001 | A:1\|A:10\|A:100\|A:100001 | 4 | Varliklar | Hazir Degerler | Kasa | Kasa TL |
| A:600001 | A:6\|A:60\|A:600001 | 3 | Gelirler | Satislar | Yurtici Satis | *(boş)* |
| B:100001 | B:1\|B:100001 | 2 | Varliklar | Kasa TL (B) | *(boş)* | *(boş)* |

| LV 1 | Borç | Alacak | Bakiye |
|---|---|---|---|
| Varliklar | 870 | 0 | 870 |
| Gelirler | 0 | 870 | -870 |

Dikkat: A ve B firmalarının "Varliklar" satırları **tek satırda** toplandı, çünkü matris seviyeleri **ada** göre gruplar. Konsolide mizan isteniyorsa bu doğrudur. Firmalar ayrı görülmek isteniyorsa ya firma dilimleyicisi kullanılır ya da matrisin en üst seviyesine Firma eklenir.

## 7. Sık yapılan hatalar

**1. Anahtar yalnız hesap kodu (çok firmada).**
`PATH` hata verir ("bir değer birden fazla kez görünüyor"). Hata vermediği durumda da hareketler yanlış firmanın hesabına bağlanır. Düzeltme: `Firma:Kod`.

**2. Anahtarın içinde `|` olması.**
Seviyeler kayar ve derinlik yanlış çıkar. Örnekteki "Tuzak" satırı bunu gösteriyor. Düzeltme: başka bir ayıraç seçmek.

**3. Kısa dallarda boş seviyeler (ragged).**
3 seviyeli bir hesapta LV 4–7 boştur. Matris o hesabın altında adı boş bir satır gösterir. Çözüm yolları:
- (a) Kayıtların yalnız en alt seviyeye atıldığı hesap planlarında bu sorun hiç oluşmaz; önce kontrol et (§8).
- (b) Boş seviyeyi üst seviyenin adıyla doldurmak.
- (c) Ölçüde `ISINSCOPE` ile hesabın derinliğinden aşağısını boş döndürmek.

**4. Döngü veya yetim kayıt.**
Üst hesabı tabloda olmayan bir satır (yetim) ya da kendi atası olan bir satır (döngü) `PATH`'i hataya düşürür. Bunu yüklemeden önce SQL ile kontrol et.

**5. "Borç" ölçüsüyle "Borç" sütununu aynı tabloda aynı adla açmak.**
TMDL'de/Desktop'ta ad çakışması olur. Ham sütunlara farklı ad ver (`BorcTutar`) ve onları gizle.

### Ek: seviye filtresi (ERP mizanlarındaki "seviye" seçeneği)

İki farklı istek var ve çözümleri farklı:

| İstek | Matriste görünen | Çözüm |
|---|---|---|
| **A. Seviyeye kadar aç** | Firma → LV 1 → … → seçilen seviye (üst hesaplar ara toplam satırı olarak durur) | Bağlantısız tablo + `ISINSCOPE` (aşağıda A) |
| **B. Yalnız o seviye** | Firma → yalnız seçilen seviyenin hesapları, düz liste | Köprü tablo + iki yönlü ilişki (aşağıda B) |
| **C. Seçilen seviyelerden ağaç** | Seçim yok: tam ağaç · tek seviye: düz liste · birden fazla: o seviyelerden ağaç | **Alan parametresi** (aşağıda C) |

A klasik mizan görünümüdür (ağaç), B karşılaştırma listesidir. C ikisini de verir: satır alanlarının kendisini kullanıcı seçer.

Gerçek projedeki sıra: önce A yapıldı, kullanıcı B'yi istedi. B'de ağaç kayboldu, kullanıcı ağacı da istedi. Sonunda C'ye geçildi. Ders: "seviye filtresi" isteği netleştirilmeden çözüm seçilirse birkaç tur kaybedilir. Önce "seçim yokken ne görünmeli, tek seviyede ne, birden fazlada ne?" diye sormak gerekirdi.

#### C. Alan parametresi (field parameter)

Alan parametresi, satırları **sütun listesi** olarak tutan özel bir tablodur. Dilimleyicide hangi satırlar seçilirse matris o sütunları satıra koyar:

```dax
Hesap Seviyesi = {
    ("Seviye 1", NAMEOF ( 'Hesap'[LV 1] ), 0),
    -- …
    ("Seviye 7", NAMEOF ( 'Hesap'[LV 7] ), 6)
}
```

- `NAMEOF` sütunun **kendisini** değil adını verir. Power BI bu adı satır alanına çevirir.
- TMDL'de ikinci sütun `extendedProperty ParameterMetadata = {"version":3,"kind":2}` ile işaretlenir; Desktop tabloyu bu sayede alan parametresi olarak tanır.
- Köprü tablo yok, ilişki yok, ek ölçü yok. B'deki hesaplama sorunu (döngü, iki yönlü ilişki) burada hiç ortaya çıkmaz.

#### A. Seviyeye kadar aç

İstek: Kullanıcı 1–7 arasında bir seviye seçsin, matris o seviyeye kadar açılsın, daha derini görünmesin.

Seviye sütununu normal bir filtre olarak kullanmak işe yaramaz. "Seviye ≤ 3" filtresi yalnız 1–3. seviyedeki hesapları bırakır; oysa kayıtlar 7. seviyededir. Sonuçta bütün tutarlar kaybolur. İstenen şey *hareketleri* filtrelemek değil, matrisin *hangi satırlarını göstereceğini* sınırlamaktır.

Çözüm iki parça:
1. **Bağlantısız (disconnected) tablo:** `Seviye` = {1..7}. Hiçbir tabloya ilişkisi yok, yani hiçbir şeyi filtrelemez. Dilimleyicide seçilen değeri ölçüler `SELECTEDVALUE` ile okur; tablo bir "ayar düğmesi" gibi çalışır.
2. **`ISINSCOPE`:** Matriste o anda hangi seviyedeki bir satırın hesaplandığını söyler. En derinden başlayarak sorulur, çünkü LV 3 satırında LV 1 ve LV 2 de kapsamdadır.

```dax
Satır Derinliği = SWITCH ( TRUE (), ISINSCOPE ( Hesap[LV 7] ), 7, /* … */ ISINSCOPE ( Hesap[LV 1] ), 1, 0 )
Seviye Sınırı   = SELECTEDVALUE ( Seviye[Seviye], 7 )
Borç            = IF ( [Satır Derinliği] > [Seviye Sınırı], BLANK (), SUM ( Hareket[BorcTutar] ) )
```

Matris, bütün ölçüleri boş olan satırı göstermez. Seçilen seviyenin altındaki satırlar bu yüzden kaybolur. Üstteki satırların ara toplamları ise tam kalır, çünkü onların derinliği sınırın içindedir.

Neden yalnız `Borç` ve `Alacak`'a koşul eklendi? Bakiye, Devir ve Kapanış bu iki ölçüden türüyor. Kaynağı boşaltmak hepsini boşaltır, koşulun tek yerde durması yeterli. Kartlarda ve grafiklerde `ISINSCOPE` yanlış döner (derinlik 0 ya da 1), bu yüzden onlar etkilenmez.

#### B. Yalnız o seviye

Matris satırı *sabit bir sütundur*: LV 3'ü koyarsan hep LV 3 görünür. Satırın seçime göre değişmesi için tek bir sütun gerekir. O sütun "seçilen seviyedeki üst hesabın adı" olmalı ve bu değer her seviye için farklıdır. Çözüm, her hesabı her seviye için bir kez yazan bir **köprü tablo**:

| HesapKey | Seviye | Seviye Hesabı |
|---|---|---|
| A:100001 | 1 | Varliklar |
| A:100001 | 2 | 10 - Hazir Degerler |
| A:100001 | 3 | 100 - Kasa |
| A:100001 | 4 | 100001 - Kasa TL |

- Seviye dilimleyicisi `Seviye = 3` seçer. Her kayıt hesabından tam bir satır kalır, o da 3. seviyedeki atasıdır.
- Matris satırı `Seviye Hesabı` olur. Yalnız 3. seviyenin hesapları listelenir, aralarında üst hesap satırı yoktur.
- Köprü → Hesap ilişkisi **iki yönlüdür**. Matristeki "100 - Kasa" satırı, köprüde o ada sahip satırları seçer, filtre oradan Hesap'a ve Hareket'e akar.

```dax
HesapSeviye =
GENERATE (
    SELECTCOLUMNS ( FILTER ( Hesap, Hesap[Kayit] = "Y" ),
        "HesapKey", Hesap[HesapKey], "Derinlik", Hesap[Derinlik],
        "L1", Hesap[LV 1], /* … */ "L7", Hesap[LV 7] ),
    SELECTCOLUMNS ( GENERATESERIES ( 1, [Derinlik], 1 ),
        "Seviye", [Value],
        "Seviye Hesabı", SWITCH ( [Value], 1, [L1], 2, [L2], /* … */ 7, [L7] ) )
)
```

`GENERATE` soldaki her satır için sağdaki tabloyu üretip yan yana koyar; SQL'deki `CROSS APPLY` gibi düşünebilirsin. Sağdaki ifade soldaki satırın sütunlarını (`[Derinlik]`, `[L1]`…) görebilir.

> ⚠️ **Bu DAX sürümü, köprü Hesap'a ilişkiyle bağlanınca çalışmaz.** Desktop şu hatayı verir: *"A circular dependency was detected: Hesap[Yol], <ilişki>, HesapSeviye[HesapKey], …, Hesap[LV 7], Hesap[Yol]"*.
>
> Nedeni:
> - `PATH` ve `LOOKUPVALUE` gibi **tablonun tamamına bakan** hesaplanmış sütunlar, o tabloya gelen ilişkilere de bağımlıdır. İlişki, tabloya "eşleşmeyen satırlar için boş satır" ekleyebilir.
> - Köprü tablo Hesap'ın LV sütunlarından üretilir. İlişkiyle Hesap'a bağlanınca zincir kapanır: Hesap → ilişki → köprü → Hesap.
>
> **Kural:** Hesaplanmış bir tabloyu, kendisini ürettiğin tabloya ilişkiyle bağlayacaksan onu DAX'ta değil **kaynakta** üret (SQL veya Power Query).
>
> Gerçek projede köprü, SQL'de hesap planının kendisiyle 6 kez birleştirilmesi (self-join: hesap → üst → üstün üstü …) ve Power Query'de geniş tablonun satırlara açılmasıyla üretildi: `HesapSeviye.tmdl`.

**Neden toplamlar şişmez?** Seviye seçilmezse bir hesap köprüde 7 kez geçer. Ama filtre Hesap'a bir **küme** olarak gider; "bu hesaplar seçili" bilgisi taşınır, satırlar çoğaltılmaz. Hareket her satırı bir kez toplar. Seviye seçilmezse matris bütün seviyelerin hesaplarını alt alta listeler (her biri kendi alt toplamıyla). Bu yüzden dilimleyici tek seçimli ve varsayılan seçimi var.

**Bedeli:** İki yönlü ilişki, modelde birden fazla filtre yolu oluşursa belirsizlik yaratabilir. Burada yol tek: Firma → Hesap ↔ HesapSeviye, Hesap → Hareket. Köprü tablo yaklaşık "kayıt hesabı × 7" satır tutar.

Doğrulama (A ve B): **Desktop'ta henüz doğrulanmadı** ([inceleme kaydı](../reviews/2026-10-26-parent-child-hiyerarsi.md)).

## 8. Doğrulama

1. **Yapı kontrolü (SQL, yüklemeden önce):** yetim üst hesap sayısı 0 mı? Kayıt atılabilen hesaplar hep aynı seviyede mi?
   ```sql
   SELECT COUNT(*) FROM Hesap A
   WHERE A.UstKod IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM Hesap B WHERE B.Kod = A.UstKod);
   ```
2. **Değişmez:** Bütün firmalarda ve bütün tarihlerde toplam Borç = toplam Alacak. Yevmiyenin kendisi dengelidir; matris toplamı dengeli değilse ya ilişki ya da filtre yanlıştır.
3. **Mutabakat:** LV 1 toplamlarını, hesap planını SQL'de self-join ile köke kadar yürüterek hesaplanan toplamlarla karşılaştır. İkisi farklı yollardan aynı sonuca ulaşmalı ([toplam mutabakatı](../debugging/toplam-mutabakati.md)).

## 9. Alıştırma

[exercises/parent-child-hiyerarsi.md](../exercises/parent-child-hiyerarsi.md)

## 10. İlgili konular

- [dax-filtre-baglami.md](dax-filtre-baglami.md): mizandaki "Devir Bakiye" ölçüsü tarih filtresini `REMOVEFILTERS` ile kaldırıp yerine "dönem başından önce" filtresini koyar.
- [pbip-tmdl-pbir.md](pbip-tmdl-pbir.md): hiyerarşinin TMDL'deki tanımı (`hierarchy` → `level`).
- Gerçek projede: [projects/dinamik-finans.md](../projects/dinamik-finans.md).
