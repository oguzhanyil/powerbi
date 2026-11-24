# 2026-11-12 — ERP rapor prosedürünü modele taşımak

**Bağlam:** Bir ERP'nin 21 parametreli mizan prosedüründen üç mekanizma (açılış/kapanış bakiyesi, cari detay, para birimi) Power BI modeline taşındı. Çıkan genel bilgi için 1 ders, 1 örnek, 1 alıştırma seti yazıldı; mevcut kur dersine karşılaştırma bölümü eklendi.

## Doğruluk

| İçerik | Durum | Yöntem | Sonuç |
|---|---|---|---|
| `examples/para-birimi-modlari.sql` | doğrulandı | SAP HANA'da çalıştırıldı (salt okunur, uydurma veri, DDL yok) | Çıktı §6'daki tabloya aynen yazıldı: UPB/SPB net 0; TPB'de TRY −5.500, USD +100 |
| Ders §4.2: "işlem PB modunda borç = alacak değişmezi geçerli değil" | doğrulandı | Yukarıdaki örnek; ayrıca gerçek veride neden ayrıştırıldı: 4 karma para birimli fiş + PB kodu dolu/tutarı boş 3 satır | Gerçek sayılar firma klasöründe, burada yok |
| Ders §4.1: prosedürdeki `IFNULL(CASE WHEN :bayrak = 0 THEN ... END, 0) NOT IN (...)` kalıbının "bayrak ≠ 0 ise hiçbir satır dışlanmaz" demeye geldiği | doğrulandı | Kalıbın iki durumu elle izlendi; gerçek veride iki durumun satır sayısı ve toplamı ayrı ayrı sorgulanarak teyit edildi |
| Alıştırma 2 çözümü (fiş 5 eklenince netler) | doğrulandı | Örneğin kopyasına fiş eklenip çalıştırıldı; çözümdeki altı satırlık tablo gerçek çıktıdır |
| Alıştırma 3 çözümü, tek taramada dahil/hariç/fark sorgusu | doğrulandı | Sorgu şekli uydurma veriyle çalıştırıldı: 150 = 100 + 50 |
| Alıştırma 1 çözümü (parametre sınıflandırma) | **değerlendirme** | Ders kriterine göre tutarlı; ölçümle doğrulanmaz. 1 ve 4 numarada ikinci doğru cevap da yazıldı |
| Alıştırma 3 çözümündeki `Kontrol: Açılış Fişi Tutarı` DAX ölçüsü | **doğrulanmadı** | Desktop'ta çalıştırılmadı; derse örnek olarak konuldu, modele eklenmedi |
| Ders §4.2'deki `SWITCH` + `SELECTEDVALUE` mod ölçüsü | **doğrulanmadı** | Gerçek modele yazıldı ama Desktop'ta yenilenmedi |
| Kur dersi §11 karşılaştırma tablosu | **değerlendirme** | İki yaklaşımın maliyet/esneklik karşılaştırması; mutabakat satırı gerçek projedeki gözlemlere dayanıyor (bkz. 2026-11-11 kaydı), yeniden ölçülmedi |

### Mevcut içerikle çakışma kontrolü

`power-bi/kur-cevrimi.md` zaten para birimi çevrimini anlatıyordu. CLAUDE.md §5 "bir kavram, bir ders" ve "çelişen yaklaşımlar birleştirilmez" kuralı gereği **yeni bir para birimi dersi açılmadı**; mevcut derse §11 eklenip iki yaklaşımın farkı ve seçim ölçütü yazıldı. Yeni ders yalnız genel olan kısmı (prosedür → model eşlemesi) anlatıyor.

## Gizlilik taraması

