# Tablo görselinde satır kimliği (tanecik)

| | |
|---|---|
| Kategori | power-bi |
| Seviye | başlangıç |
| Ön koşul | SQL `GROUP BY` ve birincil anahtar (biliyorsun); [pbip-tmdl-pbir.md](pbip-tmdl-pbir.md) |
| Kaynak | bir yönetici panosunun üretim emri bileşen tablosu |
| Doğrulama | JS örneği ve alıştırma 2 çalıştırıldı; "çift kayıt gibi görünme" gerçek raporda gözlendi; "birebir aynı satırların birleşmesi" Desktop'ta bu derste **doğrulanmadı** ([reviews/2026-10-27-tablo-satir-kimligi.md](../reviews/2026-10-27-tablo-satir-kimligi.md)) |

## 1. Öğrenme hedefi

Bir tabloda "aynı satır iki kez geliyor" şikâyeti geldiğinde bunun **gerçek çift kayıt** mı yoksa **eksik kimlik kolonu** mu olduğunu ayırt edebileceksin, ve tablo görseline hangi kolonun eklenmesi gerektiğini söyleyebileceksin.

## 2. Hangi problemi çözer?

Kullanıcı bileşen tablosunda bir kalemin iki kez geldiğini gördü ve "çoklama var" dedi. SQL'de kontrol edildi: aynı emirde tekrar eden satır **yoktu**. Kalem, **iki farklı üretim emrinde** kullanılıyordu; tabloda emir numarası kolonu olmadığı için iki satır aynı kayıt gibi görünüyordu.

Daha tehlikeli olan tersi: iki satırın görünen bütün kolonları **birebir aynıysa** Power BI onları **tek satıra birleştirir**. O zaman bir kayıt sessizce kaybolur; kimse şikâyet etmez.

## 3. Temel kavramlar

- **Tanecik (grain):** Bir satırın neyi temsil ettiği. "Bir emirdeki bir bileşen satırı" gibi. SQL'deki birincil anahtarın iş dilindeki karşılığı.
- **Özetlenmeyen kolon:** TMDL'de `summarizeBy: none`. Tablo görselinde bu kolonlar **gruplama** kolonu olur, toplanmaz.
- **Kimlik kolonu:** Satırları birbirinden ayıran kolon (emir no, belge no, satır no).

## 4. Adım adım çalışma mantığı

Tablo görseli bir SQL sorgusu gibi çalışır:

```sql
-- Görselde: Kalem, Ad, Planlanan (hepsi summarizeBy: none)
SELECT Kalem, Ad, Planlanan
FROM Bilesen
GROUP BY Kalem, Ad, Planlanan      -- görünen kolonlar = GROUP BY listesi
```

1. Girdi: tablodaki tüm satırlar (filtreler uygulandıktan sonra).
2. İşlem: **görünen** kolonların her farklı birleşimi için bir grup.
3. Çıktı: her grup bir satır. Görünmeyen kolonlar (emir no) gruplamaya katılmaz.

Sonuç: kimlik kolonu görselde yoksa,
- değerleri farklı satırlar → **çift kayıt gibi** görünür,
- değerleri aynı satırlar → **tek satıra birleşir**.

## 5. Açıklamalı örnek

[examples/tablo-satir-kimligi.js](../examples/tablo-satir-kimligi.js), tablo görselinin gruplamasını taklit eder. Çalıştır:

```
node learn/examples/tablo-satir-kimligi.js
```

Kritik kısım:

```js
function tabloGorseli(satirlar, kolonlar) {
  const gruplar = new Map();                                  // GROUP BY'ın sonucu
  for (const s of satirlar) {
    const anahtar = kolonlar.map(k => s[k]).join(' | ');      // görünen kolonlardan grup anahtarı
    if (!gruplar.has(anahtar)) gruplar.set(anahtar, ...);     // aynı anahtar ikinci kez eklenmez
  }
  return [...gruplar.values()];
}
```

- `Map`: anahtar → değer sözlüğü. Aynı anahtar bir kez tutulur, `GROUP BY` gibi.
- `kolonlar.map(k => s[k]).join(' | ')`: satırın görünen kolon değerlerini tek bir metne çevirir (`'B-10 | Toz boya | 2.5'`). İki satırın metni aynıysa aynı gruptadır.

## 6. Örnek girdi ve çıktı

Kaynak (4 satır):

| emirNo | kalem | planlanan |
|---|---|---|
| 501 | B-10 | 2.5 |
| 502 | B-10 | 2.5 |
| 502 | B-20 | 5 |
| 503 | B-20 | 20 |

| Görseldeki kolonlar | Görünen | Sorun |
|---|---|---|
| kalem, planlanan | 3 satır | B-20 iki kez (çift kayıt sanılır), B-10 tek satıra birleşti (bir kayıt kayboldu) |
| **emirNo**, kalem, planlanan | 4 satır | yok |

## 7. Sık yapılan hatalar

**Hata:** Şikâyet gelince SQL'de `DISTINCT` eklemek.
**Ne olur:** Gerçekte çift kayıt yoktu; `DISTINCT` hiçbir şey değiştirmez ya da daha kötüsü, birebir aynı iki gerçek satırı birleştirip toplamı küçültür.
**Neden:** Sorun veride değil, görselin gruplamasında.
**Düzeltme:** Önce tanecik kontrolü (aşağıda), sonra görsele kimlik kolonu.

**Hata:** Kimlik kolonunu modelde gizli tutup (`isHidden`) görsele eklemeyi unutmak.
**Ne olur:** Model doğru, görsel yine gruplar.

## 8. Doğrulama

"Çift kayıt" şikâyetinde önce SQL'de taneciği kontrol et:

```sql
-- Kimlik kolonlarına göre gerçekten tekrar var mı?
SELECT EmirNo, Kalem, COUNT(*) AS Satir
FROM Bilesen
GROUP BY EmirNo, Kalem
HAVING COUNT(*) > 1;          -- boş dönerse: gerçek çift kayıt YOK, görselde kimlik kolonu eksik
```

Sonra görseldeki satır sayısını kaynakla karşılaştır (tablo görselinde toplam satırı ya da `COUNTROWS` kartı).

## 9. Alıştırma

[exercises/tablo-satir-kimligi.md](../exercises/tablo-satir-kimligi.md)

## 10. İlgili konular

- [pbip-tmdl-pbir.md](pbip-tmdl-pbir.md): `summarizeBy` ve görsel projeksiyonlarının dosyada nasıl durduğu
- [debugging/toplam-mutabakati.md](../debugging/toplam-mutabakati.md): satır sayısı / toplam karşılaştırarak doğrulama
- Gerçek projede: [yönetici panosu rotası §7](../projects/yonetici-panosu.md#7-gerçek-bir-hata-çift-kayıt-gibi-görünen-satırlar)
