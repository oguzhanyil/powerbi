# Yönetici Paneli — Veri Kaynakları ve Kolonlar

**Kimin için:** Yönetici Paneli'ni kullanan yöneticiler ve SAP kullanıcıları.
**Kaynak:** SAP Business One, PAV-CANLI şirketi. Veri Power BI'a günde birkaç kez yüklenir; her sayfanın üstünde **Son yenileme** saati yazar.

---

## 1. Sayfalar ve kaynak belgeler

| Sayfa | SAP belgesi / ekranı | Hangi kayıtlar gelir |
|---|---|---|
| **Satın Alma** | Satın Alma Siparişi (OPOR / POR1) | Açık, iptal edilmemiş siparişlerin **açık satırları** |
| **Satış** | Satış Siparişi (ORDR / RDR1) | Açık, iptal edilmemiş siparişlerin **açık (sevk edilmemiş) satırları** |
| **Stok** | Depo bazında kalem stoğu (OITW) + Kalem ana verisi + Depolar | Stokta, rezerve ya da siparişte miktarı olan her kalem × depo |
| **Üretim Siparişleri** | Üretim Siparişi (OWOR / WOR1) | Durumu **Planlandı** ya da **Onaylandı** (SAP'de "Serbest bırakıldı") olan tüm siparişler (Standart + Özel, tüm depolar) ve bileşen satırları |
| **Özet** | Yukarıdakilerin toplamı | Kartlara tıklayınca ilgili sayfa açılır |

Kapatılan, iptal edilen ya da tamamen teslim alınan / sevk edilen satırlar rapordan düşer.

---

## 2. Hesaplama kuralları

| Değer | Hesap |
|---|---|
| **Açık miktar** | Siparişin kalan (teslim alınmamış / sevk edilmemiş) miktarı |
| **Açık tutar** | Satır toplamı × açık miktar ÷ sipariş miktarı. Yerel para birimi (TL), indirimli, **KDV hariç**. Kısmi teslimde yalnız kalan kısım sayılır |
| **Gecikme (gün)** | Bugün − teslim tarihi (satırda yoksa belge teslim tarihi). 0 ve altı = zamanında |
| **Gecikme aralığı** | Zamanında · 1-7 gün · 8-30 gün · 30+ gün |
| **Stokta** | Depodaki eldeki miktar |
| **Kullanılabilir** | Stokta − Rezerve + Siparişte (SAP ile aynı) |
| **Eksik (bileşen)** | 1 = kalan ihtiyaç, başka siparişlere rezerve edilmemiş stoktan fazla. Onaylanan siparişin kendi rezervi stoktan düşülmez |

---

## 3. Kolonlar

### Satın Alma / Satış (aynı yapı)

| Kolon | Anlamı |
|---|---|
| Belge No | Sipariş numarası |
| Muhatap / Muhatap Adı | Tedarikçi (satın alma) ya da müşteri (satış) |
| Belge Tarihi | Siparişin belge tarihi |
| Kalem / Kalem Adı | Sipariş satırındaki kalem |
| Miktar | Sipariş edilen miktar |
| Açık Miktar | Henüz teslim alınmamış / sevk edilmemiş miktar |
| Birim | Satır ölçü birimi |
| Birim Fiyat / PB | Satır fiyatı ve para birimi |
| İnd. % | Satır indirimi |
| Satır Toplamı | Satırın indirimli tutarı (TL, KDV hariç) |
| Açık Tutar | Açık miktara düşen tutar (bkz. §2) |
| Teslim | Satır teslim tarihi |
| Gecikme (gün) / Gecikme | Teslim tarihinden bu yana geçen gün ve aralığı |

**Kartlar:** Açık belge · Açık satır · Açık tutar · Gecikmiş satır · Gecikmiş tutar · Ortalama gecikme (gün).

### Stok

| Kolon | Anlamı |
|---|---|
| Kalem Kodu / Kalem Adı | Kalem |
| Kalem Grubu | SAP kalem grubu (Hammadde, Yarı Mamuller, Mamuller …). HM stoğu için **Hammadde** seçin |
| Depo Kodu / Depo Adı | Depo |
| Stokta | Eldeki miktar |
| Rezerve | Siparişlere ayrılmış miktar |
| Siparişte | Satın alma / üretim siparişiyle gelecek miktar |
| Kullanılabilir | Stokta − Rezerve + Siparişte |
| Birim | Stok birimi |

**Kartlar:** Kalem · Depo · Hammadde kalemi · Kullanılabilir < 0 olan satır.

### Üretim Siparişleri

**Sipariş tablosu**

| Kolon | Anlamı |
|---|---|
| Üretim No | Üretim siparişi numarası |
| Durum | Planlandı / Onaylandı (SAP: Serbest bırakıldı) |
| Tür | Standart / Özel / Demontaj |
| Kalem / Kalem Adı | Üretilecek ürün |
| Depo | Ürünün gireceği depo |
| Planlanan / Tamamlanan | Planlanan ve üretimden girişi yapılmış miktar |
| Sipariş Tarihi / Bitiş Tarihi | Siparişin tarihi ve bitiş (vade) tarihi |
| Gecikme (gün) | Bugün − bitiş tarihi |
| Bağlı Belge / Bağlı No | Siparişin bağlı olduğu satış ya da üretim siparişi |
| Muhatap | Bağlı müşteri |

**Bileşen tablosu** (sipariş satırına tıklayınca o siparişe daralır)

| Kolon | Anlamı |
|---|---|
| Üretim No | Bileşenin ait olduğu üretim siparişi (aynı kalem birden fazla siparişte olabilir) |
| Tür | Kalem / Kaynak (işçilik, makine) |
| Kalem / Kalem Adı | Bileşen |
| Temel Miktar | Bir birim ürün için gereken miktar |
| Planlanan / Çıkılan / Kalan | Toplam ihtiyaç, üretime çıkılan ve kalan miktar |
| Stokta / Rezerve / Siparişte / Kullanılabilir | Bileşenin **kendi deposundaki** stok (SAP üretim siparişi ekranındaki gibi) |
| Eksik | 1 = kalan ihtiyaç karşılanamıyor (bkz. §2) |
| Birim / Birim Adı | Bileşen birimi |
| Depo | Bileşenin çekileceği depo |
| Çıkış Yöntemi | **Manuel** ya da **Otomatik çekme (teyit sonrası)** |

**Sağdaki liste:** 04 Yarı Mamul deposunda stokta olan kalemler.

**Kartlar:** Açık üretim emri · Bitiş tarihi geçmiş · Üretimi bitmiş ama kapatılmamış · Bileşeni eksik emir · 04 deposunda kalem.

---

## 4. Dikkat edilecekler

- Rapor SAP'deki veriyi gösterir: kapatılması unutulan sipariş rapora açık olarak yansır. "Üretimi bitmiş, kapatılmamış" kartı ve 30+ gün gecikmeler bu kayıtları bulmak içindir.
- Fiyatı 0 girilen satırlar miktar olarak sayılır, tutara katkısı 0'dır.
- SAP'de girilen yeni belge bir sonraki yenilemede görünür.
