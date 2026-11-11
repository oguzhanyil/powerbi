# Power BI Projeleri

Firma bazlı Power BI projeleri. Her firma kendi klasöründe; her projenin SQL nesneleri, dağıtım araçları, dokümanları ve PBIP dosyaları o klasörün içindedir.

| Firma | Proje | Açıklama |
|---|---|---|
| [Pavezyum](Pavezyum/README.md) | Üretim Tarihçe Raporu (`uretimtakipraporu.pbip`) | SAP B1 (PAV-CANLI) parti/seri üretim zinciri, ölçü kontrol formları |
| Kadoglu | Satış Kâr/Zarar Raporu (`KADOOGLU.pbip`) | SAP B1 HANA (KADOOGLU) fatura/iade bazlı ürün grubu kâr-zarar ve oran analizi; SMM farkı 620 hesabından dağıtılır. Veri doğrudan `Odbc.Query` ile (Import), `sql/`–`deploy/` katmanı yok |
| [Aydinli](Aydinli/README.md) | Dinamik Finans (`DinamikFinans.pbip`) | SAP B1 HANA, 9 şirket veritabanı tek modelde: father/child hesap planı hiyerarşisiyle mizan (devir/borç/alacak/bakiye), döviz bakiyeleri, firma dilimleyicisi. TMDL + PBIR kodla yazıldı |

## Ortak alanlar

| Klasör / dosya | Açıklama |
|---|---|
| [Demo/](Demo/README.md) | Firmalardan bağımsız, sahte veriyle SAP B1 kapsamlı demo raporu (öncelik: Finansallar). Gerçek veri içermez. |
| [learn/](learn/README.md) | Ortak öğrenme kütüphanesi: projelerden çıkan genel yazılım, SQL, Power BI bilgisi, örnekler ve alıştırmalar. Firma klasörü değildir; firma verisi içermez. |
| [CLAUDE.md](CLAUDE.md) | Yapay zekâ asistanının bu depoda çalışma ve öğretme kuralları. |

## Kurallar

- Yeni firma = kök dizinde yeni klasör (`<Firma>/`), içinde aynı yapı: `sql/`, `deploy/`, `tools/`, `docs/`, `*.pbip`. İstisna: `learn/` ortak alandır, firma klasörü değildir.
- Komutlar firma klasörünün içinden çalıştırılır (ör. `cd Pavezyum` → `.\deploy\Deploy-Sql.ps1 -Env PAV-CANLI -WhatIf`).
- Şifre ve kimlik bilgisi depoya girmez; depo **private** tutulur (tedarikçi, personel ve sunucu bilgileri içerir).
