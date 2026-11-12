# Alıştırma: Deterministik sahte veri

Ders: [sql/deterministik-sahte-veri.md](../sql/deterministik-sahte-veri.md)

## Alıştırma 1 — Aynı tuz

**Problem:** Örnekte adet için `A1-`, tarih için `A2-`, konu için `A3-` tuzları kullanılıyor. Biri tarih ve konu için **aynı** sayıyı (`r2`) kullansaydı ve konu kuralı `r2 % 2` olsaydı ne olurdu? Tarih kuralı `1 + r2 % 14`.

**Beklenen çıktı:** Tarih ile konu arasında ortaya çıkacak gizli ilişkiyi bir cümleyle anlat.

<details><summary>İpucu 1</summary>
`r2` çiftse `r2 % 14` de çift midir?
</details>

Tam çözüm: [cozumler/deterministik-sahte-veri.md](cozumler/deterministik-sahte-veri.md#alistirma-1)

## Alıştırma 2 — Öncelik kolonu ekle

**Problem:** Aramalara bir `Oncelik` kolonu ekle: yaklaşık %20'si `Yüksek`, kalanı `Normal`. Öncelik konudan ve tarihten bağımsız olmalı. Betik iki kez çalıştırıldığında aynı sonucu vermeli. Örneğin `-deneme` kopyasında çalış (LocalDB, yalnız geçici tablo).

**Beklenen çıktı:** Eklenen SQL parçası ve iki çalıştırmanın aynı özeti.

<details><summary>Çözüm yaklaşımı</summary>
Yeni bir tuzla yeni bir sayı (`r4`) üret; `r4 % 5 = 0` yaklaşık beşte bir.
</details>

Tam çözüm: [cozumler/deterministik-sahte-veri.md](cozumler/deterministik-sahte-veri.md#alistirma-2)
