# Çözümler: Power Query parametresi

Önce kendin dene: [../power-query-parametre.md](../power-query-parametre.md)

## Alıştırma 1

**Tek yer:** `const IZINLI = ['FIRMA_A', 'FIRMA_B', 'FIRMA_D'];`

Çıktı (çalıştırılarak doğrulandı): `SELECT T0."DocDate", T1."LineTotal" FROM "FIRMA_D".OINV T0 JOIN "FIRMA_D".INV1 T1 ON …`

Gerçek raporda da durum aynı. İzinli liste `SirketSema` sorgusunda **tek yerde** durur. Parametrenin açılır listesi (`meta [List={…}]`) ikinci bir yerdir: o da güncellenmeli, yoksa arayüzde yeni şirket seçilemez. İkisini tek kaynağa indirmenin yolu, parametrenin listesini bir sorgudan beslemek (Desktop'ta *Önerilen değerler → Sorgu*). Bu projede basit tutmak için iki yerde yazıldı.

## Alıştırma 2

Müşteri kodu **şirkete özgüdür**. İkinci şirkette aynı kod ya hiç yoktur (satır etkisiz kalır, sorun yok) ya da **başka bir müşteriye** aittir. O zaman o müşterinin bütün satışları rapordan sessizce düşer: hata yok, rakam eksik.

Önce öğrenilmesi gereken: bu müşteri neden hariç tutuluyor (ör. grup içi satış) ve ikinci şirkette karşılığı var mı? Bu bir **iş kuralı**; muhasebeden ya da rapor sahibinden öğrenilir.

Çözüm seçenekleri:

1. **Şirkete göre koşul:** SQL'e de bir yer tutucu: `AND T0."CardCode" NOT IN ({HARIC})`. Değerini şirkete göre seçen bir M kaydı: `[SIRKET_A = "'K1'", SIRKET_B = "'K9'"]`. Kural kodda kalır ama şirkete göre ayrılır.
2. **Veriden:** Hariç tutulacak müşteriler ERP'de bir alanla işaretlenir (ör. "grup içi" kullanıcı alanı), sorgu bu alana bakar. Kod şirketten bağımsız olur; yeni müşteri için kod değişmez. Daha sağlam ama ERP tarafında iş gerektirir.

## Alıştırma 3

**Karşılamaz.** Parametreli modelde bir anda tek şirketin verisi vardır.

Gerekecek değişiklik: iki şirketin sorgusunu `UNION ALL` ile birleştirip her satıra bir `Firma` kolonu eklemek. Matriste `Firma` sütun olarak kullanılır.

Bedeli:
- Model iki katına çıkar.
- Şirkete özgü her kural (müşteri hariç tutma, ürün grubu kodları, maliyet hesabı) `Firma` kolonuna göre ayrılmalı.
- **Maliyet dağıtım oranı şirket başına hesaplanmalı.** Bir şirketin 620 farkı öbür şirketin satışlarına dağıtılmamalı. Bu, [dax-filtre-baglami.md](../../power-bi/dax-filtre-baglami.md) dersindeki "hangi filtre kaldırılmalı, hangisi kalmalı" sorusunun yeni bir örneği: `REMOVEFILTERS` listesine `Firma` **eklenmemeli**.
- Para birimleri farklıysa (ör. iki ülke) toplamlar anlamsızlaşır; ya kur çevrimi ya da şirket toplamlarını birbirine eklememek gerekir.
