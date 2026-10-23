# Çözümler: DAX filtre bağlamı

Önce kendin dene: [../dax-filtre-baglami.md](../dax-filtre-baglami.md)

## Alıştırma 1

Ürün A: satış 300 + 500 = **800**, fatura maliyeti 220 + 360 = 580.

| Ölçü | Hesap | Değer |
|---|---|---|
| `NetSatis` | | 800 |
| `OranHatali` | (1.000 − 580) / 800 | **0,525** |
| `OranDogru` | (1.000 − 900) / 1.250 | **0,08** |
| `DagitimDogru` | 800 × 0,08 | **64** |

Eklenecek sorgu:

```dax
EVALUATE
SUMMARIZECOLUMNS (
    Satis[Urun],
    "NetSatis", [NetSatis], "OranHatali", [OranHatali], "OranDogru", [OranDogru], "DagitimDogru", [DagitimDogru]
)
ORDER BY Satis[Urun]
```

Desktop'ta çalıştırılarak doğrulandı: A → 800 / 0,525 / 0,08 / 64; B → 200 / 4,25 / 0,08 / 16; C → 250 / 3,32 / 0,08 / 20. `DagitimDogru` toplamı yine **100**. Kırılım değişti, dağıtılan fark değişmedi; doğru ölçünün işareti budur.

## Alıştırma 2

```dax
MEASURE Satis[PayYuzdesi] =
    DIVIDE ( [NetSatis], CALCULATE ( [NetSatis], REMOVEFILTERS ( Satis[Pazar], Satis[Urun] ) ) )
```

- Pay (`[NetSatis]`) filtreye **uyar**: satırın kendi satışı.
- Payda filtreyi **dinlemez**: tüm satışlar.

Pazar kırılımında YURTICI 500 / 1.250 = **0,4**, IHRACAT 750 / 1.250 = **0,6**, toplam **1** (doğrulandı).

**Sık yanlış:** `DIVIDE([NetSatis], [NetSatis])`. Her satırda 1 çıkar, çünkü payda da filtreye uyar. Bu dersin hatasının en küçük hâli.

## Alıştırma 3

(a) **Değişmezdi.** `Satis` başka bir tabloyla ilişkili olmadığı için tablonun filtrelerini kaldırmak, `Pazar` ve `Urun` filtrelerini kaldırmakla aynı sonucu verir.

(b) DAX'ta bir tablo, ilişkiyle bağlı olduğu "bir" taraftaki tabloları da kapsar (**genişletilmiş tablo**). `REMOVEFILTERS(Satis)` tarih tablosundan gelen filtreyi de kaldırır. Kullanıcı "Mart"ı seçse bile oranın paydası **bütün dönemin** satışı olur. Oysa muhasebe maliyeti (pay) Mart'a filtrelenmiştir. Sonuç: yanlış ve "ay seçince tuhaf küçülen" bir oran.

(c) **Kolonları tek tek saymak** daha güvenli: neyi kaldırdığın açıkça görünür. Bedeli: yeni bir slicer kolonu eklendiğinde listeye eklemeyi unutmamak. Gerçek düzeltmede kolonlar tek tek sayıldı ve tarih bilerek dışarıda bırakıldı.

Daha ileri bir seçenek `ALLEXCEPT(Satis, Tarih[Date])` olabilir: "tarih dışındaki her şeyi kaldır". Ama tarihe başka yollardan (ör. otomatik tarih hiyerarşisi) gelen filtreler varsa onları kaldırır. Kesin bilinmeden önerilmez.
