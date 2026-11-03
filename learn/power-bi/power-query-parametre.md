# Power Query parametresi: aynı raporu farklı şirketle çalıştırmak

| | |
|---|---|
| Kategori | power-bi |
| Seviye | başlangıç → orta |
| Ön koşul | SQL; [sql-bilenler-icin-programlama.md](../programming/sql-bilenler-icin-programlama.md) önerilir |
| Kaynak | Bir satış kâr/zarar raporuna şirket (veritabanı şeması) parametresi eklenmesi; çok şirketli bir mizan raporuyla karşılaştırma |
| Doğrulama | JavaScript örneği çalıştırıldı. M kodu Desktop'ta modelin hatasız yüklenmesiyle sınandı; parametreyle **veri yenileme doğrulanmadı** (bu makineden veritabanına erişim yok) ([reviews](../reviews/2026-10-30-kadoglu-sirket-parametresi.md)) |

## 1. Öğrenme hedefi

- Bir Power Query parametresi tanımlayıp sorguda kullanabileceksin.
- Parametreyi SQL metnine **güvenle** koymanın iki kuralını (izinli liste, yer tutucu) açıklayabileceksin.
- "Parametreyle şirket seç" ile "bütün şirketleri yükle, dilimleyiciyle seç" yaklaşımlarından hangisinin ne zaman uygun olduğuna karar verebileceksin.

## 2. Hangi problemi çözer?

Bir raporun sorgusunda şirketin veritabanı adı sabit yazılıydı: `FROM "SIRKET_A".OINV …`. Aynı raporu ikinci bir şirket için kullanmak, sorgudaki adı 12 yerde elle değiştirmek demekti. Sonuç: iki ayrı rapor kopyası, birinde yapılan düzeltmenin öbürüne taşınmaması, unutulan bir yerin yanlış şirketten veri çekmesi.

