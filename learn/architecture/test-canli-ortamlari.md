# Test ve canlı ortamları, yapılandırma

| | |
|---|---|
| Kategori | architecture |
| Seviye | orta |
| Ön koşul | [powershell-temelleri.md](../programming/powershell-temelleri.md), [git-temelleri.md](../concepts/git-temelleri.md) |
| Kaynak | SQL katmanlı üretim takip raporu ve yönetici panosunun test kopyası düzeni |
| Doğrulama | Akış projedeki betiklerden (test kopyası, dağıtım) çıkarıldı; betikler bu derste çalıştırılmadı |

## 1. Öğrenme hedefi

- Neden ayrı bir test ortamı gerektiğini açıklayabileceksin.
- "Kod" ile "yapılandırma"yı ayırt edebileceksin: hangisi ortamdan ortama değişir?
- Test kopyasında geliştirip canlıya aktarma akışını anlatabileceksin.

## 2. Hangi problemi çözer?

Canlı rapor her gün kullanılıyor. Doğrudan canlıda geliştirmek demek, yarım kalmış ya da hatalı bir değişikliği kullanıcıların görmesi demek. SQL tarafında ise yanlış bir `ALTER` canlı veritabanında rapor sorgularını kırabilir.

Çözüm: **aynı kodu** iki ayrı yere bağlamak:

| | Test | Canlı |
|---|---|---|
| Veritabanı | Test şirket veritabanı | Gerçek şirket veritabanı |
| Rapor | `test/<rapor>_TEST.pbip` | `<rapor>.pbip` |
| Kim kullanır | Geliştirici | Kullanıcılar |

## 3. Temel kavram: kod ile yapılandırma

**Kod**, her ortamda aynı olan şeydir: ölçüler, görseller, SQL view'ları.
**Yapılandırma**, ortamdan ortama değişen şeydir: sunucu adı, veritabanı adı, kullanıcı.

İyi tasarımda yapılandırma kodun içine gömülmez, **tek bir yerde** durur:

| Yapılandırma | Nerede |
|---|---|
| Rapor hangi veritabanına bağlı | Power Query parametreleri `SqlServer`, `SqlDatabase` (`expressions.tmdl`) |
| Dağıtım hangi ortama | `deploy/environments.json` |
| Şifre | **Hiçbir dosyada değil.** Ortam değişkeni veya çalışırken sorulur. |

Bu sayede test kopyası ile canlı rapor arasındaki **tek fark** veritabanı adıdır. Test kopyası betiği tam olarak bunu yapar: dosyaları kopyalar ve metin dosyalarında veritabanı adını değiştirir.

Karşı örnek: bağlantı bilgisi sorgunun içine gömülü bir raporda (ör. `Odbc.Query("…SERVERNODE=<ip>…", "SELECT … FROM <şema>.TABLO")`) test kopyası yapmak için sorgunun içindeki metni tek tek değiştirmek gerekir. Bu yüzden parametre kullanmak, ortam ayrımının ön koşuludur.

## 4. Adım adım akış

```mermaid
flowchart LR
  C["Canlı rapor<br/>(git'te temiz)"] -- "Test-Kopya -Islem Olustur" --> T["Test kopyası<br/>(test veritabanı)"]
  T --> D["Desktop'ta geliştir, dene"]
  D --> S{"SQL değişti mi?"}
  S -- Evet --> ST["Deploy-Sql -Env test"]
  ST --> D
  S -- Hayır --> A
  D --> A["Test-Kopya -Islem CanliyaAktar"]
  A --> K["Desktop'ta kontrol → commit"]
  K --> SC{"SQL değişti mi?"}
  SC -- Evet --> SD["Deploy-Sql -Env canlı"]
  SC -- Hayır --> Y["Yayımla"]
  SD --> Y
```

Betikteki korumalar:

- **Test kopyası zaten varsa** üzerine yazmaz (`-Force` ister). Test'teki aktarılmamış geliştirme kaybolmasın.
- **Canlıya aktarmadan önce** canlı raporda commit edilmemiş değişiklik varsa durur. Aktarım beğenilmezse `git` ile geri dönülebilsin.
- `.pbi/` (önbellek, veri) ve `.platform` (kimlik) **kopyalanmaz**. Her rapor kendi kimliğini ve verisini korur.

## 5. Açıklamalı örnek

Ortam seçimi ve canlı onayı: [examples/ornek-dagitim.ps1](../examples/ornek-dagitim.ps1) ([powershell-temelleri.md](../programming/powershell-temelleri.md#5-açıklamalı-örnek)).

Test kopyası betiğinin özü, metin dosyalarında bir değeri diğeriyle değiştirmek:

```powershell
$t = [IO.File]::ReadAllText($dosya, $utf8)
$y = $t.Replace($eskiDb, $yeniDb)
if ($y -ne $t) { [IO.File]::WriteAllText($dosya, $y, $utf8) }   # yalnız değiştiyse yaz
```

`if ($y -ne $t)`: dosya değişmediyse yazma. Gereksiz yazma, git'te gereksiz fark ve Desktop'ta gereksiz yeniden yükleme demektir.

## 6. Örnek girdi ve çıktı

| Girdi | Çıktı |
|---|---|
| `expressions.tmdl` içinde `SqlDatabase = "<canlı DB>"` | Test kopyasında `SqlDatabase = "<test DB>"` |
| `Rapor.SemanticModel` klasörü | `Rapor_TEST.SemanticModel` klasörü; `.pbip` içindeki yol da güncellenir |

## 7. Sık yapılan hatalar

| Hata | Sonuç |
|---|---|
| Test kopyasında geliştirip SQL'i test ortamına dağıtmayı unutmak | Rapor yeni kolonu bulamaz |
| Canlıya aktarıp SQL'i canlıya dağıtmayı unutmak | Canlı rapor yenilemede hata verir |
| Bağlantı bilgisini sorguya gömmek | Ortam değiştirmek için kodu düzenlemek gerekir; unutulan bir yer canlıya bağlı kalır |
| Şifreyi `environments.json`'a yazmak | Git geçmişine girer |

## 8. Doğrulama

- Test kopyası açılınca hangi veritabanına bağlı? (Desktop → Dönüştür → Parametreler; ya da raporun alt bilgisindeki veritabanı adı.)
- Canlıya aktarım sonrası `git diff --stat` yalnız beklenen dosyaları mı gösteriyor?

## 9. Alıştırma

[exercises/test-canli-ortamlari.md](../exercises/test-canli-ortamlari.md)

## 10. İlgili konular

- [is-kurali-nerede.md](is-kurali-nerede.md)
- [idempotency.md](../concepts/idempotency.md)
- Proje betikleri: [Test-Kopya.ps1](../../Pavezyum/tools/Test-Kopya.ps1), [Deploy-Sql.ps1](../../Pavezyum/deploy/Deploy-Sql.ps1)
