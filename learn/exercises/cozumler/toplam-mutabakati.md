# Çözümler: Toplam mutabakatı

Önce kendin dene: [../toplam-mutabakati.md](../toplam-mutabakati.md)

## Alıştırma 1

**Değişmezler:**
- toplam satır sayısı,
- toplam net satış (tutar ve miktar),
- toplam maliyet ve toplam kâr/zarar (kural başlık değiştirir, rakam değiştirmez),
- diğer markaların başlıkları.

**Beklenen farklar:**
- yeni markanın başlığında N satır (önce 0),
- genel "kendi markalar" başlığında **tam olarak** o N satır ve o tutar kadar azalma,
- hiçbir kuralın sayımı 0'a düşmemiş olmalı (yeni kural başka bir kuralı gölgelemiş mi?).

En güçlü kontrol ikincisi: "genelden çıkan = yeniye giren". Çıkan ve giren eşitse satır kaybı ya da çift sayım yok demektir.

## Alıştırma 2

- **Rahatlatan:** satır sayısı ve net satış aynı. Kayıt kaybolmamış, çoğalmamış. Boş başlıklı satır 0'a inmiş.
- **Soru sorduran:** maliyet toplamı değişmiş.
- **Hata mı?** Bağımsız kaynağa bak: muhasebe toplamı 43.500. Önce maliyet 41.000'di, yani 2.500 **eksik** dağıtılıyordu; sonra 43.500, muhasebeyle **eşit**. Değişmez sandığın bir şey değişti, ama bağımsız kaynakla karşılaştırınca değişimin **düzeltme** olduğu anlaşılıyor.

Ders: Bir değerin değişmesi tek başına ne iyi ne kötüdür. Onu bir **referansla** (bağımsız kaynak, beklenen fark) karşılaştırınca anlam kazanır.

## Alıştırma 3

```dax
EVALUATE
UNION (
    ROW ( "Durum", "filtre yok",   "Oran", [OranDogru] ),
    ROW ( "Durum", "Pazar=YURTICI", "Oran", CALCULATE ( [OranDogru], Satis[Pazar] = "YURTICI" ) ),
    ROW ( "Durum", "Urun=A",       "Oran", CALCULATE ( [OranDogru], Satis[Urun] = "A" ) )
)
```

Üçü de **0,08** (Desktop'ta doğrulandı). Aynı satırları `[OranHatali]` ile yazarsan 0,08 / 1,26 / 0,525 çıkar. Hata, tek sorguda görünür olur.
