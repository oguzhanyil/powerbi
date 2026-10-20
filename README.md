# Power BI Projeleri

Firma bazlı Power BI projeleri. Her firma kendi klasöründe; her projenin SQL nesneleri, dağıtım araçları, dokümanları ve PBIP dosyaları o klasörün içindedir.

| Firma | Proje | Açıklama |
|---|---|---|
| [Pavezyum](Pavezyum/README.md) | Üretim Tarihçe Raporu (`uretimtakipraporu.pbip`) | SAP B1 (PAV-CANLI) parti/seri üretim zinciri, ölçü kontrol formları |

## Kurallar

- Yeni firma = kök dizinde yeni klasör (`<Firma>/`), içinde aynı yapı: `sql/`, `deploy/`, `tools/`, `docs/`, `*.pbip`.
- Komutlar firma klasörünün içinden çalıştırılır (ör. `cd Pavezyum` → `.\deploy\Deploy-Sql.ps1 -Env PAV-CANLI -WhatIf`).
- Şifre ve kimlik bilgisi depoya girmez; depo **private** tutulur (tedarikçi, personel ve sunucu bilgileri içerir).
