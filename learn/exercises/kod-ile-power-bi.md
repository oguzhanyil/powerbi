# Alıştırmalar: Kod ile Power BI çalışma akışı

Ders: [kod-ile-power-bi-is-akisi.md](../architecture/kod-ile-power-bi-is-akisi.md) · Çözümler: [cozumler/kod-ile-power-bi.md](cozumler/kod-ile-power-bi.md)

## Alıştırma 1: Ne oldu? (düşünme, kolay)

Bir arkadaşın anlatıyor: "Raporu Desktop'ta açtım, bir şeye bakıyordum. Bu arada başka pencerede `node tools/patch-x.js` çalıştırdım, `ok` yazdı. `git diff`'te değişikliği gördüm. Sonra Desktop'ı kapattım. Şimdi `git diff` boş, yama kaybolmuş!"

**Problem:** Ne oldu, adım adım açıkla. Bunu **kodla** nasıl önlersin?

## Alıştırma 2: Fare mi, kod mu? (düşünme, kolay)

Her iş için **Desktop'ta elle**, **yama betiği** ya da **önce elle, sonra betik** seç ve nedenini yaz:

a. 5 sayfadaki bütün başlıkların yazı tipini değiştirmek
b. Bir görselin bir ayarının dosyada nasıl yazıldığını öğrenmek
c. Tek seferlik, deneme amaçlı bir grafik eklemek
d. Test kopyasında yapılan bir düğme eklemesini canlı rapora da uygulamak
e. Bir ölçünün DAX'ını düzeltmek

## Alıştırma 3: Yamayı oku (okuma, orta)

[Pavezyum/tools/patch-temizle-dugmesi.js](../../Pavezyum/tools/patch-temizle-dugmesi.js) dosyasını oku.

**Problem:** (a) Bu yama var olan bir dosyayı mı değiştiriyor, yeni dosya mı yazıyor? (b) Tekrar çalıştırılabilir mi, neden? (c) `drillFilterOtherVisuals`, `howCreated` gibi alanları yazar nereden bilmiş olabilir?
