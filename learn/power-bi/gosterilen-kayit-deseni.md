# "Gösterilen kayıt" deseni ve detaya git (drillthrough)

| | |
|---|---|
| Kategori | power-bi |
| Seviye | orta |
| Ön koşul | [dax-filtre-baglami.md](dax-filtre-baglami.md); [tablo-satir-kimligi.md](tablo-satir-kimligi.md) |
| Kaynak | bir ERP demo raporunun cari ekstre ve muhatap kartı (360°) sayfaları |
| Doğrulama | [examples/gosterilen-kayit.dax](../examples/gosterilen-kayit.dax) Desktop'ta çalıştırıldı; gerçek raporda kart bakiyesi bağımsız hesapla aynı çıktı. Detaya git sayfası Desktop'ta **kullanıcı tarafından denenmedi** ([reviews/2026-11-11-muhatap-kur-abc.md](../reviews/2026-11-11-muhatap-kur-abc.md)) |

## 1. Öğrenme hedefi

Bu dersin sonunda:
- "tek kayıt seçiliyse onu, değilse varsayılanı göster" ölçüsünü yazabileceksin,
- seçimin neden **boyut** tablosunda sorulduğunu açıklayabileceksin,
- tablo görselinin başka kayda ait satırları neden kendiliğinden gizlediğini anlatabileceksin,
- bir sayfayı PBIR'de detaya git hedefi yapabileceksin.

## 2. Hangi problemi çözer?

Cari ekstre ya da müşteri kartı gibi **tek kayıt** için tasarlanmış sayfalar, seçim yapılmadan açıldığında ya boş görünür ya da bütün kayıtların toplamını gösterir (anlamsız bir "tüm müşterilerin ekstresi"). Kullanıcı ilk açılışta dolu ve anlamlı bir sayfa görmeli.

## 3. Temel kavramlar

- **Gösterilen kayıt (K):** Sayfanın o anda anlattığı tek kayıt.
- **Varsayılan:** Seçim yoksa gösterilecek kayıt (ör. en yüksek satışlı müşteri). **Hesaplanmış tabloda** tutulur: yenilemede bir kez, filtresiz hesaplanır.
- **`HASONEVALUE(kolon)`:** Kolonda filtre sonucu tek değer kaldıysa TRUE.
- **Boş satır gizleme:** Tablo görseli, değer alanındaki ölçülerin hepsi boş olan satırı göstermez.
- **Detaya git (drillthrough):** Bir görselde değere sağ tıklayıp başka sayfaya o değerin filtresiyle gitmek.

## 4. Adım adım çalışma mantığı

```
K = IF(boyutta tek değer seçili, o değer, varsayılan)
Kart ölçüsü = CALCULATE(ölçü, REMOVEFILTERS(Boyut), Olgu[Anahtar] = K)
```

1. Kullanıcı seçim yapmadı → `HASONEVALUE(Boyut[Anahtar])` FALSE → K = varsayılan.
2. Tablo görselinin her satırı (ör. belge no) **olgu** tablosunu süzer. Satırın kaydı K değilse ölçü boş döner, satır gizlenir.
3. Dilimleyiciden ya da detaya git ile tek kayıt gelir → K = o kayıt.
4. `REMOVEFILTERS(Boyut)`: "Müşteri türü = tedarikçi" gibi bir dilimleyici varsayılanı gizlemesin.

**Neden boyutta soruluyor?** Filtre ilişki boyunca boyuttan olguya akar, tersine akmaz. Tablo satırı olguyu süzer, boyutu süzmez. Seçim olgu kolonunda sorulsaydı her belge satırında "tek müşteri seçili" sanılırdı.

## 5. Açıklamalı örnek

[examples/gosterilen-kayit.dax](../examples/gosterilen-kayit.dax):

```dax
MEASURE Belge[Gosterilen] =
    IF ( HASONEVALUE ( Musteri[Ad] ), VALUES ( Musteri[Ad] ), [Varsayilan] )   -- boyutta sor

MEASURE Belge[KartTutar] =
    VAR K = [Gosterilen]
    RETURN CALCULATE ( SUM ( Belge[Tutar] ), Belge[Musteri] = K )            -- K'ye indir
```

