# Koşul sırası: "ilk eşleşen kazanır"

| | |
|---|---|
| Kategori | programming |
| Seviye | başlangıç |
| Ön koşul | SQL `CASE WHEN` |
| Kaynak | Bir satış kâr/zarar raporunda, genel kural özel kurallardan önce yazıldığı için üç markanın kendi başlığına hiç düşmemesi |
| Doğrulama | JavaScript ve SQL örnekleri çalıştırıldı, sonuçları aynı ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)) |

## 1. Öğrenme hedefi

- `CASE WHEN`, `if / else if` ve DAX `SWITCH(TRUE())`'nun **aynı kuralla** çalıştığını açıklayabileceksin.
- Bir kural listesinde **hiç çalışmayan (ölü) dalı** bulabileceksin.
- Kuralları doğru sırayla yazabileceksin: **özelden genele**.

## 2. Hangi problemi çözer?

Bir raporda satırlar kurallarla başlıklara ayrılıyordu. Kurallardan biri genel: "kendi markası + ihracat". Üç kural ise özel: "kendi markası + ihracat + marka X". Genel kural **önce** yazıldığı için X markasının satırları da ona uydu ve özel kurallara hiç sıra gelmedi. Kod hata vermedi, rapor açıldı, ama satışların önemli bir kısmı aylarca yanlış başlık altında göründü.

Bu tür hata derleyicinin ya da Power BI'ın yakalayabileceği bir hata değildir: kod **söz dizimi olarak doğru, mantık olarak yanlıştır.** Bulmanın yolu kuralların nasıl değerlendirildiğini bilmektir.

## 3. Temel kavramlar

- **Koşul (condition):** `true` ya da `false` sonuç veren ifade. `s.pazar === 'IHRACAT'`.
- **Dal (branch):** koşul doğruysa çalışan blok.
- **Kısa devre (short-circuit):** ilk doğru dal bulununca **gerisine bakılmaz**.
- **Ölü dal (dead branch):** hiçbir girdide çalışamayan dal. Kendinden önceki bir dal onun yakalayacağı her satırı zaten yakalıyordur ("gölgeleme").

## 4. Adım adım çalışma mantığı

Üç dilde de aynı akış:

```mermaid
flowchart TD
  S["Satır gelir"] --> K1{"1. koşul doğru mu?"}
  K1 -- Evet --> R1["1. sonuç → BİTTİ"]
  K1 -- Hayır --> K2{"2. koşul doğru mu?"}
  K2 -- Evet --> R2["2. sonuç → BİTTİ"]
  K2 -- Hayır --> K3{"…"}
  K3 -- Hiçbiri --> E["ELSE / varsayılan"]
```

| Dil | Yazım |
|---|---|
| SQL | `CASE WHEN k1 THEN r1 WHEN k2 THEN r2 ELSE r0 END` |
| JavaScript | `if (k1) {…} else if (k2) {…} else {…}` |
| DAX | `SWITCH(TRUE(), k1, r1, k2, r2, r0)` |

`SWITCH(TRUE(), …)` şu anlama gelir: "`TRUE()` değerine **eşit olan ilk** koşulu bul". Yani `CASE WHEN`'in DAX'taki karşılığı.

**Genel kural, özel kuralın üst kümesiyse** (özelin yakaladığı her satırı genel de yakalıyorsa) ve önce yazılmışsa, özel kural ölüdür.

## 5. Açıklamalı örnek

[examples/kosul-sirasi.js](../examples/kosul-sirasi.js) (aynısının SQL hâli: [examples/kosul-sirasi.sql](../examples/kosul-sirasi.sql)):

```js
function baslikYanlis(s) {
  if (s.grup === 'YAG' && s.sahip === 'KENDI' && s.pazar === 'IHRACAT') {
    return 'Ihracat - kendi markalar (genel)';   // GENEL: YILDIZ'ı da yakalar
  } else if (s.grup === 'YAG' && s.marka === 'YILDIZ' && s.pazar === 'IHRACAT') {
    return 'Ihracat - YILDIZ';                   // ÖZEL: buraya hiç gelinmez
  } else ...
}
```

