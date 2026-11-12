# Kur çevrimi: günlük kur tablosu ve iki yöntem

| | |
|---|---|
| Kategori | power-bi |
| Seviye | orta |
| Ön koşul | [power-query-parametre.md](power-query-parametre.md); [dax-filtre-baglami.md](dax-filtre-baglami.md) |
| Kaynak | bir ERP demo raporunun para birimi seçicisi |
| Doğrulama | [examples/kur-cevrimi.js](../examples/kur-cevrimi.js) `node` ile çalıştırıldı; gerçek raporda kendi kurla hesaplanan sistem para birimi tutarı ERP'nin tuttuğuyla satırların %99,5'inde örtüştü ([reviews/2026-11-11-muhatap-kur-abc.md](../reviews/2026-11-11-muhatap-kur-abc.md)) |

## 1. Öğrenme hedefi

Bu dersin sonunda:
- boşluklu kur kaydından boşluksuz günlük kur tablosu kurabileceksin,
- kurun yönünü (1 döviz = x yerel / 1 yerel = x döviz) çözebileceksin,
- "işlem günü kuru" ile "rapor tarihi kuru" arasındaki farkı bir örnekle açıklayabileceksin,
- çevrimi neden satır satır değil gün gün yaptığımızı söyleyebileceksin.

## 2. Hangi problemi çözer?

Bakiyelerin TL, USD, EUR gibi seçilen para biriminde gösterilmesi. Üç tuzak var:

1. Kaynakta her gün kur yoktur (hafta sonu, tatil). Cumartesi kesilmiş belge kur bulamaz.
2. Bazı sistemler kuru ters tutar. Yanlış yönde bölmek tutarı binlerce kat bozar.
3. "Bakiye kaç dolar?" sorusunun **iki** doğru cevabı vardır. Hangisinin istendiği konuşulmazsa rakamlar tartışma çıkarır.

## 3. Temel kavramlar

- **Yerel para birimi:** Defterin tutulduğu para (TL).
- **Sistem para birimi:** ERP'nin her kayıtta ayrıca tuttuğu ikinci para (ör. EUR). ERP onu kaydı yazarken kendi hesaplar. Bu yüzden rapor bu tutarı **çevirmez, okur**.
- **İşlem günü kuru (tarihsel):** Her hareket kendi gününün kuruyla çevrilir. Dengeler korunur: borç = alacak, aktif = pasif.
- **Rapor tarihi kuru (değerleme):** Önce yerel bakiye bulunur, sonra rapor gününün tek kuruyla çevrilir. "Bugün kaç dolar eder?" sorusunun cevabı.
- **Kur farkı:** İki yöntem arasındaki fark. Avans eski kurdan, fatura yeni kurdan çevrilince ortaya çıkar.
- **FillDown (aşağı doldur):** Boş hücreyi üstteki son dolu değerle doldurmak (Power Query: `Table.FillDown`).

## 4. Adım adım çalışma mantığı

**Kur tablosu (Power Query):**
1. Kurları oku; ters kotasyonsa `1 / kur` al ("1 döviz = x yerel" biçimine getir).
2. Firma + para birimi başına ilk kur gününden **son kurdan bir sonraki yılın sonuna** kadar her gün için satır üret. Böylece ileri tarihli belgeler de kur bulur.
3. Kurları güne göre birleştir, sırala, boş günleri aşağı doldur.

**Ölçü (DAX):**
```dax
SWITCH ( SELECTEDVALUE ( 'Para Birimi'[Tür], "Yerel" ),
    "Sistem", SUM ( Olgu[SistemTutar] ),                         -- ERP'nin tuttuğu: oku
    "Kur", SUMX ( SUMMARIZE ( Olgu, Olgu[Firma], Olgu[Tarih] ),  -- GÜN GÜN
                  DIVIDE ( CALCULATE ( SUM ( Olgu[YerelTutar] ) ),
                           LOOKUPVALUE ( Kur[YerelKarsilik], Kur[Firma], Olgu[Firma],
                                         Kur[PB], SELECTEDVALUE ( 'Para Birimi'[Kod] ), Kur[Tarih], Olgu[Tarih] ) ) ),
    SUM ( Olgu[YerelTutar] ) )
```

`SUMMARIZE(Olgu, Firma, Tarih)` her (firma, gün) için bir satır üretir. Yüz binlerce hareket satırı yerine birkaç yüz bölme yapılır, sonuç aynıdır. Toplama ve bölme sırası değiştirilebilir, çünkü aynı gündeki satırların kuru aynıdır.

## 5. Açıklamalı örnek

[examples/kur-cevrimi.js](../examples/kur-cevrimi.js): Bir müşteriden cumartesi 70.400 TL avans alınmış (kur 35,20, cumadan taşındı), ekimde 83.800 TL fatura kesilmiş (kur 41,90).

```js
const usdTarihsel  = hareketler.reduce((t, h) => t + h.tl / kur.get(h.tarih), 0);   // her satır kendi günü
const usdDegerleme = tlBakiye / kur.get(raporTarihi);                               // bakiye, tek kur
```

