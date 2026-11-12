# Çözüm: ABC (Pareto) sınıfı ve müşteri segmenti

## Alıştırma 1

| Müşteri | Satış | Birikimli | Önceki pay | Sınıf | `>=` ile pay | Hatalı sınıf |
|---|---|---|---|---|---|---|
| 1 | 40 | 40 | 0,00 | A | 0,40 | A |
| 2 | 25 | 65 | 0,40 | A | 0,65 | A |
| 3 | 20 | 85 | 0,65 | A | 0,85 | **B** |
| 4 | 10 | 95 | 0,85 | B | 0,95 | **C** |
| 5 | 5 | 100 | 0,95 | C | 1,00 | C |

**Neden:** Üçüncü müşteri satışın %80 sınırını **aşan** müşteridir. Satışının bir kısmı ilk %80'in içindedir; ondan önce gelenler %80'e ulaşamamıştı. `>=` ile kendi payı da sayılınca 0,85 olur ve B'ye düşer. Doğru soru "benden önce ne kadar birikmişti?" sorusudur.

**Sık yanlış:** "Birikimli payı %80'i geçen müşteri A değildir." Bu, sınırı aşan müşteriyi dışarıda bırakır. Sonuçta A sınıfı satışın %80'ini değil, %65'ini kapsar.

## Alıştırma 2

Çalıştırılarak doğrulandı (Desktop, DAX sorgusu):

| Segment | Müşteri |
|---|---|
| Risk (181-365) | 4 (Akasya 212, Begonya 291, Çınar 225, Elma 189 gün) |
| Kayıp (365+) | 1 (Defne 421 gün) |

Aktif ve Yavaşlayan satırları gelmez, çünkü ölçü boş döner ve `SUMMARIZECOLUMNS` boş satırı atar.

**ABC değişmedi.** Sınıf satış tutarlarına bağlıdır, analiz tarihine bağlı değildir. Gerçek raporda dönem dilimleyicisi satışları da süzdüğü için ABC orada değişir; örnekte tarih filtresi olmadığı için değişmez.
