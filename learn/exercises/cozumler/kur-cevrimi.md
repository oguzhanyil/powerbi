# Çözüm: Kur çevrimi

## Alıştırma 1

| | TL | Kur | USD |
|---|---|---|---|
| Fatura (pazar, cumanın kuru) | 6.000 | 30,00 | 200,00 |
| Tahsilat (pazartesi) | −6.000 | 32,00 | −187,50 |
| **Bakiye, işlem günü kuru** | **0** | | **12,50** |
| **Bakiye, rapor tarihi kuru** | **0** | 32,00 | **0,00** |

**Açıklama:** TL'de borç kapanmış ama işlem günü kuruyla 12,50 USD "bakiye" görünür. Bu bir hata değildir. Fatura kesildiğinde 200 USD değerindeydi, tahsil edildiğinde 187,50 USD değerinde para geldi; 12,50 USD kur farkıdır. "Bugün ne kadar alacağımız var?" sorusunun cevabı rapor tarihi kuruyla 0'dır.

## Alıştırma 2

Çalıştırılarak doğrulandı (`node`):

```js
const directRate = 'N';   // kaynak "1 yerel = x döviz" tutuyor
const kaynakTers = [{ tarih: '2025-01-03', kur: 1 / 35.20 }, { tarih: '2025-01-06', kur: 1 / 35.50 }, { tarih: '2025-10-30', kur: 1 / 41.90 }];
const yerelKarsilik = k => (directRate === 'N' ? 1 / k : k);           // tek biçim: 1 döviz = x yerel
const kur = gunlukKur(kaynakTers.map(k => ({ tarih: k.tarih, kur: yerelKarsilik(k.kur) })), '2025-12-31');
```

Çıktı: `cumartesi kuru: 35.20 | tarihsel: 0.00 | degerleme: 319.81`.

**Çevirmeyi unutursan:** 83.800 TL / (1/41,90) = **3.511.220 USD**. Doğru tutar 2.000 USD; hata ~1.750 kat. Bu kadar büyük bir sapma neredeyse her zaman kur yönü hatasıdır.

**Neden tek yerde:** Çevirme hem kur tablosunu kuran kodda hem de ölçüde yapılırsa iki kez ters çevrilip hata gizlenebilir. Gerçek raporda çevirme yalnız Power Query'de yapılıyor; ölçü hep aynı biçimi okuyor.