## 6. Örnek girdi ve çıktı

| Satır | TL | Kur | USD |
|---|---|---|---|
| Avans (04.01, cumartesi) | −70.400 | 35,20 | −2.000,00 |
| Fatura (30.10) | 83.800 | 41,90 | 2.000,00 |
| **Bakiye, işlem günü kuru** | **13.400** | | **0,00** |
| **Bakiye, rapor tarihi kuru** | **13.400** | 41,90 | **319,81** |

TL'de alacak var, tarihsel USD'de sıfır görünüyor. Aradaki 319,81 USD kur farkıdır. Bu bir hata değildir; iki farklı sorunun cevabıdır.

## 7. Sık yapılan hatalar

| Hatalı | Ne olur | Neden | Düzeltme |
|---|---|---|---|
| Kur tablosunda boş günleri bırakmak | Hafta sonu belgeleri 0 ya da boş çevrilir | `LOOKUPVALUE` o günü bulamaz | Günlük tablo + aşağı doldur |
| Kur yönünü kontrol etmemek | Tutar ~1.000 kat büyük ya da küçük | 1/kur ile kur karıştı | Ayarı oku, tek biçime getir |
| Sistem para birimini de kurla çevirmek | ERP'nin kendi tutarıyla küçük farklar | ERP kendi kuru ve yuvarlamasıyla yazmıştır | Sistem tutarını oku |
| Bakiyeyi satır satır çevirmek | Ölçü yavaş | Satır sayısı kadar arama | Gün gün çevir |
| Tek sorguda yerel PB'yi okuyup başka sorguyu ona göre süzmek (Power Query) | "Formula.Firewall" hatası | Bir kaynağın sonucuyla başka kaynak sorgusu süzülemez | Süzmeyi tek SQL'de yap (`UNION ALL`, `CROSS JOIN`) |

## 8. Doğrulama

- Seçilen para biriminde de borç = alacak ve aktif = pasif kalmalı (işlem günü kuru dengeyi korur).
- Kendi kurunla çevirdiğin sistem para birimi tutarı, ERP'nin tuttuğu sistem tutarıyla karşılaştırılır. Büyük sapan satırlar çoğu zaman **kaynak veri hatasıdır** (ör. yerel tutarı yanlış girilmiş belge).

## 9. Alıştırma

[exercises/kur-cevrimi.md](../exercises/kur-cevrimi.md)

## 10. İlgili konular

- [power-query-parametre.md](power-query-parametre.md): tek sorguda birden çok kaynak
- [toplam-mutabakati.md](../debugging/toplam-mutabakati.md): değişmezlerle doğrulama
- Gerçek projede: [rota: SAP B1 demo raporu](../projects/sap-b1-demo-raporu.md)

## 11. Başka bir yol: ERP tutarı zaten çevirmişse

Bu dersin 1–10. bölümleri kuru **kendimiz** çevirdiğimiz durumu anlatır: elimizde yalnız belgenin kendi tutarı ve bir kur tablosu vardır.

Ama bazı ERP'ler her yevmiye satırını baştan **üç kez** saklar: yerel para biriminde, sistem (grup raporlama) para biriminde ve satırın kendi para biriminde. O zaman çevirmeye hiç gerek yoktur; doğru kolonu seçmek yeterlidir.

| | Kendimiz çeviririz (§1–10) | ERP'nin kolonunu okuruz (§11) |
|---|---|---|
| Gerekli girdi | Belge tutarı + günlük kur tablosu | ERP'nin hazır kolonları |
| Hangi kur kullanılır | Bizim seçtiğimiz (işlem günü / rapor tarihi) | ERP'nin belge anında yazdığı kur |
| Esneklik | Yüksek: istediğimiz para birimine, istediğimiz tarihin kuruyla | Düşük: yalnız ERP'nin tuttuğu üç para birimi |
| Mutabakat | ERP'nin tutarıyla küçük farklar çıkabilir (yuvarlama, farklı kur) | Birebir tutar |
| Kurulum | Kur tablosu, boşluk doldurma, yön kontrolü | Kolon seçen bir `SWITCH` ölçüsü |

**Hangisi seçilir?**

- Rapor ERP ekranıyla **birebir tutmak zorundaysa** (mizan, resmî rapor) ERP'nin kolonunu oku. Kendi kurunla çevirirsen farklar çıkar ve her farkı savunmak zorunda kalırsın.
- Kullanıcı **ERP'de olmayan** bir para birimi ya da "bugünün kuruyla göster" gibi bir şey istiyorsa kendimiz çeviririz; başka yolu yok.
- İkisi bir arada da olur: mizan ERP kolonundan, yönetim raporu kendi çevrimimizden.

ERP kolonunu okuma deseni, mod seçici ve tuzakları: [erp-proseduru-modele-tasimak.md §4.2](erp-proseduru-modele-tasimak.md#42-hangi-kolon--bağlantısız-mod-tablosu). Oradaki önemli uyarı: ERP'nin "işlem para birimi" kolonunda **borç = alacak değişmezi geçerli değildir**, çünkü bir fişin satırları farklı para birimlerinde olabilir.
