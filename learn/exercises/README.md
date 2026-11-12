# exercises — Alıştırmalar

Her önemli konu için en az bir alıştırma. Amaç ezber değil, **neden-sonuç** ilişkisini kurmak.

## Nasıl çalışılır?

1. Alıştırmayı oku, çözümü **kendin** dene.
2. Takılırsan sırayla aç: **İpucu 1 → Çözüm yaklaşımı**.
3. Hâlâ takılıyorsan tam çözüm [cozumler/](cozumler/README.md) altında. Önce kendi denemeni yaz, sonra karşılaştır.
4. Çözümünü asistana göster ("çözümümü kontrol et"). Sonuç [PROGRESS.md](../PROGRESS.md)'ye işlenir:
   - yardımsız doğru + "neden" doğru açıklandı → tamamlandı
   - ipucuyla çözüldü → pekiştirilmeli

Örnek dosyaları değiştirirken `-deneme` ekiyle kopyala (`json-yama-deneme.js`); bu dosyalar git'e girmez.

Biçim: [SABLON.md](../SABLON.md#alıştırma-dosyası-biçimi).

## Alıştırmalar

Önerilen sıra yukarıdan aşağı.

| Alıştırma | Konu | ROADMAP | Tür |
|---|---|---|---|
| [sql-bilenler-icin-programlama.md](sql-bilenler-icin-programlama.md) | SQL'i JavaScript'e çevirmek, `null` tuzağı | 1 | kod |
| [kosul-sirasi.md](kosul-sirasi.md) | Kural sırası, ölü dal; SQL / JS / DAX | 1 | okuma + kod |
| [git-temelleri.md](git-temelleri.md) | Dal, commit, `git status` okumak | 0 | komut |
| [kod-ile-power-bi.md](kod-ile-power-bi.md) | Desktop + betik yarış durumu, fare mi kod mu | 0, 13 | düşünme |
| [pbip-tmdl-pbir.md](pbip-tmdl-pbir.md) | PBIR değer yazımı, TMDL okumak | 0, 2 | okuma |
| [node-json-yama.md](node-json-yama.md) | Yama yazmak, korumayı sınamak | 2, 13 | kod |
| [idempotency.md](idempotency.md) | Tekrar çalıştırılabilirlik; SQL `MERGE` | 5, 13 | okuma + kod |
| [veri-ile-kod-uretmek.md](veri-ile-kod-uretmek.md) | Üretim betiğine tablo ve seçenek eklemek | 13 | kod |
| [powershell-temelleri.md](powershell-temelleri.md) | Parametre okumak, boş dosya koruması, `$LASTEXITCODE` | 13 | okuma + kod |
| [dax-filtre-baglami.md](dax-filtre-baglami.md) | Filtre bağlamını elle hesaplamak, pay yüzdesi | 8 | hesap + kod |
| [parent-child-hiyerarsi.md](parent-child-hiyerarsi.md) | Yolu elle kurmak, yetim hesap, devir bakiyesi | 7, 8 | hesap + kod |
| [erp-proseduru-modele-tasimak.md](erp-proseduru-modele-tasimak.md) | Parametreleri sınıflandırmak, dengesizliği hesaplamak, varsayılan farkını ölçmek | 6, 7, 8 | düşünme + SQL |
| [filtre-mi-yeniden-kurma.md](filtre-mi-yeniden-kurma.md) | İsteği filtre / yeniden kurma diye ayırmak; kökü değiştirmek | 6, 7 | düşünme + kod |
| [coalesce-tip-onceligi.md](coalesce-tip-onceligi.md) | `COALESCE`/`ISNULL` sonuç tipini tahmin | 4 | SQL |
| [deterministik-sahte-veri.md](deterministik-sahte-veri.md) | Tuz seçimi, yeni kural eklemek | 5 | düşünme + SQL |
| [abc-pareto-ve-segment.md](abc-pareto-ve-segment.md) | Sınıfı elle hesaplamak, analiz tarihini değiştirmek | 8 | hesap + DAX |
| [gosterilen-kayit-deseni.md](gosterilen-kayit-deseni.md) | Çoklu seçim, detaya git JSON'u | 8, 9 | DAX + okuma |
| [kur-cevrimi.md](kur-cevrimi.md) | İki yöntemi elle hesaplamak, ters kotasyon | 6, 8 | hesap + kod |
| [tablo-satir-kimligi.md](tablo-satir-kimligi.md) | "Çift kayıt" şikâyetini SQL ile teşhis; kaybolan satırı tahmin | 7 | SQL + kod |
| [power-query-parametre.md](power-query-parametre.md) | Yeni şirket eklemek, şirkete özgü sabit, yaklaşım seçimi | 6 | kod + düşünme |
| [toplam-mutabakati.md](toplam-mutabakati.md) | Değişmezler, doğrulama sorgusu | 11 | düşünme + kod |
| [is-kurali-nerede.md](is-kurali-nerede.md) | Katman seçimi | 10 | düşünme |
| [test-canli-ortamlari.md](test-canli-ortamlari.md) | Kod / yapılandırma, dağıtım sırası | 10 | düşünme |
