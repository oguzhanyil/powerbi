# learn — Ortak Öğrenme Kütüphanesi

Bu klasör, depodaki firma projelerinde yapılan çalışmalardan çıkan **genel ve tekrar kullanılabilir** yazılım bilgisini toplar: programlama, SQL, Power BI (M, DAX, modelleme), mimari ve hata ayıklama.

Amaç yalnızca çalışan rapor üretmek değil; kodun nasıl çalıştığını anlamak, kararların nedenini açıklayabilmek ve benzer problemleri kendi başına çözebilmektir.

## Nasıl kullanılır?

| Dosya | Ne işe yarar |
|---|---|
| [ROADMAP.md](ROADMAP.md) | Konuların sırası ve ön koşulları. "Sırada ne var?" sorusunun cevabı. |
| [PROGRESS.md](PROGRESS.md) | Neyi gerçekten öğrendiğin — yalnızca çözdüğün alıştırmalara ve gösterdiğin anlayışa göre. |
| [SABLON.md](SABLON.md) | Her dersin izlediği yapı. |

Asistanla çalışırken şöyle isteyebilirsin:

- "**ROADMAP'teki sıradaki konuyu anlat**" → ders dosyası yazılır veya mevcut ders üzerinden anlatılır, alıştırma verilir.
- "**Bu kodu satır satır açıkla**" → gerçek kod üzerinden anlatım; genellenebilen kısım `learn/`'e eklenir.
- "**Alıştırma ver**" / "**Çözümümü kontrol et**" → `exercises/` altından alıştırma; çözümün değerlendirilip `PROGRESS.md` güncellenir.
- "**İpucu ver**" → önce ipucu, sonra çözüm yaklaşımı, en son tam çözüm.

## Nereden başlamalı?

1. [architecture/kod-ile-power-bi-is-akisi.md](architecture/kod-ile-power-bi-is-akisi.md): bu depoda Power BI'ın neden ve nasıl **kodla** yapıldığı (büyük resim).
2. [programming/sql-bilenler-icin-programlama.md](programming/sql-bilenler-icin-programlama.md): bildiğin SQL'den programlamaya köprü.
3. [ROADMAP.md](ROADMAP.md)'deki "Önerilen yol" sırasıyla devam.
4. Her dersten sonra [projects/](projects/README.md) altındaki rotada aynı kavramı **gerçek projede** bul.

## Klasörler

| Klasör | İçerik |
|---|---|
| [projects/](projects/README.md) | **Proje bazlı rotalar**: her projenin mimarisi, dosya haritası, kodu okuma sırası ve ilgili dersler |
| [concepts/](concepts/README.md) | Dilden bağımsız genel kavramlar (veri türleri, idempotency, ortamlar…) |
| [programming/](programming/README.md) | Programlama temelleri: JavaScript (Node.js) ve PowerShell |
| [sql/](sql/README.md) | SQL, ilişkisel veri, veri tabanı nesneleri, SQL lehçeleri |
| [power-bi/](power-bi/README.md) | Power Query (M), DAX, veri modelleme, PBIP/TMDL/PBIR |
| [architecture/](architecture/README.md) | Tasarım kararları, katmanlar, ortamlar, dağıtım |
| [debugging/](debugging/README.md) | Hata nedenleri, teşhis yöntemleri, doğrulama |
| [examples/](examples/README.md) | Bağımsız, çalıştırılabilir, açıklamalı örnekler |
| [exercises/](exercises/README.md) | Alıştırmalar; çözümler ayrı: [exercises/cozumler/](exercises/cozumler/README.md) |
| [reviews/](reviews/README.md) | İçeriklerin doğruluk ve gizlilik kontrol kayıtları |

## Kurallar

1. **Firma verisi yok.** Firma, marka, müşteri, personel adı; tutar; IP, sunucu, veritabanı adı; müşteri/kalem/hesap kodu; şifre ve firma kodunun birebir kopyası buraya girmez. Örnekler uydurma veriyle yazılır. Kaynak gerekiyorsa genel ifade kullanılır ("bir satış kâr/zarar raporundan"). İstisna: depo içindeki bir dosyaya bağlantı verirken dosya yolu firma klasörünü içerebilir.
2. **Bir kavram, bir ders.** Aynı konu farklı projelerde geçiyorsa yeni ders açılmaz, mevcut ders geliştirilir. Farklı yaklaşımlar varsa farkları ve kullanım koşulları anlatılır.
3. **Genel ve firmaya özgü ayrı.** Genel bilgi `learn/`'de; firmanın iş kuralı kendi klasöründe kalır.
4. **Kanıtsız ilerleme yok.** Bir ders dosyasının var olması o konunun öğrenildiği anlamına gelmez.
5. **Doğrulanmamış bilgi işaretlenir.** Her dersin başında doğrulama durumu yazar; kontroller `reviews/`'a kaydedilir.

## Depodaki diğer eğitim içerikleri

Firma klasörlerindeki eğitim dokümanları yerinde kalır; burada yalnızca bağlantısı verilir:

- [Kod ile Power BI raporu (JavaScript temelleri, JSON, PBIP üretimi)](../Pavezyum/docs/howdo/05-egitim-kodla-rapor.md) — örnek betik: `Pavezyum/egitim/ornek-rapor.js`. ROADMAP'te konu 1 ve 2'nin kaynağıdır.
