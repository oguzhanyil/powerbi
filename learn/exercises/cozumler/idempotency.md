# Çözümler: Idempotency

Önce kendin dene: [../idempotency.md](../idempotency.md)

## Alıştırma 1

| # | Tekrar çalıştırılabilir mi? | Neden |
|---|---|---|
| a | **Hayır** | İkincide `There is already an object named 'Ornek'` hatası. Düzeltme: `IF OBJECT_ID('rpt.Ornek') IS NULL CREATE TABLE …` |
| b | **Evet** | "Yoksa oluştur, varsa değiştir": son hâl hep aynı |
| c | **Hayır** | Her çalıştırmada diziye bir eleman daha eklenir |
| d | **Evet** | Varsa kendisi kalır, yoksa bir kez oluşur |
| e | **Hayır**: tuzak | İkinci çalıştırmada metinde hâlâ `SUM(Satis[Tutar])` geçiyor (`… + 0`'ın içinde). Sonuç `SUM(Satis[Tutar]) + 0 + 0` olur, her çalıştırmada bir `+ 0` daha. |
| f | **Hayır, ama istenen bu** | Dağıtım geçmişi tablosu: her dağıtım **ayrı bir olay**, her biri kaydedilmeli. Idempotency her yerde hedef değildir; **durumu** tanımlayan adımlarda hedeftir, **olayı** kaydeden adımlarda değil. |

`e` için düzeltme, projedeki yamaların kullandığı üç durumlu kontrol:

```js
const eski = 'SUM(Satis[Tutar])', yeni = 'SUM(Satis[Tutar]) + 0';
if (t.includes(yeni)) { /* zaten uygulanmış */ }
else if (t.includes(eski)) t = t.replace(eski, yeni);
else throw new Error('beklenen halde degil');
```

Sıra önemli: önce `yeni` kontrol edilir, çünkü `yeni` metni `eski` metni **içeriyor**. Ters sırada `eski` hep bulunur. Bu, [koşul sırası](../../programming/kosul-sirasi-ilk-eslesen-kazanir.md) dersindeki "genel kural özelden önce" hatasının aynısı.

## Alıştırma 2

**Yol 1: `MERGE`** (değerler tek listede; yeni kod = listeye bir satır):

```sql
MERGE #KodMetin AS hedef
USING (VALUES ('A', N'Onaylandı'), ('R', N'Reddedildi')) AS kaynak (Kod, Metin)
   ON hedef.Kod = kaynak.Kod
WHEN MATCHED AND hedef.Metin <> kaynak.Metin THEN UPDATE SET Metin = kaynak.Metin
WHEN NOT MATCHED THEN INSERT (Kod, Metin) VALUES (kaynak.Kod, kaynak.Metin);
```

**Yol 2: `IF NOT EXISTS`** (her kod için ayrı blok):

```sql
IF NOT EXISTS (SELECT 1 FROM #KodMetin WHERE Kod = 'A') INSERT INTO #KodMetin VALUES ('A', N'Onaylandı');
ELSE UPDATE #KodMetin SET Metin = N'Onaylandı' WHERE Kod = 'A';
```

İki yol da LocalDB'de **iki kez** çalıştırılarak doğrulandı: hata yok, 2 satır.

`MERGE` burada daha iyi: veri (`VALUES` listesi) ile mantık (eşleştir / güncelle / ekle) ayrı. Yeni kod eklemek mantığa dokunmadan listeye satır eklemek demek ([veri-ile-kod-uretmek.md](../../programming/veri-ile-kod-uretmek.md) ile aynı fikir).

`WHEN MATCHED AND hedef.Metin <> kaynak.Metin`: metin aynıysa güncelleme yapma. Sonuç değişmez ama gereksiz yazma olmaz.
