# Rota: Satış kâr/zarar raporu (DAX ağırlıklı)

Proje klasörü: [Kadoglu/](../../Kadoglu/) · Model dosyaları: `KADOOGLU.SemanticModel/definition/tables/`

Not: Bu raporun yapısı ve veri yöntemi rapor sahibinin kararıyla korunuyor. Rota **anlamak** içindir, yapıyı değiştirme önerisi değildir.

## 1. Proje ne yapıyor?

Ürün gruplarının satış, iade, net satış, satılan malın maliyeti (SMM) ve kâr/zarar tutarlarını tek bir matriste gösterir. Satırlar rapor başlıklarıdır (ör. "yurt içi ayçiçek yağı"), sütunlar `SATIŞ / İADE / NET SATIŞ / SMM / KAR-ZARAR` ve her birinin altında `Miktar / Tutar / Oran`.

## 2. Mimari

```mermaid
flowchart LR
  E["ERP veritabanı"] -->|"Odbc.Query: fatura + iade satırları (UNION ALL)"| F["fatura tablosu"]
  E -->|"Odbc.Query: maliyet hesabı yevmiye satırları"| Y["yevmiye tablosu"]
  F --> D["DateTable"]
  Y --> D
  H["Header (DATATABLE)<br/>sütun başlıkları"] --> M["Matrix Değer ölçüsü<br/>SWITCH ile doğru ölçüyü seçer"]
  F --> M
```

| Katman | Bu projede |
|---|---|
| Veri | Power Query'de ham SQL; SQL katmanı yok. Şirket (veritabanı şeması) `Sirket` parametresinden gelir (2026-10-30) |
| İş kuralı (rapor başlığı) | DAX hesaplanmış kolon `Rapor Adı`, `SWITCH(TRUE(), …)` |
| Hesap | DAX ölçüleri |
| Rapor | 1 sayfa, 1 büyük matris, filtreler |

Karşılaştırma: [is-kurali-nerede.md](../architecture/is-kurali-nerede.md).

## 3. Okuma rotası ve dersler

| Sıra | Bak | Soru | Ders |
|---|---|---|---|
| 1 | `fatura.tmdl` → `partition fatura` | Satış ve iade nasıl tek tabloya geliyor? `Typ` kolonu ne işe yarıyor? | SQL (`UNION ALL`); belge başlık–satır deseni |
| 2 | `fatura.tmdl` → `column 'Rapor Adı'` | Kurallar hangi sırayla? Bir satır iki kurala uyarsa ne olur? | [kosul-sirasi-ilk-eslesen-kazanir.md](../programming/kosul-sirasi-ilk-eslesen-kazanir.md) |
| 3 | `Header.tmdl` | Matris sütun başlıkları neden ayrı bir tabloda? `Alt Başlık Sıra` ne işe yarıyor? | §4 aşağıda |
| 4 | `fatura.tmdl` → `measure 'Matrix Değer'` | Tek ölçü nasıl 11 farklı sütunu dolduruyor? | §4 aşağıda |
| 5 | `fatura.tmdl` → `Yeni Smm Tutar`, `Fark Oranı`, `dagitimtutar`, `Smm Tutar` | Maliyet farkı nasıl dağıtılıyor? Hangi parça filtreyi dinliyor, hangisi dinlemiyor? | [dax-filtre-baglami.md](../power-bi/dax-filtre-baglami.md) |
| 6 | `fatura.tmdl` → `Kar Zarar Oran (%)` | Neden `FORMAT`? Bunun bedeli ne? | [dax-filtre-baglami.md §7](../power-bi/dax-filtre-baglami.md#7-sık-yapılan-hatalar) |

## 4. Desen: başlık tablosu + SWITCH ölçüsü

Power BI matrisinde sütunlara **ölçüler** koyabilirsin ama iki seviyeli başlık (`SATIŞ → Miktar, Tutar`) ve özel sıralama zordur. Bu projedeki çözüm:

1. Sütun başlıklarını içeren küçük bir tablo (`Header`): `Üst Başlık`, `Alt Başlık`, sıralama kolonları.
2. Matriste **sütun** olarak bu tablonun kolonları, **değer** olarak tek bir ölçü.
3. Ölçü, hangi hücrede olduğunu `SELECTEDVALUE(Header[Üst Başlık])` ile öğrenir ve `SWITCH` ile doğru ölçüyü döndürür.

```dax
VAR Ust = SELECTEDVALUE ( Header[Üst Başlık] )
VAR Alt = SELECTEDVALUE ( Header[Alt Başlık] )
RETURN
SWITCH ( TRUE (),
    Ust = "SATIŞ" && Alt = "Tutar", [Satış Tutar],
    Ust = "İADE"  && Alt = "Tutar", [İade Tutar],
    … )
```

Bu desende **filtre bağlamı** iş başında: matrisin her hücresi `Header`'ı farklı bir satıra filtreler; ölçü bu filtreyi okuyup kendi davranışını seçer.

Sıralama: `Alt Başlık` kolonu alfabetik sıralanırsa `Oran`, `Tutar`'dan önce gelir. Çözüm, kolona bir **sıralama kolonu** (`Alt Başlık Sıra`) atamak. Bir kolonun sıralama kolonu, her değere **tek** bir sıra numarası vermelidir; bu yüzden zaten var olan `Alt Sıra` (aynı `Miktar`'a farklı numaralar veriyor) kullanılamadı ve yeni bir kolon eklendi.

