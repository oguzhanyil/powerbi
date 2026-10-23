# Çözümler: İş kuralı nerede?

Önce kendin dene: [../is-kurali-nerede.md](../is-kurali-nerede.md)

## Alıştırma 1

| # | Önerilen | Gerekçe |
|---|---|---|
| a | **SQL view** | Satırın sabit özelliği; filtreye bağlı değil. Bu depodaki yönetici panosunda tam olarak böyle (`GecikmeGun` view'da). "Bugün" değeri yenileme anında sabitlenir; kullanıcı rapora baktığında hesap yeniden yapılmaz. |
| b | **DAX ölçü** | Sonuç seçilen döneme göre değişiyor. Kolon olamaz. |
| c | **DAX ölçü** (`CALCULATE` + `REMOVEFILTERS` ile payda) | Hem pay hem payda filtreye bağlı, payda farklı bir bağlamda ([dax-filtre-baglami](../../power-bi/dax-filtre-baglami.md), alıştırma 2). |
| d | **Eşleme tablosu**, mümkünse SQL'de | 3 raporda ortak (tek doğru kaynak) ve sık değişiyor (kod değil veri). Yeni kalem = tabloya satır. |
| e | **SQL view** veya **DAX hesaplanmış kolon** | Satırın sabit özelliği. Slicer'da kullanılacaksa kolon olmalı (ölçüyle slicer yapılmaz). Kural a'dan türediği için onunla aynı yerde durması tutarlı. |

Genel kural: **"filtreye göre değişir mi?" → ölçü.** Değişmiyorsa → olabildiğince kaynağa yakın, olabildiğince paylaşılan katman.

## Alıştırma 2

**Riskler:**
1. **Sıra hatası:** 20 dallı `SWITCH`'te yeni bir dalı yanlış yere eklemek ölü dal yaratır. Bu raporda gerçekten oldu.
2. **Görünmeyen kapsam açığı:** hiçbir kurala uymayan satır sessizce boş başlığa düşer. Bu da oldu; şimdi "TANIMSIZ" altında görünüyor.
3. **İki yerde tutarlılık:** başlık metinleri hem `Rapor Adı` kolonunda hem `Üst Başlık` kolonundaki `IN { … }` listelerinde **aynen** tekrar ediyor. Bir boşluk ya da harf farkı ("KARZARAR" ile "KAR ZARAR", "İ" ile "I") eşleşmeyi bozar ve satır sessizce başka başlığa düşer.

**Yapıyı değiştirmeden azaltmak için:**
- Her değişiklikten sonra **kural başına satır sayımı** ve **TANIMSIZ sayısı** sorgusu ([toplam-mutabakati](../../debugging/toplam-mutabakati.md)). Sayımı 0 olan kural = ölü dal adayı.
- Yeni kuralı eklerken "bundan önce bunu yakalayan bir kural var mı?" kontrolü.
- `Üst Başlık` eşlemesini başlık metnine göre değil, aynı `SWITCH` içinde üretmek. (Yapı değişikliği sayılabilir; rapor sahibine sorulur.)
