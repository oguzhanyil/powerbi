# Kod ile Power BI: bu depodaki çalışma akışı

| | |
|---|---|
| Kategori | architecture |
| Seviye | başlangıç |
| Ön koşul | ROADMAP 0 (Git'e giriş yeterli) |
| Kaynak | Depodaki tüm PBIP projeleri; özellikle SQL katmanlı üretim takip raporu ve yönetici panosu |
| Doğrulama | Akış depodaki betiklerden çıkarıldı; adımların her biri projede kullanılıyor. Örnek betikler çalıştırıldı ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)). |

## 1. Öğrenme hedefi

Bu dersin sonunda:

- Bu depoda raporların neden **fare ile değil kod ile** değiştirildiğini açıklayabileceksin.
- "Üretim betiği", "yama betiği", "Desktop'ın kaydettiği hâl" kavramlarını ayırt edebileceksin.
- Bir değişikliğin hangi adımlardan geçtiğini (betik → Desktop → git) sırayla anlatabileceksin.

## 2. Hangi problemi çözer?

Power BI Desktop'ta fareyle çalışmanın üç zayıf yanı var:

| Problem | Örnek | Kod ile |
|---|---|---|
| **Tekrarlanamaz** | 5 sayfadaki 25 kartın yazı tipini değiştirmek = 25 kez tıklamak | Bir fonksiyonda tek satır, 25 kart birden |
| **İzlenemez** | "Bu ölçü dün neden değişti, kim değiştirdi?" | `git log` / `git diff` satır satır gösterir |
| **Gözden geçirilemez** | Değişikliği başkasına göstermek için ekran görüntüsü | Pull request'te fark okunur, onaylanır |

Bunun mümkün olmasının nedeni **PBIP** biçimi: rapor tek bir ikili (binary) `.pbix` dosyası yerine **okunabilir metin dosyaları** olarak saklanır. Metin dosyası olan her şey kodla üretilebilir, değiştirilebilir ve Git'le izlenebilir.

## 3. Temel kavramlar

| Kavram | Anlamı |
|---|---|
| **PBIP** | Power BI proje biçimi. `<ad>.pbip` + `<ad>.SemanticModel/` (model) + `<ad>.Report/` (rapor) klasörleri. Ayrıntı: [pbip-tmdl-pbir.md](../power-bi/pbip-tmdl-pbir.md) |
| **Üretim betiği** (generator) | Raporu **sıfırdan** yazan program. Bir kez, ilk iskelet için çalışır. |
| **Yama betiği** (patch) | **Var olan** dosyada yalnız belirli bir şeyi değiştiren program. Tekrar çalıştırılabilir olmalı. |
| **Desktop'ın kaydettiği hâl** | Desktop dosyayı açıp kaydedince kendi biçimiyle yeniden yazar (ek ayarlar, sıralama). Bu depoda **kaynak gerçek budur**. |
| **`.pbi/` klasörü** | Desktop'ın yerel önbelleği (veri dahil). Git'e girmez. |

## 4. Adım adım akış

```mermaid
flowchart TD
  A["1. Üretim betiği<br/>(ilk iskelet, bir kez)"] --> B["2. Desktop'ta aç → Kaydet<br/>Artık kaynak bu hâl"]
  B --> C{"Değişiklik lazım"}
  C -->|"Tekrarlanacak / toplu / kesin"| D["3a. Yama betiği yaz<br/>(Desktop KAPALI)"]
  C -->|"Nasıl yazıldığını bilmiyorum"| E["3b. Desktop'ta bir kez elle yap<br/>git diff ile tarifini öğren"]
  E --> D
  D --> F["4. node tools/patch-x.js"]
  F --> G["5. Desktop'ta aç: hata var mı, görünüm doğru mu?"]
  G -->|Hata| D
  G -->|Doğru| H["6. git diff → commit → pull request"]
```

1. **Üretim betiği** model (TMDL) ve rapor (PBIR) dosyalarını yazar. Projede: PowerShell ile `Gen-PowerBI.ps1`, Node.js ile `Gen-YoneticiPanosu.js`.
2. Rapor **Desktop'ta açılıp kaydedilir.** Desktop dosyaları kendi biçimiyle yeniden yazar. Bundan sonra üretim betiği **bir daha çalıştırılmaz**: çalışırsa Desktop'ta yapılan biçim ayarlarını ezer. Bu yüzden yönetici panosunun üretim betiği, rapor zaten varsa durur; üzerine yazmak için açıkça `--force` ister.
3. Sonraki her değişiklik bir **yama betiği**dir: dosyayı okur, yalnız ilgili yeri değiştirir, geri yazar. Yama betikleri **tekrar çalıştırılabilir** yazılır ([idempotency.md](../concepts/idempotency.md)).
   - Bir ayarın dosyada nasıl yazıldığını bilmiyorsan tahmin etme: Desktop'ta bir kez elle yap, kaydet, `git diff` ile hangi satırların değiştiğine bak. Bu yöntem mevcut eğitim dokümanında anlatılıyor: [Kod ile Power BI raporu, bölüm 9](../../Pavezyum/docs/howdo/05-egitim-kodla-rapor.md).
