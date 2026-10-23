# Ders şablonu

Her ders bu yapıyı izler. Küçük konularda bölümler kısaltılabilir veya birleştirilebilir; **1, 3, 5 ve 9 her derste bulunur.**

Kopyalayıp yeni dosyaya yapıştır; `<...>` alanlarını doldur.

---

```markdown
# <Konunun adı>

| | |
|---|---|
| Kategori | concepts / programming / sql / power-bi / architecture / debugging |
| Seviye | başlangıç / orta / ileri |
| Ön koşul | <ROADMAP konu no ve/veya ders bağlantıları> |
| Kaynak | <genel ifade: "bir satış kâr/zarar raporundaki SMM dağıtımı"; firma adı yok> |
| Doğrulama | doğrulandı (<reviews/ kaydı>) / doğrulanmadı |

## 1. Öğrenme hedefi
Bu dersin sonunda <...> yapabileceksin. (Ölçülebilir: "açıklayabileceksin", "yazabileceksin", "hatayı bulabileceksin".)

## 2. Hangi problemi çözer?
Gerçek hayatta bu konu olmadan ne ters gider?

## 3. Temel kavramlar
Kısa tanımlar. Her yeni terim ilk geçtiği yerde açıklanır.

## 4. Adım adım çalışma mantığı
Girdi → işlem → verinin değişimi → çıktı.

## 5. Açıklamalı örnek
Uydurma veriyle, çalıştırılabilir. Satır satır açıklama.

## 6. Örnek girdi ve çıktı
Tablo hâlinde.

## 7. Sık yapılan hatalar
Hatalı kod → ne olur → neden olur → düzeltilmiş hâli.

## 8. Doğrulama
Bu kodun doğru çalıştığını nasıl kontrol edersin?

## 9. Alıştırma
Problem ve beklenti burada; çözüm `exercises/cozumler/` altında.

## 10. İlgili konular
Diğer derslere bağlantılar.
```

---

## Alıştırma dosyası biçimi

Alıştırma `exercises/<konu>.md`, çözümü `exercises/cozumler/<konu>.md`. Alıştırma dosyasında çözüm **olmaz**; ipuçları katlanır bölümlerde durur:

```markdown
## Alıştırma 1 — <kısa ad>

**Problem:** <...>
**Beklenen çıktı:** <...>

<details><summary>İpucu 1</summary>
...
</details>

<details><summary>Çözüm yaklaşımı</summary>
...
</details>

Tam çözüm: [cozumler/<konu>.md](cozumler/<konu>.md#alistirma-1)
```