## 5. Bu projede bulunan ve düzeltilen hatalar

| Hata | Kavram | Nasıl bulundu |
|---|---|---|
| Üç markanın kuralı hiç çalışmıyordu | Koşul sırası, ölü dal | Kural başına satır sayımı |
| Pazar filtresi seçilince maliyet dağıtım oranı bozuluyordu | Filtre bağlamı, `REMOVEFILTERS` | Filtreli/filtresiz karşılaştırma |
| Kurala uymayan satırlar adsız görünüyordu | Varsayılan dal (`ELSE`) eksik | Boş başlıklı satır sayımı |
| Alt başlıklar yanlış sıradaydı | Sıralama kolonu | Görsel kontrol |

Her biri **hata mesajı vermeyen**, mantıksal hatalardı. Hepsi doğrulama sorgularıyla bulundu ([toplam-mutabakati.md](../debugging/toplam-mutabakati.md)).

İkinci tur (2026-10-30):

| Konu | Kavram |
|---|---|
| Tarih slicer'ında sabit kalmış bir aylık seçim; rapor her açılışta aynı ayı gösteriyordu | Görselde **kayıtlı durum** (PBIR `filter` / `startDate`) |
| Ölçülerde biçim dizesi yoktu | `formatString`; metin döndüren ölçüde biçim yok sayılır |
| Otomatik tarih tabloları, işaretlenmemiş tarih tablosu | Tarih tablosu (`dataCategory: Time`, anahtar kolon) |
| Tarih tablosu aralığı yalnız faturalardan | Hesaplanmış tablonun **birden fazla** kaynağı kapsaması |
| Şirket şeması sabit yazılıydı | [Power Query parametresi](../power-bi/power-query-parametre.md): izinli liste + yer tutucu |

## 6. Yanlış teşhis ve düzeltilmesi (2026-10-30 → 2026-11-03)

Bir yenilemeden sonra kâr oranı birçok ayda anlamsız büyüdü. **Aylık kırılım** sorgusu belirtiyi doğru gösterdi: maliyet hesabının (620) bakiyesi her ayda tam **0**'dı; her ay sonunda o ayı sıfırlayan bir "kâr/zarar kapanış" kaydı vardı.

**İlk teşhis yanlıştı:** "Muhasebe aylık kapanış yapmaya başladı, bu kayıtlar sorgudan dışlanmalı" dendi. Kayıtların kendisine bakınca (işlem türü, açıklama, `AdjTran` işareti) gerçek ortaya çıktı: kapanış kayıtları aylardır vardı ve **düzeltme kaydı** olarak işaretliydi (`AdjTran = 'Y'`). Sorguda onları dışlayan `AND T0."AdjTran" = 'N'` koşulu zaten yazılıydı, ama raporun bir kaydında **yorum satırına alınmıştı** (`/* … */`). Koşul geri açılınca bütün aylar ilk hâliyle kuruşu kuruşuna aynı çıktı.

Dersler:
- **Belirti ile neden farklıdır.** "Bakiye 0" belirtisi iki farklı nedenle açıklanabiliyordu (muhasebe değişti / sorgu değişti). Ayırt etmenin yolu **iki şeyi de kontrol etmek**: veride ne var (kayıtların kendisi) ve sorgu ne yapıyor (dosyanın git geçmişi).
- **Yorum satırına alınmış kod tehlikelidir.** Görünür ama çalışmaz; okuyan "koşul var" sanar. Kod denemek için kapatılıyorsa bir commit'te kalıcı hâle gelmemeli.
- **Önce kendi önceki ölçümünle karşılaştır.** Ekim'deki ölçümle karşılaştırma "bir şey değişti" dedi; değişenin veri mi kod mu olduğunu git geçmişi söyledi.

## 7. Şirket seçimi: iki şirket birlikte, firma dilimleyicisi (2026-11-03)

