# İnceleme: tablo görselinde satır kimliği (2026-10-27)

**Yeni içerik:** [power-bi/tablo-satir-kimligi.md](../power-bi/tablo-satir-kimligi.md), [examples/tablo-satir-kimligi.js](../examples/tablo-satir-kimligi.js), [exercises/tablo-satir-kimligi.md](../exercises/tablo-satir-kimligi.md) + çözüm, [projects/yonetici-panosu.md §7](../projects/yonetici-panosu.md).

## Teknik iddialar ve doğrulama

| İddia | Nasıl doğrulandı |
|---|---|
| Şikâyet edilen "çoklama" gerçek çift kayıt değildi | Kaynak view'da `GROUP BY emir, kalem HAVING COUNT(*) > 1` iki veritabanında da boş döndü; aynı kalem farklı emirlerde bulundu |
| Kimlik kolonu yokken farklı kayıtlar aynı görünür | Gerçek raporda kullanıcı gözlemi + JS örneği çıktısı |
| Görünen kolonları birebir aynı satırlar tek satıra birleşir | JS örneğinde (taklit) gösterildi. Power BI tablo görselinin özetlenmeyen kolonlarla gruplaması bilinen davranış; **bu oturumda Desktop'ta ayrıca denenmedi** |
| JS örneği | `node learn/examples/tablo-satir-kimligi.js` çalıştırıldı, çıktı derste anlatılanla aynı |
| Alıştırma 2 çözümü (3 / 5 satır) | Kopyası değiştirilerek çalıştırıldı; sonuç 3 ve 5 |
| SQL parçaları | Derste genel tablo adlarıyla yazıldı; çalıştırılmadı (gerçek karşılığı projede çalıştırıldı) |

## Gizlilik taraması

Firma, müşteri, tedarikçi adı; kalem kodu; sunucu / veritabanı adı; tutar: **yok**. Örnek veri uydurma (`B-10`, `B-20`, emir 501-504). Depo içi dosya bağlantıları firma klasör adını içeriyor (kurala uygun istisna).