Örnekte varsayılan ölçü olarak yazıldı, çünkü sorgu içi tablo başka bir sorgu tablosundan türetilemiyor. Bu yüzden içinde `REMOVEFILTERS(Belge)` var. Bu satır olmasaydı her belge satırında "varsayılan", o satırın kendi müşterisi olurdu ([§7](#7-sık-yapılan-hatalar)). Gerçek modelde varsayılan hesaplanmış tablodadır ve bu tuzak hiç oluşmaz.

**PBIR'de detaya git hedefi** (`page.json`): Değeri boş bir sayfa filtresi (`howCreated: "Drillthrough"`) ve ona bağlanan `pageBinding` gerekir.

```json
"filterConfig": { "filters": [ { "name": "fDetay", "type": "Categorical", "howCreated": "Drillthrough",
    "field": { "Column": { "Expression": { "SourceRef": { "Entity": "Musteri" } }, "Property": "Ad" } } } ] },
"pageBinding": { "name": "bagDetay", "type": "Drillthrough", "parameters": [
    { "name": "prmDetay", "boundFilter": "fDetay", "asAggregation": false, "qnaSingleSelectRequired": false,
      "fieldExpr": { "Column": { "Expression": { "SourceRef": { "Entity": "Musteri" } }, "Property": "Ad" } } } ] }
```

## 6. Örnek girdi ve çıktı

Belgeler: 1 Akasya 100, 2 Begonya 900, 3 Akasya 50, 4 Çınar 20, 5 Begonya 300. Varsayılan = Begonya (1.200).

| Durum | Görünen belgeler |
|---|---|
| Seçim yok | 2, 5 (Begonya) |
| Akasya seçili | 1, 3 |
| Hatalı ölçü (olguda sorulan seçim), seçim yok | 1–5 hepsi |

## 7. Sık yapılan hatalar

| Hatalı | Ne olur | Neden | Düzeltme |
|---|---|---|---|
| `HASONEVALUE(Olgu[Musteri])` | Seçim yokken tablo bütün kayıtlarla dolar | Her olgu satırında müşteri tektir | Boyut kolonunda sor |
| Varsayılanı filtreleri kaldırmadan ölçüde hesaplamak | "Varsayılan" her satırda satırın kendi kaydı olur | Ölçü hücrenin filtresinde çalışır | Hesaplanmış tablo (ya da `REMOVEFILTERS`) |
| Kart ölçüsünde `REMOVEFILTERS(Boyut)` yok | "Tür = tedarikçi" seçilince varsayılan müşteri boş görünür | Boyut filtresi K'yi dışlar | Boyut filtresini kaldır, K ile süz |
| Yürüyen bakiyeyi `Sıra <= mevcut sıra` aralık filtresiyle hesaplamak | Sayfa dakikalarca yüklenir | Yüz binlerce değerli kolona her satırda aralık filtresi | Önce K'nin birkaç yüz satırlık tablosunu al, sonra onun üzerinde topla |

## 8. Doğrulama

- Kart ölçüsü = aynı kayıt için bağımsız `CALCULATE([Ölçü], Olgu[Anahtar] = "...")`.
- Seçimsiz açılışta tablo satır sayısı = varsayılan kaydın satır sayısı.
- Detaya git: başka sayfada değere sağ tık → Detaya git → hedef sayfa o kayıtla açılmalı.

## 9. Alıştırma

[exercises/gosterilen-kayit-deseni.md](../exercises/gosterilen-kayit-deseni.md)

## 10. İlgili konular

- [tablo-satir-kimligi.md](tablo-satir-kimligi.md): tablo görseli satırları nasıl gruplar
- [dax-filtre-baglami.md](dax-filtre-baglami.md): `REMOVEFILTERS`, genişletilmiş tablo
- Gerçek projede: [rota: SAP B1 demo raporu](../projects/sap-b1-demo-raporu.md)
