# Alıştırma: Parent-child hiyerarşiden mizan

Ders: [power-bi/parent-child-hiyerarsi.md](../power-bi/parent-child-hiyerarsi.md) · Örnek: [examples/parent-child-yol.ps1](../examples/parent-child-yol.ps1)

## Alıştırma 1 — Yolu elle kur

**Problem:** Tek firmalı şu hesap planı veriliyor:

| Kod | Ad | Üst |
|---|---|---|
| 3 | Kaynaklar | — |
| 32 | Ticari Borçlar | 3 |
| 320 | Satıcılar | 32 |
| 320001 | Satıcı X | 320 |
| 33 | Diğer Borçlar | 3 |
| 335001 | Personel | 33 |

1. `320001` ve `335001` için yol, derinlik ve LV 1–LV 4 değerlerini yaz.
2. `335001`'e 50 alacak, `320001`'e 200 alacak kaydı atıldı. Matriste LV 1 → LV 4 açık. "Diğer Borçlar"ın altında ne görünür? Neden?

**Beklenen çıktı:** iki satırlık bir tablo (Yol, Derinlik, LV 1–4) ve 2. soruya bir-iki cümlelik açıklama.

<details><summary>İpucu 1</summary>

Yol kökten başlar. `PATHITEM` yol kısaysa boş döner.
</details>

<details><summary>Çözüm yaklaşımı</summary>

335001'in yolu 3 elemanlı, 320001'in yolu 4 elemanlı. Matris boş LV değerini de bir grup olarak gösterir.
</details>

Tam çözüm: [cozumler/parent-child-hiyerarsi.md](cozumler/parent-child-hiyerarsi.md#alistirma-1)

## Alıştırma 2 — Yetim hesabı yakala

**Problem:** Örneği `-deneme` ekiyle kopyala (`learn/examples/parent-child-yol-deneme.ps1`). Hesap listesine üst hesabı olmayan bir satır ekle:

```powershell
[pscustomobject]@{ Firma='A'; Kod='999001'; Ad='Gecici'; UstKod='999' }   # 999 diye bir hesap yok
```

1. Betiği çalıştır. Ne oluyor, hangi satırda?
2. `Yol` fonksiyonunu değiştir: yetim bir hesapta betik durmasın. Hesap bir listeye eklensin, yolu boş kalsın. Sonunda "Yetim hesaplar: N" ve liste yazılsın.

**Beklenen çıktı:**
```
Yetim hesaplar: 1
A:999001 (ust hesap yok: A:999)
```

<details><summary>İpucu 1</summary>

Betik şu an `throw` ile duruyor. `throw` yerine listeye ekleyip `return $null` yapabilirsin.
</details>

<details><summary>Çözüm yaklaşımı</summary>

Fonksiyonun dışında bir liste aç (`System.Collections.Generic.List[string]`). Döngüde `$sozluk[$anahtar]` boş geldiğinde başlangıç anahtarını ve bulunamayan üst anahtarı listeye ekle.
</details>

Tam çözüm: [cozumler/parent-child-hiyerarsi.md](cozumler/parent-child-hiyerarsi.md#alistirma-2)

## Alıştırma 3 — Devir bakiyesi

**Problem:** Mizandaki iki ölçü:

```dax
Devir Bakiye =
VAR IlkGun = MIN ( Tarih[Tarih] )
RETURN CALCULATE ( [Bakiye], REMOVEFILTERS ( Tarih ), Tarih[Tarih] < IlkGun )

Kapanış Bakiye = [Devir Bakiye] + [Bakiye]
```

Bir hesabın hareketleri: 15 Eylül'de 100 borç, 10 Ekim'de 30 alacak. Tarih dilimleyicisi 1–31 Ekim.

1. Devir Bakiye, Borç, Alacak, Bakiye (dönem) ve Kapanış Bakiye kaç çıkar?
2. `IlkGun` neden `CALCULATE`'in **dışında**, `VAR` ile hesaplanıyor? `MIN(Tarih[Tarih])` `CALCULATE`'in içine yazılsaydı ne olurdu?

**Beklenen çıktı:** beş sayı ve 2. soru için neden-sonuç açıklaması.

<details><summary>İpucu 1</summary>

`VAR`, tanımlandığı andaki filtre bağlamında hesaplanır. O anda dilimleyicinin filtresi hâlâ geçerli.
</details>

<details><summary>Çözüm yaklaşımı</summary>

`CALCULATE` içinde `REMOVEFILTERS(Tarih)` uygulandıktan sonra `MIN(Tarih[Tarih])` takvimin hangi gününü verir?
</details>

Tam çözüm: [cozumler/parent-child-hiyerarsi.md](cozumler/parent-child-hiyerarsi.md#alistirma-3)
