# Çözümler: Git temelleri

Önce kendin dene: [../git-temelleri.md](../git-temelleri.md)

## Alıştırma 1

```bash
git checkout main && git pull            # emin olmak için
git checkout -b kadoglu-yeni-olcu        # 1
git diff                                  # 3 (tümü) — ya da: git diff -- Kadoglu/
git add Kadoglu/                          # 4: yalnız bu klasör
git commit -m "Kadoglu: yeni olcu"        # 4
git push -u origin kadoglu-yeni-olcu      # 5 — sonra GitHub'da pull request
```

`-u` (upstream): dalı GitHub'daki karşılığına bağlar; sonraki push'larda yalnız `git push` yeterli.

## Alıştırma 2

| Satır | Anlamı |
|---|---|
| ` M …/fatura.tmdl` | Değişmiş (ölçü burada, beklenen) |
| ` M …/page.json` | Değişmiş: **neden?** Ölçü eklemek sayfa dosyasını değiştirmemeli. Muhtemelen Desktop kaydederken bir şey değiştirdi (aktif sayfa, filtre…). İncele. |
| `?? Kadoglu/yeni-yama.js` | Git'in tanımadığı yeni dosya |
| ` D README.md` | **Silinmiş!** Endişelendirmesi gereken satır bu. |

`git add .` her şeyi ekler: silinmiş README dahil. Commit edilirse README depodan da silinir. Doğrusu önce `git diff`'e bakıp yalnız istenenleri eklemek; README için `git checkout -- README.md` ile geri getirmek.

## Alıştırma 3

Beklenen fark (karta gölge):

```json
"dropShadow": [ { "properties": { "show": { "expr": { "Literal": { "Value": "true" } } } } } ]
```

`visualContainerObjects` içine eklenir: gölge görselin **kabuğuna** ait bir ayar, içeriğine değil. Desktop başka ayarlar da ekleyebilir (ör. gölge rengi, açısı); `git diff` bunları da gösterir. Yamaya yalnız gerekeni almak senin kararın.

## Alıştırma 4

1. **Anlamı:** `cache.abf` normal git nesnesi olarak commit'e girmiş. Ya `.gitattributes` kuralı yoktu ya da dosya kuraldan önce hazırlık alanına alınmıştı. Push edilirse 100 MB üstünde GitHub reddeder. Altındaysa müşteri verisinin tam kopyası kalıcı olarak geçmişe girer.
2. **Düzeltme:**

   ```bash
   git reset --soft HEAD~1                  # son commit'i geri al; değişiklikler hazırlık alanında kalır
   git rm --cached <yol>/.pbi/cache.abf     # dosyayı hazırlıktan çıkar (diskteki dosya silinmez)
   # .gitattributes içinde kural yoksa ekle:
   #   **/.pbi/cache.abf filter=lfs diff=lfs merge=lfs -text
   git add .gitattributes <yol>/.pbi/cache.abf   # kural artık uygulanır
   git lfs ls-files                         # cache.abf listelenmeli
   git commit -m "..."
   ```

   Neden `rm --cached`? `reset --soft` sonrası dosya hazırlıkta hâlâ **LFS'siz** biçimiyle durur. Kuralın uygulanması için dosyanın yeniden `git add` edilmesi gerekir.
3. **Push'tan sonra:** Hatalı commit artık GitHub'da ve başkaları onu çekmiş olabilir. Yerelde geri almak GitHub'daki kopyayı silmez. Geçmişi değiştirmek için `git lfs migrate import` ile yeniden yazmak, force push yapmak ve herkesin yeniden klonlaması gerekir. Veri zaten dışarı çıktığı için gizlilik açısından da geri dönüşü yoktur.

Doğrulandı: [examples/git-lfs-sonradan-kural.ps1](../../examples/git-lfs-sonradan-kural.ps1) Senaryo B aynı adımları çalıştırır, son satır `True` verir.
