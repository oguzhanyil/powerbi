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

## Alıştırma 4: LFS'siz commit'i düzelt (orta)

**Durum:** Bir modeli yenileyip `cache.abf` ile birlikte commit ettin. Commit'ten **sonra** `git lfs ls-files` çalıştırdın ve çıktı boş geldi. Henüz **push etmedin**.

**Problem:**
1. Çıktının boş olması ne anlama geliyor? Şimdi push etsen ne olabilir?
2. `git lfs migrate import` kullanmadan bu commit'i nasıl düzeltirsin? Komutları sırayla yaz.
3. Aynı hata push'tan **sonra** fark edilseydi, neden bu basit yol yetmezdi?

**İpucu (gerekirse aç):** Commit henüz yalnız senin bilgisayarında. `git reset`'in `--soft` seçeneği dosyalara dokunmadan neyi geri alır?

**Deneme:** [examples/git-lfs-sonradan-kural.ps1](../examples/git-lfs-sonradan-kural.ps1)'i `-deneme` ekiyle kopyala, Senaryo B'yi kendi komutlarınla değiştirip çalıştır. Son satır `True` olmalı.
