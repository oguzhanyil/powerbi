# reviews — İnceleme ve kalite kontrol kayıtları

`learn/` içeriği eklendiğinde veya değiştiğinde iki şey kontrol edilir ve buraya kaydedilir:

1. **Doğruluk:** Dersteki teknik iddialar nasıl doğrulandı? (örnek çalıştırıldı mı, DAX sorgusu çalıştı mı, kaynak belge var mı)
2. **Gizlilik:** İçerikte firma verisi kalmış mı?

Kayıt dosyası: `YYYY-AA-GG-<kisa-konu>.md`.

## Kayıt biçimi

```markdown
# <tarih> — <ne incelendi>

| Dosya | Doğruluk | Yöntem | Sonuç |
|---|---|---|---|
| power-bi/<ders>.md | doğrulandı / kısmen / doğrulanmadı | <örnek çalıştırıldı, sorgu sonucu…> | <not> |

## Gizlilik taraması
Komut, bulgu sayısı, bulunanların nasıl temizlendiği.

## Açık kalanlar
Doğrulanamayan iddialar ve nedeni.
```

## Gizlilik taraması

Depo kökünden çalıştırılır (Git Bash). Firma adları depodaki firma klasörlerinden otomatik alınır, böylece listesi buraya yazılmaz:

```bash
firmalar=$(ls -d */ | tr -d / | grep -v '^learn$' | paste -sd'|')
grep -rniE "$firmalar" learn/                                  # firma adları
grep -rnE '\b[0-9]{1,3}(\.[0-9]{1,3}){3}\b' learn/             # IP adresleri
grep -rniE 'password|pwd=|şifre:|serv(er)?node|data source=' learn/   # bağlantı bilgisi
```

Not: Bu klasördeki kayıtlar ve bu README tarama desenlerini içerdiği için kendi bulgularını çıkarabilir; bulgular tek tek gözden geçirilir.

## Kayıtlar

| Tarih | Kayıt |
|---|---|
| 2026-10-23 | [Kurulum](2026-10-23-kurulum.md) |
| 2026-10-23 | [Proje bazlı ilk içerik](2026-10-23-proje-bazli-icerik.md): 13 ders, 7 örnek, 13 alıştırma seti, 3 rota |
| 2026-10-26 | [Parent-child hiyerarşi](2026-10-26-parent-child-hiyerarsi.md): 1 ders, 1 örnek, 1 alıştırma seti, 1 rota |
| 2026-10-30 | [Kadoğlu teknik düzeltmeler ve şirket parametresi](2026-10-30-kadoglu-sirket-parametresi.md): 1 ders, 1 örnek, 1 alıştırma seti; rota güncellendi |
| 2026-11-10 | [Git LFS ve sonradan eklenen kural](2026-11-10-git-lfs.md): ders bölümü, 1 örnek, 1 alıştırma |
| 2026-11-12 | [Muhatap analizi, kur çevrimi, deterministik sahte veri](2026-11-11-muhatap-kur-abc.md): 4 ders, 4 örnek, 4 alıştırma seti, 1 rota |
| 2026-11-12 | [ERP rapor prosedürünü modele taşımak](2026-11-12-erp-proseduru-modele-tasimak.md): 1 ders, 1 örnek, 1 alıştırma seti; kur dersine §11 eklendi |
