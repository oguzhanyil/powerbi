# Git temelleri: bu depoda günlük çalışma

| | |
|---|---|
| Kategori | concepts |
| Seviye | başlangıç |
| Ön koşul | — |
| Kaynak | Bu deponun kendi geçmişi: ZIP ile indirilen klasörden klona, dala ve pull request'e geçiş |
| Doğrulama | Komutlar bu depoda kullanıldı (2026-10-22/23); `core.longpaths` sorunu gerçekten yaşandı ([reviews](../reviews/2026-10-23-proje-bazli-icerik.md)) |

## 1. Öğrenme hedefi

- Depo, klon, commit, branch (dal), push, pull request kavramlarını kendi cümlenle açıklayabileceksin.
- Bir değişikliği dalda yapıp pull request ile `main`'e alma akışını uygulayabileceksin.
- `git diff`'i bir **öğrenme aracı** olarak kullanabileceksin.

## 2. Hangi problemi çözer?

Bu depoda yaşanan gerçek bir durum: proje GitHub'dan **ZIP olarak** indirilmişti. Klasördeki dosyalar doğruydu ama klasör bir git deposu değildi: değişiklik commit edilemiyor, pull ile güncellenemiyor, geçmiş görülemiyordu. Değişikliği GitHub'a göndermek için depo ayrıca klonlanmak zorunda kalındı.

Git'in çözdüğü üç şey:

1. **Geçmiş:** her değişiklik kim, ne zaman, neden yaptı bilgisiyle saklanır; istenirse geri alınır.
2. **Güvenli deneme:** `main`'i bozmadan bir **dalda** çalışılır.
3. **Gözden geçirme:** değişiklik `main`'e girmeden önce pull request'te okunur.

## 3. Temel kavramlar

| Kavram | Anlamı | Bu depoda |
|---|---|---|
| **Depo** (repository) | Dosyalar + bütün geçmişi | `github.com/<kullanıcı>/powerbi` (private) |
| **Klon** | Deponun bilgisayardaki tam kopyası (geçmiş dahil, `.git/` klasörü) | `source\repos\powerbi` |
| **ZIP indirme** | Yalnız dosyalar; geçmiş yok, `.git/` yok | Masaüstündeki `powerbi-main` |
| **Commit** | Değişikliklerin adlandırılmış anlık görüntüsü | `Kadoglu: ... duzeltmeleri` |
| **Dal** (branch) | Ayrı bir çalışma çizgisi; `main`'i etkilemez | `learn-sistemi` |
| **Push** | Yerel commit'leri GitHub'a gönder | |
| **Pull** | GitHub'daki yenilikleri yerele al | |
| **Pull request (PR)** | "Bu dalı main'e almak istiyorum" isteği; fark gözden geçirilir, sonra **merge** edilir | PR #1 |
| `.gitignore` | Git'in görmezden geleceği dosyalar | `*.pbix`, `.pbi/cache.abf` (veri ve önbellek) |

## 4. Adım adım: bir değişikliğin yolculuğu

```mermaid
flowchart LR
  A["git pull<br/>(main güncel)"] --> B["git checkout -b yeni-dal"]
  B --> C["Dosyaları değiştir"]
  C --> D["git status / git diff<br/>(ne değişti?)"]
  D --> E["git add + git commit"]
  E --> F["git push -u origin yeni-dal"]
  F --> G["GitHub'da pull request"]
  G --> H["Gözden geçir → Merge"]
  H --> A
```

```bash
git -c core.longpaths=true clone https://github.com/<kullanıcı>/powerbi   # bir kez
git checkout main && git pull                  # güncel main
git checkout -b kadoglu-yeni-olcu              # yeni dal
# ... dosyaları değiştir ...
git status                                     # hangi dosyalar değişti
git diff                                       # satır satır ne değişti
git add Kadoglu/                               # commit'e girecekleri seç
git commit -m "Kadoglu: yeni olcu"             # kaydet
git push -u origin kadoglu-yeni-olcu           # GitHub'a gönder → PR aç
```

`core.longpaths=true`: Windows varsayılan olarak 260 karakterden uzun dosya yollarını yazamaz. Bu depodaki bazı rapor dosyalarının yolu çok uzun; bu ayar olmadan klon "yarım" kalır (dosyalar silinmiş görünür). Bu sorun bu depoda gerçekten yaşandı.

## 5. `git diff` bir öğrenme aracıdır

Bir ayarın PBIR/TMDL'de nasıl yazıldığını bilmiyorsan:

1. Temiz bir durumdan başla (`git status` boş).
2. Desktop'ta **tek bir** değişiklik yap, kaydet, kapat.
3. `git diff` → değişen satırlar o ayarın tarifidir.
4. O tarifi yama betiğine yaz; Desktop değişikliğini `git checkout -- <dosya>` ile geri al.

Ayrıntı: [Kod ile Power BI raporu, bölüm 9](../../Pavezyum/docs/howdo/05-egitim-kodla-rapor.md).

Projedeki betikler de Git'i kullanır: test kopyasını canlıya aktaran betik, canlı raporda commit edilmemiş değişiklik varsa durur. Böylece aktarım beğenilmezse geri dönülebilir. SQL dağıtım betiği ise hangi commit'in dağıtıldığını veritabanına yazar.

## 6. Örnek girdi ve çıktı

```
$ git status --short
 M README.md
?? learn/
```

`M` = değişti (modified), `??` = git'in henüz tanımadığı yeni dosya (untracked).

## 7. Sık yapılan hatalar

| Hata | Sonuç | Önlem |
|---|---|---|
| ZIP indirip orada çalışmak | Commit/pull yok, değişiklik kaybolabilir | Her zaman `git clone` |
| `main`'de doğrudan çalışmak | Yarım iş herkesin `main`'ine gider | Her iş için dal |
| `git add .` ile körlemesine eklemek | İstenmeyen dosyalar commit'e girer | Önce `git status`, sonra seçerek ekle |
| Şifreyi commit etmek | Silsen de **geçmişte** kalır | Şifre asla dosyada; `.gitignore` |
| Desktop açıkken `git checkout`/`pull` | Desktop kapanınca eski hâli geri yazar | Önce Desktop'ı kapat |

## 8. Doğrulama

- `git status` beklediğin dosyaları mı gösteriyor?
- `git diff --stat` kaç dosya, kaç satır değişti? Beklediğinle uyumlu mu?
- Push sonrası GitHub'da dal ve commit görünüyor mu?

## 9. Alıştırma

[exercises/git-temelleri.md](../exercises/git-temelleri.md)

## 10. İlgili konular

- [kod-ile-power-bi-is-akisi.md](../architecture/kod-ile-power-bi-is-akisi.md)
- [test-canli-ortamlari.md](../architecture/test-canli-ortamlari.md)