Önce bir `Sirket` parametresi eklendi (yenilemede tek şirket). Kullanıcı şirketi **rapor sayfasından** seçmek istedi. Import modunda parametre dilimleyiciye bağlanamadığı için yapı değişti: iki şirketin verisi birlikte yüklenir, her satıra `Firma` kolonu eklenir, sayfada tek seçimli **Firma** dilimleyicisi vardır. Karşılaştırma: [power-query-parametre.md](../power-bi/power-query-parametre.md#7-iki-yaklaşım-parametre-mi-hepsini-yükle-mi).

| Parça | Ne yapıyor |
|---|---|
| `FirmaListesi` | Rapora giren şemalar; yeni şirket = bir satır |
| `SemaAdi(firma)` | Şirket adını doğrular, tırnaklı şema adını üretir |
| `FirmaAyarlari` | Şirkete özgü SQL parçası (hariç tutulan müşteri yalnız ilk şirkette) |
| `FirmaVerisi = (firma) => …` | Bir şirketin sorgusu (M fonksiyonu); `Table.Combine(List.Transform(FirmaListesi, FirmaVerisi))` hepsini birleştirir |
| `Firma` tablosu + 2 ilişki | Dilimleyici hem satışları hem 620 bakiyesini filtreler |
| `dagitimtutar = SUMX(VALUES(Firma[Firma]), …)` | Maliyet farkı **şirket başına** dağıtılır; iki şirket birlikte seçilse de biri öbürünün satışına dağıtılmaz |

Doğrulama: iki şirket birlikte seçiliyken toplam maliyet = şirket maliyetlerinin toplamı = iki şirketin 620 bakiyesi toplamı.

İkinci şirketi ilk denediğimizde (2026-11-03) iki tür hata çıktı ve ikisi farklı şey anlatıyordu:

| Hata | Anlamı | Çözüm |
|---|---|---|
| `invalid column name: U_NetWeight` / `T2.U_Kod3` | Alan o şirkette **yok** | Alanı ERP'de açmak (kullanıcı tarafı) |
| `column ambiguously defined: U_Kod1` | Alan **birden fazla** birleştirilen tabloda var; SQL hangisini kastettiğini bilmiyor | Kolonu tablo kısaltmasıyla yazmak: `T2."U_Kod1"` |

Eksik alanlar için çözüm, alanı sorgudan **silmek** değil (ilk şirketin kuralları ve filtreleri bu alanlara dayanıyor), **eksik olduğu şirkette `NULL` getirmek**: sorgu her yenilemede sistem kataloğuna sorar, seçili şirkette olmayan alanın yerine `CAST(NULL AS NVARCHAR(100))` yazar. Alan ERP'de açılınca hiçbir şey değiştirmeden dolar.

Bunu yaparken bir Power Query kuralına takıldık: **formula firewall**. Katalog sorgusu önce ayrı bir ifadedeydi; `fatura` sorgusu onun sonucunu kullanınca `references other queries or steps, so it may not directly access a data source` hatası geldi. Veri kaynağına giden bir adım, **başka bir sorgunun veri kaynağı sonucuna** dayanamaz. Veri kaynağına gitmeyen ifadeler (`SirketSema`, `OitmAlanlari` gibi yalnız metin/liste hesaplayanlar) sorun çıkarmaz. Çözüm: katalog adımını aynı sorgunun içine almak.

İki ders: (1) Birleştirmeli (`JOIN`) sorguda kolonları **her zaman** tablo kısaltmasıyla yaz; bugün tek tabloda olan bir alan yarın ikinci tabloya açılabilir. (2) Veritabanı bir sorgudaki hatalardan yalnız **ilkini** bildirir. Eksikleri tek tek deneyerek değil, sistem kataloğuna (`SYS.TABLE_COLUMNS`) sorarak bir kerede bul. Düzeltmenin ilk şirketi değiştirmediği, eski ve yeni sorgu **aynı yenilemede** çalıştırılıp karşılaştırılarak kanıtlandı (satır, tutar, miktar birebir aynı).

İkinci şirkette sorgu **çalışır** ama şirkete özgü sabitler (hariç tutulan müşteri kodu, ürün grubu kodları, kullanıcı alanları, maliyet hesabı kodu) ilk şirkete göre yazılmıştır. Sonuçlar bunlar kontrol edilmeden güvenilir sayılmaz.

## 6. Kendin dene (güvenli)

[examples/dax-filtre-baglami.dax](../examples/dax-filtre-baglami.dax) dosyasını bu raporun açık olduğu Desktop'ta DAX sorgu görünümünde çalıştır (kendi verisini üretir, modele dokunmaz). Sonra [alıştırmadaki](../exercises/dax-filtre-baglami.md) değişiklikleri dene.

## 7. Anlama soruları

1. Satış ve iade satırları neden ayrı tablolarda değil, `Typ` kolonuyla tek tabloda?
2. `Rapor Adı` neden ölçü değil hesaplanmış kolon? Ölçü olsaydı ne değişirdi?
3. `Fark Oranı` ölçüsündeki `REMOVEFILTERS` listesine neden tarih kolonu eklenmedi?
4. `REMOVEFILTERS('fatura')` yazılsaydı (kolonlar yerine tablo) ne olurdu?
