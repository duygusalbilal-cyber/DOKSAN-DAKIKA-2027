# DOKSAN DAKİKA 2027

Türkçe, çevrimdışı futbol menajerliği simülasyonu. GitHub Actions taşınabilir Windows uygulaması ve web/PWA paketi üretir.

## Kariyer

Kurgusal kariyerle başlayabilir veya 2026/27 OpenFootballBase paketinden ülke, lig ve kulüp seçebilirsiniz. Seçtiğiniz ek ligler aynı haftalarda simüle edilir. Oyun içi kupa ve yükselme kuralları kendi simülasyon formatını kullanır. Kaynak pakette eksik ligi ve kadroyu yapay isimlerle tamamlama işlemi yapılmaz.

Kariyer kayıtları menüsünde birden fazla kayıt açabilir, JSON dosyası içe ve dışa aktarabilir veya yedeği yeni bir kayıt olarak geri yükleyebilirsiniz. Web ve Windows profilleri ayrı yerel depolama kullanır. Profil ya da bilgisayar değiştirirken JSON dışa aktarma yoluyla kayıt taşıyabilirsiniz.

Maç haftasını hızlı oynayabilir veya canlı maç merkezine geçebilirsiniz. İki mod aynı maç kurallarını kullanır. Taktik, antrenman, transfer, finans, gelen kutusu, akademi ve sezon arşivi kariyer menüsündedir.

## Kariyer deneyimi (0.13.0)

- **Basın ve Haberler:** maç öncesi/sonrası basın toplantıları, taraftar göstergeleri (doluluk, kombine, forma, heyecan, derbi), dünya haber akışı.
- **Gelen kutusu:** 12 kategori, öncelik, okundu/arşiv/filtre, karar gerektiren teklifler.
- **Finans:** kategorili hareketler, aylık ve yıllık raporlar, forma ve gider kalemleri, yönetimin transfer ve maaş bütçeleri.
- **Yönetim Kurulu:** güven, uyarı ve görevden alma, ikincil hedefler, bütçe/tesis/stadyum talepleri.
- **Teknik Direktör:** kariyer profili, kupalar, geçmiş, sözleşme, kulüp ve milli takım teklifleri.
- **Dinamik dünya:** rakip finansları, sezon içi teknik direktör değişiklikleri, rekor haberleri.

## Kadro yönetimi (0.12.0)

- **Antrenman:** 7 günlük takvim, 15 seans türü ve yoğunluk; bireysel özellik, mevki ve rol programları; takım uyumu ve taktik alışkanlık.
- **Sağlık merkezi:** sakatlık türleri, iyileşme süreleri, risk ve dinlenme önerileri, riskli erken dönüş.
- **Oyuncu ilişkileri:** kişilik, kadro statüsü, moral, istekler, bireysel görüşmeler, sözler ve takım konuşmaları.
- **Scout:** bilgi düzeyine göre aralıklı değerler, scout görevleri ve raporları.
- **Altyapı:** gelişim eğrisi, U19 maçları, gelişim planı, mentor, kiralık gönderme.
- **Transfer görüşmesi:** takas, satıştan pay, forma sözü, maç başı ve başarı primi.

## Taktik ve maç deneyimi (0.11.0)

- **24 oyuncu rolü** ve savunma/destek/hücum görevleri; maç motorunda konum, şut payı, pres ve katkıyı değiştirir.
- **11 taktik profili**, top kazanınca/kaybedince geçiş ayarları, topa sahipken ayrı konumlanma.
- **Özel diziliş** ve isimle **kaydedilen taktikler**.
- **Duran toplar:** penaltı sırası, korner/frikik kullanıcıları ve organizasyonları, duran top savunması.
- **VAR:** gol, penaltı, kırmızı kart ve yanlış oyuncu incelemeleri; açılıp kapatılabilir.
- **İzleme:** tam maç, geniş özet, önemli anlar, sadece goller, hızlı simülasyon, anında sonuç; ikinci yarıda saha değişimi.
- **Analiz:** ayrıntılı istatistikler, şut haritası, ısı haritası, pas ağı, ortalama konum, xG ve kondisyon grafikleri, yardımcı antrenörün maç raporu.

## Akıllı yardımcı antrenör (0.10.0)

- **Yardımcı antrenör:** Manuel, Öneri ve Tam otomatik mod; değişiklik, taktik ve rotasyon için ayrı izinler.
- **Otomatik oyuncu değişikliği:** kondisyon, sakatlık, ikinci sarı riski, performans ve skora göre; doğru mevkideki yedek, 5 hak / 3 pencere kuralı, her kararın gerekçesi anlatımda.
- **Skora göre taktik:** geride hücum, önde kontrol, son dakika riski, 10 kişi düzeni; elle müdahale önceliklidir.
- **Uyarı paneli:** önem seviyeli bildirimler, Uygula / Reddet / Daha sonra hatırlat.
- **Rotasyon:** 7 seçenek, maçın önemi, “İlk 11'de sabitle”, mevki dağılımına uygun kulübe.
- **Rakip yapay zekâsı:** farklı teknik direktör karakterleri, maç içi değişiklik ve taktik kararları.
- **Yarıda kalan maç** sayfa yenilense de kaldığı dakikadan devam eder.

