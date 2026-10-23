# Alıştırmalar: Git temelleri

Ders: [git-temelleri.md](../concepts/git-temelleri.md) · Çözümler: [cozumler/git-temelleri.md](cozumler/git-temelleri.md)

## Alıştırma 1: Komutları yaz (kolay)

**Problem:** `main` güncel. "Kadoglu raporuna yeni ölçü" işi için:
1. yeni bir dal aç,
2. (ölçüyü eklediğini varsay)
3. ne değiştiğini satır satır gör,
4. yalnız `Kadoglu/` klasöründeki değişiklikleri commit et,
5. GitHub'a gönder.

Komutları sırayla yaz.

## Alıştırma 2: Çıktıyı yorumla (kolay)

```
$ git status --short
 M Kadoglu/KADOOGLU.SemanticModel/definition/tables/fatura.tmdl
 M Kadoglu/KADOOGLU.Report/definition/pages/1382a618b981b06b4ba3/page.json
?? Kadoglu/yeni-yama.js
 D README.md
```

**Problem:** Her satır ne anlatıyor? Bu durumda `git add .` yapmak neden riskli olabilir? Hangi satır seni **endişelendirmeli**?

## Alıştırma 3: `git diff` ile öğren (uygulama, isteğe bağlı)

**Problem:** Bir test kopyasında, Desktop'ta bir karta **gölge** ekle, kaydet, kapat. `git diff` ile hangi dosyanın hangi satırlarının değiştiğini bul. Sonra `git checkout -- <dosya>` ile geri al.

**Beklenen:** Değişen JSON parçasını buraya not al ve [pbip-tmdl-pbir.md](../power-bi/pbip-tmdl-pbir.md)'deki değer biçimi tablosuyla karşılaştır.
