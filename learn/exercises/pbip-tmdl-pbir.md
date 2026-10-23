# Alıştırmalar: PBIP, TMDL, PBIR

Ders: [pbip-tmdl-pbir.md](../power-bi/pbip-tmdl-pbir.md) · Çözümler: [cozumler/pbip-tmdl-pbir.md](cozumler/pbip-tmdl-pbir.md)

## Alıştırma 1: Değer yazımı (kolay)

**Problem:** PBIR'de şu ayarların `"Value"` metnini yaz:

| Ayar | Değer |
|---|---|
| a. Başlık görünsün | evet |
| b. Yazı boyutu | 14 |
| c. Başlık metni | Müşteri'nin payı |
| d. Satır sayısı (tam sayı) | 10 |
| e. Dolgu rengi | #FFFFFF |

<details><summary>İpucu 1</summary>

c'de metnin içinde tek tırnak var; dıştaki tırnaklar da tek tırnak.
</details>

## Alıştırma 2: TMDL'i oku (kolay)

```
table Siparis
	lineageTag: 1111…

	measure AcikTutar = SUM(Siparis[Tutar])
		formatString: #,0

	column Tutar
		dataType: double
		sourceColumn: Tutar

	column GecikmeAraligi = IF(Siparis[GecikmeGun] > 0, "Gecikmiş", "Zamanında")
	    dataType: string
```

**Problem:** (a) Burada kaç ölçü, kaç normal kolon, kaç hesaplanmış kolon var? (b) Hangi satırda biçim hatası var, ne olur?

## Alıştırma 3: Gerçek dosyada bul (okuma)

Satış kâr/zarar raporunun tek sayfasında bir **tarih slicer'ı** var.

**Problem:** `Kadoglu/KADOOGLU.Report/definition/pages/` altında o slicer'ın `visual.json`'unu bul. (a) Hangi tablonun hangi kolonunu kullanıyor? (b) Bunu dosyanın hangi kısmından anladın? (c) Klasör adı neden anlamsız bir kod (`c5652d4…`)?

<details><summary>İpucu 1</summary>

Klasörde `"visualType": "slicer"` geçen dosyaları ara: `grep -rl '"visualType": "slicer"' Kadoglu/KADOOGLU.Report`
</details>