## Gerçekçi maç motoru ve mevkiler (0.9.0)

- **Maç motoru:** her şut için mesafe, açı, şut türü, pas kalitesi ve savunma baskısından gerçek bir beklenen gol (xG) hesaplanır; gol olasılığı aynı modelden şutçu ve kaleci yetenekleriyle türetilir. Maç başına ≈2.7 gol, ≈%30 isabetli şut dönüşümü, ≈0.25 penaltı golü, ≈0.17 kırmızı kart.
- **Hakemler:** kart eğilimi ve faul toleransı farklı hakem karakterleri; kartlar faulün konumu, şiddeti ve maçın gerginliğine bağlı.
- **Ayrıntılı mevkiler:** KL, SĞB, SLB, STP, SĞKB, SLKB, DOS, MO, OOS, SĞO, SLO, SĞK, SLK, SNT, GF; renkli mevki uyumu ve 12 diziliş.
- **Kondisyon:** maç içi kondisyon, maç keskinliği ve birikmiş yorgunluk; maçlar arası gün sayısına göre toparlanma.
- **Kayıt güvenliği:** veri sürümü ve göç, dönüşümlü otomatik yedekler, sezon yedekleri, bozuk kayıt tespiti, kayıt adlandırma.

Ayrıntılar ve kalan aşamalar: [GELISTIRME_DURUMU.md](GELISTIRME_DURUMU.md). Motor ölçümü: `ENGINE_STATS=4000 npx vite-node scripts/engineStats.ts`.

## FM Edition (0.6.0)

Football Manager tarzı yönetim katmanı:

- **Ana sayfa:** sıradaki maç ve rakip formu, sezon hedefi, yönetim/taraftar/moral göstergeleri, mini lig tablosu, gelen kutusu, kadro uyarıları ve yaklaşan fikstür.
- **Oyun takvimi:** haftalar gerçek tarihlere çevrilir (sezon ağustosun ikinci cumartesisi başlar, devre arası 3 haftadır). Üst bardaki **Devam** düğmesi haftayı ilerletir.
- **Yönetim beklentisi:** sezon başında kadro gücüne göre hedef belirlenir; sezon sonunda değerlendirilir ve kötü sezon görevden alınmaya yol açabilir.
- **Sözleşmeler:** bütün kadro oyuncularının bitiş tarihi (30.06.YYYY) vardır; biten sözleşmeler serbest kalır, bir sezon önceden uyarı gelir.
- **Oyuncu morali:** forma şansı ve sonuçlara göre oyuncu bazında değişir; ilk 11 seçimini ve gelişimi etkiler.
- **1–20 özellikler:** oyuncu profili Teknik / Zihinsel / Fiziksel / Kalecilik gruplarıyla gösterilir.
- **Yeni nesil oyuncular:** akademi ve yeni nesil oyuncular ülkeye uygun gerçekçi isimlerle üretilir; emeklilik yaşa ve seviyeye göre 33–40 arasında gerçekleşir; diğer kulüplerin genç oyuncuları da her yaz gelişir.
- **Yardımcı antrenör:** sakat veya cezalı oyuncu ilk 11'de kalırsa kadroyu otomatik düzeltir.

Gerçek futbol veritabanı (12 MB) artık yalnızca gerçek kariyer, veritabanı editörü veya eski kayıt göçü gerektiğinde yüklenir; ilk açılış paketi ~340 KB'tır. Taktik ve antrenman değişiklikleri anında ekrana yansır ve otomatik kaydedilir.

## Türkiye lig piramidi (0.7.0)

Gerçek kariyerde Türkiye seçildiğinde bütün kademeler oynanabilir ve yükselme/düşme ile birbirine bağlıdır:

| Kademe | Lig | Grup | Kulüp |
|---|---|---|---|
| 1 | Süper Lig | 1 | 18 (gerçek kadrolar) |
| 2 | TFF 1. Lig | 1 | 20 |
| 3 | TFF 2. Lig | Beyaz, Kırmızı | 36 |
| 4 | TFF 3. Lig | 3 grup | 54 |
| 5 | Profesyonelliğe Geçiş Ligi (eski BAL) | 12 grup | 150 |
| 6 | Süper Amatör Lig | 81 il | 648 (temsili) |