4. Yama **Desktop kapalıyken** çalıştırılır.
5. Desktop'ta açılıp kontrol edilir.
6. `git diff` ile ne değiştiği okunur, commit edilir.

### Altın kural: Desktop açıkken dosyaya dokunma

Desktop raporu açarken dosyaları hafızaya okur; **kapanırken hafızadaki hâli diske yazar**. Desktop açıkken bir betik dosyayı değiştirirse, Desktop kapanınca betiğin yaptığı değişiklik **sessizce silinir**. Buna yarış durumu (race condition) denir: iki yazar aynı dosyaya yazıyor, son yazan kazanıyor.

Projedeki PowerShell betikleri bu yüzden işe başlamadan kontrol eder:

```powershell
if (Get-Process PBIDesktop -ErrorAction SilentlyContinue) {
    throw 'Power BI Desktop acik. Kapatmadan dosya yazilmaz.'
}
```

`Get-Process PBIDesktop` çalışan Desktop'ı arar; bulursa `throw` betiği durdurur. Önlemi insanın hatırlamasına bırakmak yerine koda koymak, iyi yazılımın temel alışkanlıklarından biridir.

## 5. Açıklamalı örnek

Bu akışın iki çekirdek parçası çalıştırılabilir örnek olarak var:

| Adım | Örnek | Ders |
|---|---|---|
| Üretim betiği | `node learn/examples/tmdl-uret.js` | [veri-ile-kod-uretmek.md](../programming/veri-ile-kod-uretmek.md) |
| Yama betiği | `node learn/examples/json-yama.js` | [node-json-oku-degistir-yaz.md](../programming/node-json-oku-degistir-yaz.md) |

## 6. Projelerde nerede?

| Rol | Dosya | Dil |
|---|---|---|
| Model + rapor üretimi (ilk iskelet) | [Gen-PowerBI.ps1](../../Pavezyum/tools/Gen-PowerBI.ps1) | PowerShell |
| Model + rapor üretimi (ilk iskelet) | [Gen-YoneticiPanosu.js](../../Pavezyum/tools/Gen-YoneticiPanosu.js) | Node.js |
| SQL fonksiyonu üretimi (tekrarlı kolonlar) | [Gen-FnPartiZinciri.ps1](../../Pavezyum/tools/Gen-FnPartiZinciri.ps1) | PowerShell → SQL |
| Yamalar (13 adet) | [tools/patch-*.js](../../Pavezyum/tools/) | Node.js |
| Test kopyası ↔ canlı | [Test-Kopya.ps1](../../Pavezyum/tools/Test-Kopya.ps1) | PowerShell |
| SQL dağıtımı | [Deploy-Sql.ps1](../../Pavezyum/deploy/Deploy-Sql.ps1) | PowerShell |

Satış kâr/zarar raporu henüz yama betiği kullanmıyor; değişiklikleri doğrudan TMDL dosyasında yapıldı. Aynı akış oraya da uygulanabilir.

## 7. Sık yapılan hatalar

| Hata | Ne olur | Önlem |
|---|---|---|
| Desktop açıkken betik çalıştırmak | Desktop kapanınca değişiklik kaybolur | Betik başında `Get-Process PBIDesktop` kontrolü |
| Üretim betiğini rapor oluştuktan sonra yeniden çalıştırmak | Desktop'ta yapılan ayarlar ezilir | "Zaten varsa dur" kontrolü + `--force` |
| Yamanın "bulamadım" durumunu yok saymak | Yama yanlış yere yazar veya hiçbir şey yapmaz ama "ok" der | Beklenen metin yoksa `throw` ([idempotency.md](../concepts/idempotency.md#korumalar)) |
| Başka bir nesneden `lineageTag` kopyalamak | Desktop iki nesneyi aynı sanır | Her yeni nesneye `randomUUID()` |

## 8. Doğrulama

1. Desktop'ta açılış hatasız mı? (TMDL/PBIR söz dizimi hatası açılışta görünür.)
2. `git diff` yalnız beklediğin satırları mı gösteriyor?
3. Hesap değiştiyse: toplamlar değişiklik öncesiyle aynı mı? ([toplam-mutabakati.md](../debugging/toplam-mutabakati.md))

## 9. Alıştırma

[exercises/kod-ile-power-bi.md](../exercises/kod-ile-power-bi.md)

## 10. İlgili konular

- [pbip-tmdl-pbir.md](../power-bi/pbip-tmdl-pbir.md): dosyaların içi
- [node-json-oku-degistir-yaz.md](../programming/node-json-oku-degistir-yaz.md): yama yazmak
- [veri-ile-kod-uretmek.md](../programming/veri-ile-kod-uretmek.md): üretim betiği yazmak
- [test-canli-ortamlari.md](test-canli-ortamlari.md): test kopyasında geliştirip canlıya aktarmak
