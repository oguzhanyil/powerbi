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