- 1.–5. kademe kulüp adları ve grupları 2026/27 TFF listelerinden alınmıştır. Bu liglerin kaynakta oyuncu kadrosu bulunmadığı için oyuncular oyun tarafından üretilir (kurgusal isimler, kademeye uygun yetenek).
- Amatör il ligleri temsili kulüplerden oluşur ve isteğe bağlıdır (kayıt dosyasını büyütür).
- Sezon sonunda düşen takım sayısı kadar takım yükselir: önce grup birincileri, sonra play-off bölgesi. Takımlar boşalan yerlere, aynı il kulüplerinin olduğu gruplara öncelik verilerek yerleşir.
- Kendi ligin ve kupalar ayrıntılı maç motoruyla, diğer ligler hızlı motorla oynanır (FM'deki gibi).
- Lig Tablosu ekranından bütün lig ve gruplar yükselme/play-off/düşme renkleriyle izlenebilir.

## Transfer Merkezi ve haftalık kadro güncellemesi (0.8.0)

- **Transfer Merkezi:** bütün liglerdeki oyuncular; lig, kulüp, mevki, yaş, değer ve durum filtreleri; sütunlara göre sıralama; oyuncunun kulübünüze ilgisi; izleme listesi.
- **FM tarzı görüşme:** 1) kulüple bonservis pazarlığı (karşı teklif, en fazla 3 tur, taksit), 2) kişisel şartlar (maaş, süre, imza parası, gol primi, serbest kalma bedeli, menajer komisyonu), 3) imza. Kiralık ve zorunlu alım opsiyonlu kiralama.
- **Gerçek kadrolar her hafta güncellenir:** `DD27 Weekly Squad Update` iş akışı her salı OpenFootballBase'in son sürümünü indirir; kadrolar ve transferler değiştiyse `football-data` klasörünü günceller, testleri çalıştırır, main'e kaydeder, web sitesini ve Windows EXE'yi yeniden derler. Actions sekmesinden **Run workflow** ile elle de çalıştırılabilir. Yeni kadrolar yeni başlatılan gerçek kariyerlerde görünür.

## Futbol verileri

Paket yalnızca repodaki Parquet dosyalarından üretilir. Dönüştürme sırasında SHA-256 özetleri, satır sayıları, kadro yeterliliği ve kaleci bulunması kontrol edilir. Paket kapsamı ile uyarılar web çıktısındaki `football-coverage.json` dosyasında bulunur. Kaynak ve lisans bilgileri `football-data/SCHEMA.md` ve `public/football-attribution.txt` dosyalarında tutulur.

Kaynakta bulunmayan futbolcu özellikleri, finans, oyun içi transferler ve akademi oyuncuları simülasyon verisidir. Paket doğrulanmış bir gerçek transfer geçmişi içermez.

## Stadium Edition

Paketli kadrolar 8 Aralık 2026 anlık görüntüsünü korur. Performans girdileri 10 Aralık 2026 tarihli OpenFootballBase Data 1.46.1 sürümünden gelir. Girdiler sabit SHA-256 özetleriyle doğrulanır ve mümkün olduğunda Wikidata oyuncu kimliğiyle eşleştirilir. Maç kadroları, kaynakta dakika bulunan maçlarla sınırlıdır. Yıllık takvimle oynanan ligler için 2026 verisi kullanılır.

Sezon, kariyer ve kaynakta verilen piyasa tahmini profilde ayrı gösterilir. Bütün 1–99 güç, potansiyel ve teknik özellik puanları oyun modelinin değerlendirmesidir. Özellikle hız, zayıf ayak ve duran top becerileri için veri paketi doğrudan saha ölçümü içermez. Güvenilir bireysel gözlem azaldığında model aynı yaş, mevki ve lig bağlamındaki profillere aynı tahmini verebilir. Kapsam ölçümleri web artefaktındaki `football-coverage.json` dosyasına yazılır.

## Ultra Realism Edition

Maç yayınında saha koordinatları, pas hedefi ve top konumu aynı simülasyon durumundan alınır. Oyun, her oynanan dakikada taktik, pres, mevki ve konuma göre 2D hedefleri yeniler. Görsel geçişler motorun hesapladığı hedefleri izler. Duran toplar ve ek süre oyun içi kurallara göre işlenir. Takım renklerinden türetilen formalar ve armalar temsilidir. Kaynakta bulunmayan forma numarası ve baskın ayak boş bırakılır.

Seyirci, top ve düdük efektleri yerel Web Audio ile sentezlenir. Özgün sentez için ağ erişimi veya ses kaydı gerekmez. Transfer ve kulüp yönetimi ekranlarındaki sözleşme maddeleri, taksitler, primler ve tesis giderleri kariyer bütçesine işlenir.

Avrupa kupaları mevcut oynanabilir liglerin sıralamalarından oluşturulan oyun içi eleme turnuvalarıdır. Kaynak paket Türkiye’den Süper Lig kadrolarını kapsar. Açık fikstür kaynakları tek başına alt liglerdeki oyuncu kadrolarını doğrulamaya yetmediğinden eksik liglere kurgusal gerçek oyuncular eklenmez.

## Derleme ve doğrulama

`DD27 Build and Test` iş akışı bağımlılıkları kilit dosyasından yükler, futbol verisini dönüştürür, Vitest ve TypeScript kontrollerini çalıştırır. Ardından web paketi ve Windows EXE üretilir. İş akışı web uygulamasını çevrimdışı açar ve paketlenmiş Windows penceresinin açıldığını doğrular.

Başarılı çalıştırmanın artefaktları `DD27-Windows` ve `DD27-Web` adlarıyla yayımlanır.
