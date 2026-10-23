# Alıştırmalar: Test ve canlı ortamları

Ders: [test-canli-ortamlari.md](../architecture/test-canli-ortamlari.md) · Çözümler: [cozumler/test-canli-ortamlari.md](cozumler/test-canli-ortamlari.md)

## Alıştırma 1: Kod mu, yapılandırma mı? (kolay)

Her biri için **kod** mu **yapılandırma** mı, ve nerede durmalı?

a. Sunucu adı · b. Bir DAX ölçüsü · c. Veritabanı kullanıcısının şifresi · d. Bir SQL view'ın `SELECT`'i · e. Hangi ortamın "canlı" olduğu · f. Kart rengi

## Alıştırma 2: Adımları sırala (orta)

Senaryo: Bir SQL view'a yeni kolon eklenecek ve bu kolon rapordaki bir tabloda gösterilecek. Test kopyası düzeni kullanılıyor.

**Problem:** Aşağıdaki adımları doğru sıraya koy. Fazladan (yapılmaması gereken) bir adım var; onu da bul.

1. Canlı raporu Desktop'ta açıp kontrol et, commit et
2. `.sql` dosyasında view'ı değiştir
3. Test kopyasında TMDL'e kolonu ekle, tabloya koy, Desktop'ta dene
4. SQL'i canlı veritabanında elle `ALTER VIEW` ile değiştir
5. `Deploy-Sql -Env <test>` (önce `-WhatIf`)
6. `Test-Kopya -Islem CanliyaAktar`
7. `Deploy-Sql -Env <canlı>`
8. `Test-Kopya -Islem Olustur` (test kopyası yoksa)
9. Raporu yayımla
