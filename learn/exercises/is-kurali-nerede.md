# Alıştırmalar: İş kuralı nerede?

Ders: [is-kurali-nerede.md](../architecture/is-kurali-nerede.md) · Çözümler: [cozumler/is-kurali-nerede.md](cozumler/is-kurali-nerede.md)

## Alıştırma 1: Katman seç (düşünme, orta)

Her kural için katmanı seç (**SQL view**, **Power Query**, **DAX hesaplanmış kolon**, **DAX ölçü**, **eşleme tablosu**) ve tek cümleyle gerekçe yaz. Birden fazla doğru cevap olabilir; önemli olan gerekçe.

| # | Kural |
|---|---|
| a | Siparişin gecikme günü: bugün − teslim tarihi |
| b | Seçilen dönemde toplam açık sipariş tutarı |
| c | Seçilen müşterinin, seçilen dönemdeki satışının toplam satışa oranı |
| d | Kalemin hangi ürün ailesine ait olduğu; 3 farklı raporda kullanılıyor, her ay 2-3 yeni kalem ekleniyor |
| e | "Gecikmiş" mi değil mi? (gecikme günü > 0) |

<details><summary>İpucu 1</summary>

Her biri için iki soru sor: (1) Sonuç kullanıcının **filtre seçimine** göre değişiyor mu? (2) Kural **kaç raporda** lazım ve **ne sıklıkla** değişiyor?
</details>

## Alıştırma 2: Risk analizi (düşünme, orta)

Satış kâr/zarar raporunda rapor başlıklarını üreten kural DAX hesaplanmış kolonda, ~20 dallı bir `SWITCH(TRUE())` olarak duruyor.

**Problem:** Bu yerleşimin üç riskini yaz. Raporun yapısını **değiştirmeden** (rapor sahibinin kararı) bu riskleri azaltmak için ne yapılabilir?