[README](README.md#gizlilik-taraması) komutları + ek desenler (şirket veritabanı/şema adları, ERP tablo ve prosedür adları, ODBC sürücü adı, sunucu adresi, büyük tutar kalıbı) 5 yeni/değişen dosyada çalıştırıldı.

| Tarama | Bulgu | Değerlendirme |
|---|---|---|
| Firma adları | 2 | `kur-cevrimi.md`'de önceden duran proje rotası bağlantısı; kurallardaki istisna (depo içi dosya yolu) |
| IP adresi | 0 | — |
| Bağlantı bilgisi / şifre | 0 | — |
| Şirket veritabanı, ERP tablo/prosedür adı, sürücü adı | 0 | Ders prosedürü "bir ERP'nin mizan rapor prosedürü" diye anıyor; parametre adları birebir listelenmedi, temsilî altı parametre uydurma adlarla yazıldı |
| Büyük tutar kalıbı | 0 | Derste ve çözümde geçen sayılar örneğin uydurma verisinden |

Firma SQL'inin birebir kopyası alınmadı: örnek ve ders kodu sıfırdan, uydurma veriyle yazıldı. Prosedürden alıntılanan tek şey §4.1'deki sadeleştirilmiş `IFNULL/CASE` **kalıbı**dır (kolon ve parametre adları değiştirilmiş).

## Ek (aynı gün): tasarım ERP ekranına göre düzeltildi

Kullanıcı ERP ekranının görüntüsünü paylaştı; tasarım ona göre değişti ve ders güncellendi:

| Değişiklik | Derste |
|---|---|
| İki seçenekli fiş türü dilimleyicisi → **tek onay kutusu** (tek satırlık bağlantısız tablo + `ISFILTERED`) | §4.1'e eklendi, `CALCULATE` içinde `VAR` tuzağı uyarısıyla |
| İki ayrı dilimleyici (mod + para birimi) → **tek açılır liste** (modlar + veriden üretilen döviz kodları, `UNION`) | §4.2 yeniden yazıldı |
| Gösterilen tutarın para birimini yazan dinamik etiket ölçüsü | §4.2.1 olarak eklendi |

**Kontrol toplamları** dokuz seçim için HANA'da ayrı ayrı çıkarıldı (yerel, sistem, Tüm PB × 4 para birimi, tek PB × 3) ve firma klasöründeki README'ye yazıldı. İki tutarlılık ilişkisi doğrulandı: (1) yerel ve sistem seçiminde net sıfır, (2) tek para birimi seçimindeki tutarlar Tüm PB'deki aynı para biriminin tutarlarıyla birebir aynı. Bu toplamlar **SQL referansıdır**; modelin aynı sayıları ürettiği Desktop'ta doğrulanmadı.

## Ek 2 (aynı gün): karma para birimi toplanmıyor

Kullanıcı, Tüm PB modunda farklı para birimlerinin toplanmaması gerektiğini belirtti. `Karma PB` ölçüsü eklendi; `TPB` dalında karma satırda `BLANK()` dönüyor, para birimi etiketi `Karma: …` yazıyor. Ders §4.2'ye desen ve gerekçesiyle, §7'ye 6. sık hata olarak eklendi.

Etkisi SQL ile ölçüldü (açılış/kapanış hariç): genel toplamda 4 para birimi; hareketi olan 8 firmanın 4'ü karma; 301 hesabın 23'ü karma. Yani TPB'de üst toplamlar ve 23 hesap boş kalır, 278 hesap tutar gösterir. Ölçünün Desktop'ta bu şekilde davrandığı **doğrulanmadı**.

## Ek 3 (aynı gün): para birimi kırılım seviyesi olmaktan çıkarıldı

Kullanıcı, para biriminin kırılım olarak eklenmemesini istedi: matriste zaten ölçü kolonu olarak gösteriliyor. Alan parametresinden "Para Birimi" girişi ve matristen ilgili satır projeksiyonu kaldırıldı; alan parametresinde tek kırılım girişi "Cari" kaldı.

Derse (§4.2) karma satırların tutarını görmenin iki yolu ve hangisinin ne zaman seçileceği tablo hâlinde eklendi; "aynı bilgiyi iki yerden sunma" notu düşüldü. Rapor tarafı Desktop'ta **doğrulanmadı**.

## Ek 4 (aynı gün): cari kırılımında boş alt satır

Cari seviyesi açıkken carisi olmayan hesapların altında adı boş bir satır çıkıyordu. `Cari Dışı Satır` ölçüsü (`ISINSCOPE` + `ISBLANK`) eklendi; `Borç`, `Alacak` ve `Para Birimi` o satırda boş dönüyor, matris satırı göstermiyor.

Gizlemenin güvenli olduğu **SQL ile doğrulandı**: hesapların hepsi tek tip (31 tamamen carili, 270 tamamen carisiz), karma hesap 0. Dolayısıyla gizlenen satır hiçbir tutarı saklamıyor. Karma olsaydı gizlemek yerine etiketlemek gerekirdi; bu ayrım derse §4.3'e iki tuzak olarak yazıldı.

**Doğrulanmadı:** `ISINSCOPE`'un alan parametresiyle sürülen satır seviyelerinde beklendiği gibi davrandığı Desktop'ta sınanmadı. Davranmazsa koruma sessizce devre dışı kalır (boş satır geri gelir), yanlış tutar üretmez.

## Ek 5 (2026-11-24): aralık parametresi ve ayraç

Dört istek daha karşılandı; derse §4.4 (aralık parametreleri) ve §4.5 (ayraç seçimi) eklendi.

| İddia | Durum | Yöntem |
|---|---|---|
| Hesap adlarının önemli bölümünde `-` geçiyor, `>` hiç geçmiyor | doğrulandı | Tüm şirketlerde sayıldı: 52.977 hesap adının 13.633'ünde `-`, 0'ında `>`; 7.073 cari adının 675'inde `-`, 0'ında `>` |
| Metin aralığı `kod1`–`kod2` prosedürle aynı sonucu verir ve sezgiden ayrılabilir | doğrulandı | Gerçek hesap planında `100`–`200` ve `1`–`2` aralıkları çalıştırıldı; `2` kodunun ve 15 haneli kökün aralığa girdiği görüldü |
| Şirket adının önüne ERP'deki şirket kodunun eklenmesi | doğrulandı | Alan ilk aradığım tabloda ve o yazımla yoktu; kullanıcının düzeltmesiyle şema genelinde kolon adı arandı ve ek tablodaki doğru yazım bulundu. 9 şirkette de dolu ve tekil olduğu sorguyla görüldü |
| `CALCULATE` içinde `VALUES` vs `ALL` maliyet farkı | **değerlendirme** | Ölçülmedi; DAX'ın bilinen davranışına dayanıyor |
| Aralık ve ayraç değişikliklerinin raporda doğru çalışması | **doğrulanmadı** | Desktop'ta yenilenmedi |

Gizlilik: derse eklenen örnek SQL uydurma kolon adlarıyla yazıldı; gerçek hesap kodu, şirket adı ve tutar geçmiyor.

### Ek: alan parametresinde sıra (§4.4.1)

| İddia | Durum | Yöntem |
|---|---|---|
| Alan parametresinde matris sırasını **tıklama sırası** belirler, sıra sütunu değil | doğrulandı | Kullanıcı önce 4. sonra 3. seviyeyi seçip kaydetti; kaydedilen dosyada hem dilimleyicinin seçim dizisi hem görselin `projections` dizisi tıklama sırasında çıktı |
| Kayıtlı sıra dosyadan düzeltilebilir | doğrulandı | Üç paralel dizi (`Values`, `decomposedIdentities.values`, `valueMap`) ve görselin `projections` + `expansionStates.levels` dizileri sıra düzenine göre yeniden sıralandı; sonuç JSON olarak doğrulandı |
| Sonraki tıklamalarda sıranın yine bozulup bozulmayacağı | **doğrulanmadı** | Desktop'ta tekrar denenmedi; davranışın görselin kendisinden geldiği, modelden değiştirilemediği sonucuna dosya kanıtıyla varıldı |

Dilimleyici arama kutusunun özellik adı (`selfFilterEnabled`) tahmin edilmedi; depodaki başka bir projenin mevcut yamasından alındı. Görsel sıralama bloğunun biçimi de Desktop'ın kendi kaydettiği bir görselden kopyalandı.

### Ek: bozulan rapor ve geri alma

Kayıtlı seviye sırasını dosyadan düzeltme denemesi **raporu açılmaz hâle getirdi**. Dosyalar yedekten geri alındı; kullanıcı kararıyla sıra davranışına artık dokunulmuyor.

| Konu | Durum | Yöntem |
|---|---|---|
| Hatanın nedeni: `Values` / `decomposedIdentities.values` dizi-içinde-dizi yapısının düzleşmesi | doğrulandı | Bozuk ve sağlam dosyaların farkı karşılaştırıldı; düzleşme doğrudan görüldü |
| Geri alma sonrası dosyaların sağlam olduğu | doğrulandı | Yedekler geri yazıldı, iç dizi yapısı ve matrisin genişletme bloğu yeniden kontrol edildi |
| `examples/json-dizi-duzlesmesi.ps1` | doğrulandı | Çalıştırıldı; hatalı yöntem "KALDI", iki doğru yöntem "GEÇTİ" verdi |
| Örnekteki yapı kontrolünün ilk hâli | **düzeltildi** | İlk sürüm eleman sayısına bakıyordu ve bozuk çıktıyı "geçti" sayıyordu; elemanın dizi olup olmadığına bakacak şekilde değiştirildi ve yeniden çalıştırıldı |
| Geri alınan raporun Desktop'ta açıldığı | **doğrulanmadı** | Kullanıcının açması bekleniyor |

Çıkarılan ders `programming/node-json-oku-degistir-yaz.md` §7'ye eklendi: geçerli JSON üretmek yapının doğru olduğu anlamına gelmez; yamadan önce yedek al, yazmadan önce yapıyı kaynakla karşılaştır.

## Açık kalanlar

- Modelin Desktop'ta yenilenmesi ve üç mekanizmanın gerçek veride doğrulanması: **yapılmadı**. Ders ve rotada DAX tarafı "doğrulanmadı" diye işaretli.
- ERP ekranıyla mutabakat (dersin §8'deki 4 adım) henüz yapılmadı.
- Alıştırma 1'in 2 numaralı maddesi ("Power BI sıfır satırı kendiliğinden gizler") Desktop'ta bu modelde sınanmadı; genel davranışa dayanıyor.
