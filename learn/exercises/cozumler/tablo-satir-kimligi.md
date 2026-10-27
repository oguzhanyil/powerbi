# Çözüm: Tablo görselinde satır kimliği

Alıştırma: [../tablo-satir-kimligi.md](../tablo-satir-kimligi.md)

## Alıştırma 1

1. ```sql
   SELECT BelgeNo, SatirNo, COUNT(*) AS Adet
   FROM SiparisSatir
   WHERE Kalem = 'K-5'
   GROUP BY BelgeNo, SatirNo
   HAVING COUNT(*) > 1;
   ```
2. **Boş dönerse** gerçek çift kayıt yok; K-5 iki farklı belgede (ya da aynı belgenin iki satırında) var. Görsele `BelgeNo` (gerekirse `SatirNo`) eklenir.
3. **Satır dönerse** veri gerçekten tekrar ediyor: kaynak sorgu / view'da bir `JOIN` satırları çoğaltıyor olabilir (bire-çok birleşim). Sorun SQL'dedir; görselde değil.

**Neden:** Tablo görseli görünen kolonlara göre gruplar. Kimlik kolonu görselde değilse farklı kayıtlar aynı görünür.

## Alıştırma 2

Doğrulama: çözüm kopyada çalıştırılarak kontrol edildi.

- emirNo **yok**: **3 satır** (değişmez). Yeni satır `B-20 | Iscilik | 5` zaten var olan bir satırla birebir aynı, o gruba düşer ve görünmez.
- emirNo **var**: **5 satır**. `504` farklı olduğu için ayrı grup.

**Neden:** Görünen kolonlar grup anahtarıdır. Anahtar aynıysa satır birleşir; bu yüzden kimlik kolonu olmayan tabloda kayıt **sessizce** kaybolabilir.
