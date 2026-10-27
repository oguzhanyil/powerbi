# Çözüm: Parent-child hiyerarşiden mizan

Alıştırma: [../parent-child-hiyerarsi.md](../parent-child-hiyerarsi.md)

## Alıştırma 1

| Hesap | Yol | Derinlik | LV 1 | LV 2 | LV 3 | LV 4 |
|---|---|---|---|---|---|---|
| 320001 | 3\|32\|320\|320001 | 4 | Kaynaklar | Ticari Borçlar | Satıcılar | Satıcı X |
| 335001 | 3\|33\|335001 | 3 | Kaynaklar | Diğer Borçlar | Personel | *(boş)* |

**Matriste:** "Diğer Borçlar → Personel" satırının altında, adı **boş** bir LV 4 satırı görünür (50 alacak).

**Neden:** 335001'in yolu 3 elemanlı. `PATHITEM(yol, 4)` boş döner, `LOOKUPVALUE` da boş döner. Matris boş değeri de bir grup olarak gösterir.

**Sık yanlış:** "LV 4 boş olduğu için hesap matriste görünmez." Görünür. Hareket o hesaba bağlıdır ve tutarı LV 1–3 toplamlarına doğru şekilde katılır. Sorun yalnızca görüntüdedir: altta adı boş bir satır çıkar.

**Çözüm yolları:** Boş seviyeyi üst seviyenin adıyla doldurmak ya da ölçüde `ISINSCOPE` ile hesabın derinliğinin altını boş döndürmek. Kayıtların yalnız en alt seviyeye atıldığı hesap planlarında bu durum hiç oluşmaz.

## Alıştırma 2

1. Betik `throw "Ust hesap bulunamadi: A:999"` satırında durur. `PATH` de Desktop'ta benzer şekilde hata verir.
2. Değişen kısım (çalıştırıldı, çıktısı aşağıda):

```powershell
$yetimler = New-Object System.Collections.Generic.List[string]

function Yol($anahtar) {
  $zincir = @(); $baslangic = $anahtar
  while ($anahtar) {
    $h = $sozluk[$anahtar]
    if (-not $h) {
      $yetimler.Add("$baslangic (ust hesap yok: $anahtar)")   # kaydet
      return $null                                            # bu hesabın yolu yok, devam et
    }
    $zincir += $anahtar
    $anahtar = Anahtar $h.Firma $h.UstKod
  }
  [array]::Reverse($zincir); return ($zincir -join '|')
}

# ... hesaplar işlendikten sonra
"Yetim hesaplar: $($yetimler.Count)"; $yetimler
```

Çıktı:
```
A:1        A:1
A:10       A:1|A:10
A:100001   A:1|A:10|A:100001
A:999001
Yetim hesaplar: 1
A:999001 (ust hesap yok: A:999)
```

**Neden `List` ve neden fonksiyonun dışında?**
- `$yetimler` fonksiyonun dışında tanımlı. Fonksiyon onu okuyup `.Add()` ile içeriğini değiştirebilir.
- `$dizi += ...` ise fonksiyon içinde yeni ve yerel bir dizi oluşturur; dışarıdaki dizi değişmez. Bu, sık yapılan bir yanlıştır.

**Başka doğru çözüm:** Kontrolü veriyi yüklemeden önce SQL'de yapmak:

```sql
SELECT A.Kod
FROM Hesap A
WHERE A.UstKod IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM Hesap B WHERE B.Kod = A.UstKod)
```

## Alıştırma 3

| Ölçü | Değer | Neden |
|---|---|---|
| Devir Bakiye | 100 | 1 Ekim'den önceki tek hareket: 15 Eylül, 100 borç |
| Borç | 0 | Ekim'de borç hareketi yok |
| Alacak | 30 | 10 Ekim |
| Bakiye (dönem) | -30 | 0 − 30 |
| Kapanış Bakiye | 70 | 100 + (−30) |

**Neden `VAR` dışarıda?**
- `VAR IlkGun = MIN(Tarih[Tarih])` ölçünün **çağrıldığı** filtre bağlamında hesaplanır. O anda dilimleyici 1–31 Ekim'i filtrelediği için sonuç 1 Ekim olur.
- `MIN` `CALCULATE`'in içine yazılsaydı, önce `REMOVEFILTERS(Tarih)` uygulanırdı. Bu durumda `MIN` takvimin ilk gününü (1 Ocak) verirdi.
- "1 Ocak'tan önceki hareketler" boş küme olduğu için devir **her zaman boş** çıkardı.

Kısacası: `VAR`, filtreyi değiştirmeden önce "kullanıcının seçtiği dönem neydi?" bilgisini saklamanın yoludur.

**Sık yanlış:** `REMOVEFILTERS` olmadan `CALCULATE([Bakiye], Tarih[Tarih] < IlkGun)` yazmak ve "aynı şey" demek. Sonuç, dilimleyicinin hangi sütunda olduğuna ve tarih tablosunun "tarih tablosu olarak işaretli" olup olmadığına bağlıdır. `REMOVEFILTERS(Tarih)` niyeti açıkça yazar: tarih tablosundaki bütün filtreler kaldırılır, yerine yalnız benim koşulum geçer.