- `function baslikYanlis(s)`: `s` adında **bir parametre** alan fonksiyon; `s` bir satır (nesne).
- `s.grup`: satırın `grup` alanı (SQL'de kolon).
- `&&`: VE. Üç koşul da doğru olmalı.
- `return`: sonucu döndürür **ve fonksiyondan çıkar**. Kısa devrenin JavaScript'teki somut karşılığı budur.

Düzeltme yalnızca **sırayı değiştirmek**: `baslikDogru` fonksiyonunda YILDIZ kuralı en üstte.

### Ölü dalı otomatik bulmak

Kuralları kodun içine gömmek yerine bir **listeye** yazarsan onları sayabilirsin:

```js
const kurallar = [
  { ad: 'Ihracat - kendi markalar (genel)', kosul: s => s.grup === 'YAG' && s.sahip === 'KENDI' && s.pazar === 'IHRACAT' },
  { ad: 'Ihracat - YILDIZ',                 kosul: s => s.grup === 'YAG' && s.marka === 'YILDIZ' && s.pazar === 'IHRACAT' },
  ...
];
const kural = kurallar.find(k => k.kosul(satir));   // find = ilk eşleşen kazanır
```

Örnek her kuralın kaç satır yakaladığını sayar; **0 yakalayan kural ölü dal adayıdır**.

## 6. Örnek girdi ve çıktı

`node learn/examples/kosul-sirasi.js` çıktısı:

| urun | marka | yanlış sıra | doğru sıra |
|---|---|---|---|
| U1 | GUNES | Ihracat - kendi markalar (genel) | Ihracat - kendi markalar (genel) |
| **U2** | **YILDIZ** | **Ihracat - kendi markalar (genel)** | **Ihracat - YILDIZ** |
| U4 | DENIZ | Ihracat - fason | Ihracat - fason |
| U6 | GUNES | TANIMSIZ | TANIMSIZ |

```
Kural başına yakalanan satır (yanlış sıra):  genel 3 | YILDIZ 0 | fason 1 | yurt içi 1 | TANIMSIZ 1
Olu dal adaylari: Ihracat - YILDIZ
```

SQL örneği aynı sonucu verir (LocalDB'de çalıştırıldı).

## 7. Sık yapılan hatalar

| Hata | Belirti | Düzeltme |
|---|---|---|
| Genel kural özelden önce | Özel başlık hiç görünmez; hata mesajı yok | Özelden genele sırala |
| `ELSE` / varsayılan yok | Kurala uymayan satır boş başlık (`NULL` / `BLANK`) alır, raporda adsız satır olur | Görünür bir varsayılan ver: `'TANIMSIZ'` |
| Yeni kural listenin sonuna eklenir | Yeni kural, kendinden önceki genel kural yüzünden ölü doğar | Eklerken "bundan önce bunu yakalayan bir kural var mı?" diye sor |
| Kuralı kopyalayıp bir koşulu yorum satırı yapmak (`//`) | Kural sessizce genelleşir, başka kuralları gölgeler | Koşulu silmek yerine kuralın yerini/sırasını gözden geçir |

## 8. Doğrulama

- **Kural başına sayım:** her kuralın en az bir satır yakaladığını kontrol et. 0 yakalayan kural ya veride yoktur ya ölüdür; hangisi olduğunu araştır.
- **Toplam kontrolü:** sıralama değişikliğinden önce ve sonra toplam satır ve tutar aynı kalmalı; yalnız başlıklar arasında yer değiştirmeli ([toplam-mutabakati.md](../debugging/toplam-mutabakati.md)).

## 9. Alıştırma

[exercises/kosul-sirasi.md](../exercises/kosul-sirasi.md)

## 10. İlgili konular

- [sql-bilenler-icin-programlama.md](sql-bilenler-icin-programlama.md)
- [veri-ile-kod-uretmek.md](veri-ile-kod-uretmek.md): kuralları veri olarak tutmak
- [is-kurali-nerede.md](../architecture/is-kurali-nerede.md): bu kurallar DAX'ta mı, SQL'de mi, bir eşleme tablosunda mı durmalı?
