# Toplam mutabakatı ve doğrulama sorgusu

| | |
|---|---|
| Kategori | debugging |
| Seviye | başlangıç → orta |
| Ön koşul | SQL `GROUP BY`; [dax-filtre-baglami.md](../power-bi/dax-filtre-baglami.md) önerilir |
| Kaynak | Bir satış kâr/zarar raporunda düzeltme öncesi/sonrası toplamların karşılaştırılması |
| Doğrulama | Yöntem gerçek bir düzeltmede uygulandı; örnek DAX sorgusu Desktop'ta çalıştırıldı ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)) |

## 1. Öğrenme hedefi

- Bir rapor değişikliğinin **doğru** olduğunu, "açıldı, hata yok"tan daha güçlü bir kanıtla gösterebileceksin.
- Değişiklik öncesi/sonrası karşılaştırması için doğru kontrol listesini kurabileceksin.
- Modele DAX sorgusu yazarak varsayımlarını test edebileceksin.

## 2. Hangi problemi çözer?

Rapor hataları çoğunlukla **hata mesajı vermez**: sayılar yanlış yerde, yanlış oranla ya da iki kez sayılır. "Rapor açılıyor" doğruluk kanıtı değildir. Bu depoda otomatik test yok; bu yüzden her değişiklikte elle ama **sistemli** bir kontrol gerekir.

Mutabakat (reconciliation), muhasebeden gelen bir fikir: iki farklı yoldan hesaplanan aynı büyüklük birbirini tutmalı.

## 3. Temel kavramlar

| Kavram | Anlamı |
|---|---|
| **Değişmez** (invariant) | Değişiklikten etkilenmemesi gereken büyüklük. Ör. "kural sırasını değiştirdim; toplam satış aynı kalmalı". |
| **Beklenen fark** | Değişmesi gereken büyüklük ve ne kadar değişeceği. Ör. "X markası genel başlıktan çıkıp kendi başlığına geçmeli". |
| **Bağımsız kaynak** | Aynı büyüklüğü başka yoldan hesaplamak. Ör. dağıtılan maliyetler toplamı = muhasebe toplamı − fatura toplamı. |
| **Doğrulama sorgusu** | Modele (DAX) veya veritabanına (SQL) yazılan, raporun göstermediği bir soruyu soran sorgu |

## 4. Adım adım yöntem

```mermaid
flowchart TD
  A["1. Değişiklikten ÖNCE<br/>değişmezleri ölç ve kaydet"] --> B["2. Değişikliği yap"]
  B --> C["3. Aynı sorguları SONRA çalıştır"]
  C --> D{"Değişmezler aynı mı?"}
  D -- Hayır --> E["Hata: neyi bozdum?"]
  D -- Evet --> F{"Beklenen fark gerçekleşti mi?"}
  F -- Hayır --> G["Düzeltme işe yaramadı"]
  F -- Evet --> H["4. Filtreli dene<br/>(slicer, tarih)"]
  H --> I["Kanıtı kaydet (commit mesajı / PR)"]
```

Gerçek düzeltmede kullanılan kontrol listesi (sayılar burada yok, yalnız yapı):

| Kontrol | Tür | Sonuç |
|---|---|---|
| Satır sayısı | değişmez | aynı ✅ |
| Net satış toplamı | değişmez | aynı ✅ |
| Maliyet toplamı = muhasebe toplamı | bağımsız kaynak | eşit ✅ |
| Kâr/zarar toplamı | değişmez | aynı ✅ |
| Boş başlıklı satır sayısı | beklenen fark | N → 0 (hepsi "TANIMSIZ" altında) ✅ |
| Marka X'in kendi başlığı | beklenen fark | 0 satır → N satır ✅ |
| Dağıtım oranı, pazar filtresiyle | filtreli deneme | her filtrede aynı ✅ |

## 5. Açıklamalı örnek: DAX doğrulama sorgusu

Power BI Desktop'ta **DAX sorgu görünümü** modeli doğrudan sorgulamanı sağlar (SQL Server Management Studio'daki sorgu penceresi gibi).

```dax
// Değişmezler: tek satırda
EVALUATE
ROW (
    "Satir",    COUNTROWS ( Satis ),
    "NetSatis", [NetSatis],
    "Maliyet",  [SmmTutar],
    "Muhasebe", [MuhasebeToplam]
)
```

```dax
// Kural başına sayım: hangi başlık kaç satır aldı? Boş başlık var mı?
EVALUATE
SUMMARIZECOLUMNS ( Satis[RaporBasligi], "Satir", COUNTROWS ( Satis ), "Tutar", [NetSatis] )
ORDER BY Satis[RaporBasligi]
```

```dax
// Filtreli deneme: "her yerde aynı olmalı" dediğin değer gerçekten aynı mı?
EVALUATE
UNION (
    ROW ( "Durum", "filtre yok",   "Oran", [DagitimOrani] ),
    ROW ( "Durum", "yurt ici",     "Oran", CALCULATE ( [DagitimOrani], Satis[Pazar] = "YURTICI" ) ),
    ROW ( "Durum", "ihracat",      "Oran", CALCULATE ( [DagitimOrani], Satis[Pazar] = "IHRACAT" ) )
)
```

`CALCULATE(…, Satis[Pazar] = "YURTICI")` sorguda bir slicer seçimini **taklit eder**. Böylece raporu açıp tıklamadan her durumu tek sorguda görürsün.

Kendi verisini üreten çalıştırılabilir örnek: [examples/dax-filtre-baglami.dax](../examples/dax-filtre-baglami.dax) (ikinci `EVALUATE` bir toplam kontrolüdür: hatalı ölçü 100 yerine 1.100 dağıtıyor).

## 6. Örnek girdi ve çıktı

Örnek dosyadaki uydurma veriyle:

| Kontrol | Hatalı ölçü | Düzeltilmiş ölçü | Yorum |
|---|---|---|---|
| Net satış toplamı | 1.250 | 1.250 | değişmez ✅ |
| Oran: ihracat / yurt içi | 0,63 / 1,26 | 0,08 / 0,08 | her filtrede aynı olmalı ✅ |
| Dağıtılan fark toplamı | 1.100 | 100 | bağımsız kaynak: 1.000 − 900 = 100 ✅ |

## 7. Sık yapılan hatalar

| Hata | Sonuç |
|---|---|
| Yalnız "sonra"yı ölçmek | Neyin değiştiğini bilemezsin; "önce" kaydı yoksa karşılaştırma yok |
| Yalnız filtresiz toplama bakmak | Filtreye bağlı hatalar (bu dersin örneğindeki gibi) görünmez |
| Tek bir görsele bakmak | Görsel filtresi bazı satırları gizliyor olabilir; sorgu filtresiz gerçeği gösterir |
| Kanıtı kaydetmemek | Aylar sonra "bu neden değişti?" sorusunun cevabı yok |

## 8. Doğrulama

Bu dersin kendisi bir doğrulama yöntemi. Kendi değişikliğin için: "önce" sorgusunu kaydettin mi, "sonra"yı aynı sorguyla mı ölçtün, en az bir filtreli deneme yaptın mı?

## 9. Alıştırma

[exercises/toplam-mutabakati.md](../exercises/toplam-mutabakati.md)

## 10. İlgili konular

- [dax-filtre-baglami.md](../power-bi/dax-filtre-baglami.md)
- [kosul-sirasi-ilk-eslesen-kazanir.md](../programming/kosul-sirasi-ilk-eslesen-kazanir.md): kural başına sayım
- [idempotency.md](../concepts/idempotency.md): "iki kez çalıştır" testi