**Parametre**, değişen değeri koddan ayırır: sorgu bir kez yazılır, şirket adı tek bir yerden gelir ([test-canli-ortamlari.md](../architecture/test-canli-ortamlari.md#3-temel-kavram-kod-ile-yapılandırma) dersindeki "kod / yapılandırma" ayrımının aynısı).

## 3. Temel kavramlar

| Kavram | Anlamı |
|---|---|
| **Parametre** | Power Query'de adı olan, sorgularda değişken gibi kullanılan değer. Desktop'ta *Dönüştür → Parametreleri düzenle*, Service'te anlam modeli ayarlarından değiştirilir. |
| **İzinli değerler listesi** | Parametrenin yalnız listedeki değerleri alabilmesi; arayüzde açılır liste olur. |
| **Yer tutucu** | SQL metninde değişecek yerin işareti: `{SEMA}`. Sorgu çalışırken gerçek değerle değiştirilir. |
| **Enjeksiyon** (injection) | Dışarıdan gelen bir değerin metne yapıştırılırken **komut gibi** davranması. |

## 4. Adım adım

TMDL'de parametre (`expressions.tmdl`):

```
expression Sirket = "SIRKET_A" meta [IsParameterQuery=true, List={"SIRKET_A", "SIRKET_B"}, DefaultValue="SIRKET_A", Type="Text", IsParameterQueryRequired=true]
```

Doğrulayan ortak sorgu, böylece izinli liste **tek yerde** durur:

```
expression SirketSema =
		let
		    Izinli = {"SIRKET_A", "SIRKET_B"},
		    Sema = if List.Contains(Izinli, Sirket) then """" & Sirket & """" else error "Gecersiz sirket: " & Sirket
		in
		    Sema
```

Tablonun sorgusu:

```
let
    Sorgu = Text.Replace("SELECT … FROM {SEMA}.OINV T0 JOIN {SEMA}.INV1 T1 …", "{SEMA}", SirketSema),
    Source = Odbc.Query("<bağlantı>", Sorgu)
in
    Source
```

| Satır | Ne yapıyor |
|---|---|
| `meta [IsParameterQuery=true, List={…}]` | Bu sorgunun bir parametre olduğunu ve alabileceği değerleri bildirir |
| `List.Contains(Izinli, Sirket)` | Gelen değer listede mi? (JavaScript'te `includes`) |
| `"""" & Sirket & """"` | M'de metin içinde `"` yazmak için `""` kullanılır. Sonuç `"SIRKET_A"`, yani HANA'da tırnaklı şema adı |
| `error "…"` | Listede yoksa sorgu **çalışmadan** durur |
| `Text.Replace(sql, "{SEMA}", SirketSema)` | SQL'deki bütün `{SEMA}` geçişlerini değiştirir |

**Neden iki kural birden?** Arayüzdeki açılır liste değeri kısıtlar, ama parametre başka yollardan da değiştirilebilir (Service ayarları, XMLA, dosyanın kendisi). Kontrolü **kodun içine** koymak, arayüze güvenmekten daha sağlamdır.

## 5. Açıklamalı örnek

[examples/sema-parametre.js](../examples/sema-parametre.js) aynı yöntemi JavaScript'te gösterir ve kontrollü/kontrolsüz iki sürümü yan yana çalıştırır.

## 6. Örnek girdi ve çıktı

| Parametre | Kontrollü | Kontrolsüz |
|---|---|---|
| `FIRMA_A` | `… FROM "FIRMA_A".OINV …` | aynı |
| `FIRMA_C` (listede yok) | `HATA -> Gecersiz sirket` | `… FROM "FIRMA_C".OINV …` (var olmayan şemaya gider) |
| `FIRMA_A".OINV; DROP TABLE x; --` | `HATA` | `… FROM "FIRMA_A".OINV; DROP TABLE x; --".OINV …` ← **ikinci bir komut** |

## 7. İki yaklaşım: parametre mi, hepsini yükle mi?

Depoda ikisi de var:

Satış kâr/zarar raporu önce parametreyle başladı, kullanıcı şirketi rapor sayfasından seçmek isteyince ikinci yaklaşıma geçti (Import modunda parametre dilimleyiciye bağlanamaz; bu yalnız DirectQuery'de mümkün). Geçişin ayrıntısı: [satış kâr/zarar rotası §7](../projects/satis-kar-zarar-raporu.md#7-şirket-seçimi-iki-şirket-birlikte-firma-dilimleyicisi-2026-11-03).

| | **Parametre** | **Hepsini yükle + dilimleyici** (çok şirketli mizan raporu; satış kâr/zarar raporu 2026-11-03'ten beri) |
|---|---|---|
| Nasıl | Yenilemede tek şirketin verisi gelir | Her şirketin sorgusu `UNION ALL` ile birleşir, `Firma` kolonu eklenir |
| Şirket değiştirmek | Parametreyi değiştir → **yenile** | Dilimleyiciden seç, anında |
| Service'te | Bir anlam modeli tek şirket gösterir; iki şirket için iki yayın ya da parametre değişikliği | Tek yayın, kullanıcı seçer |
| Şirketleri karşılaştırmak | Mümkün değil | Mümkün |
| Model boyutu | Küçük | Şirket sayısı kadar büyür |
| Şirkete özel kurallar | Kolay (zaten tek şirket) | Her kuralın şirkete göre ayrılması gerekir (`Firma` kolonu) |

Seçim kuralı: **Kullanıcının raporu açıp şirket değiştirmesi gerekiyorsa** ya da şirketler yan yana karşılaştırılacaksa → hepsini yükle. **Her şirket ayrı yayınlanacaksa** ve kurallar şirkete göre çok farklıysa → parametre.

## 8. Sık yapılan hatalar

| Hata | Sonuç |
|---|---|
| Değeri doğrudan birleştirmek: `"FROM " & Sirket & ".OINV"` | Liste dışı değer de çalışır; enjeksiyona açık |
| Şema adını tırnaksız yazmak (HANA) | Büyük/küçük harf ve özel karakterli adlarda "invalid schema" |
| Yer tutucuyu bir yerde unutmak | O tablo hâlâ eski şirketten okur; **hata vermez**. Kontrol: dosyada eski adın hiç kalmadığını aramak |
| Şirkete özgü sabitleri gözden kaçırmak (müşteri kodu, hesap kodu, ürün grubu kodu) | Sorgu çalışır ama ikinci şirkette yanlış satırları dışarıda bırakır ya da kurallar eşleşmez |

## 9. Doğrulama

1. Dosyada eski şema adının hiç kalmadığını ara (projede 12 geçişin hepsi değişti, 0 kaldı).
2. Her şirket için bir kez yenile; satır sayısı > 0 mı, `CompnyName` kolonu doğru şirketi mi gösteriyor?
3. Eski şirkette yenileme öncesi ve sonrası toplamlar aynı mı? ([toplam-mutabakati.md](../debugging/toplam-mutabakati.md))

## 10. Alıştırma

[exercises/power-query-parametre.md](../exercises/power-query-parametre.md)
