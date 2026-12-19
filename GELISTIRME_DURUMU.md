# DOKSAN DAKİKA 2027 – Geliştirme durumu

Bu dosya ana geliştirme promptundaki 6 aşamanın gerçek durumunu kaydeder. Tamamlanmayan özellikler tamamlanmış gibi gösterilmez.

Durum işaretleri: ✅ tamamlandı ve test edildi · 🟡 kısmen var / temel kuruldu · ⬜ başlanmadı

## Aşama 1 – Maç motoru ve temel sorunlar (0.9.0) ✅

### Maç motoru kalibrasyonu (`src/matchModel.ts`, `src/liveMatch.ts`)

Ölçüm aracı: `ENGINE_STATS=4000 npx vite-node scripts/engineStats.ts` (gerçek Süper Lig kadroları, canlı motor).
Lig seçmek için `ENGINE_LEAGUE=ENG-PL` gibi bir değer verilebilir.

| Ölçüt (maç başı) | Önce (0.8.2) | Sonra (0.9.0) | Gerçek futbol hedefi |
|---|---|---|---|
| Gol | 6.04 | 2.75 | 2.5 – 2.9 |
| 7+ gollü maç | %39 | %2.5 | %1 – 3 |
| Şut | 27.4 | 24.6 | 22 – 26 |
| İsabetli şutun gole dönüşmesi | %42.7 | %29.8 | %28 – 33 |
| Kaleci kurtarış oranı | %57 | %70 | %68 – 72 |
| Penaltı golü | 0.69 | 0.23 | 0.2 – 0.3 |
| Kırmızı kart | 0.33 | 0.17 | 0.12 – 0.2 |
| Sarı kart | 3.3 | 3.8 | 3.5 – 4.5 |
| Faul | 13.4 | 22.3 | 22 – 27 |
| Ofsayt | 0 | 3.2 | 3 – 4 |
| Korner | 3.6 | 8.1 | 9 – 10 |
| Favori galibiyeti (güç farkı ≥6) | %82.6 | %69 | %60 – 70 |
| xG – gol farkı | xG 7.15 / gol 6.04 | xG 2.69 / gol 2.75 | ≈ eşit |

Yapılanlar:
- **Ortak pozisyon kalitesi modeli:** her şutun noktası (mesafe, açı), türü (normal, kafa, bire bir, uzak, frikik, penaltı),
  pas kalitesi, savunma baskısı ve kontratak durumu xG'yi belirler. Gol olasılığı = xG × (şutçu – kaleci farkı) × kondisyon.
  Şutçu–kaleci farkı maçın ortalamasına göre ölçeklenir; farklı liglerdeki derece ölçeği sonucu bozmaz.
- **Tutarlı sonuçlar:** gol, kurtarış, blok, direk ve aut tek bir zarla aynı dağılımdan seçilir.
- **Kaleci:** refleks, pozisyon alma, bire bir (soğukkanlılık+refleks), hava topu, konsantrasyon (karar), top tutma, kondisyon ve moral; şut türüne göre farklı ağırlıklar.
- **Faul, kart, penaltı:** faulün konumu (ceza sahası yalnızca son bölgede), aksiyon türü, oyuncunun top kapma/markaj/karar değerleri,
  pres yoğunluğu, maçın gerginliği ve **hakem karakteri** (kart eğilimi, faul toleransı) birlikte değerlendirilir. Kartlı oyuncu daha dikkatli oynar;
  ikinci sarı otomatik kırmızıdır; net gol fırsatını engelleyen faul kırmızı kart riskidir.
- **Duran toplar:** korner ve tehlikeli frikik bir sonraki dakikada atan takımın organizasyonu olarak oynanır. Atanan oyuncu sahada değilse en iyi alternatif otomatik seçilir.
- **Uzatma dakikaları:** goller, kartlar, sakatlıklar, değişiklikler ve faullerden hesaplanır (ilk yarı 1–5, ikinci yarı 2–8 dk).
- **Maç bittikten sonra olay üretilmez** (binlerce maçta test edildi).
- **Günlük form:** aynı kadro her maç aynı performansı göstermez; sürprizler doğal biçimde oluşur. Kullanıcı takımı lehine/aleyhine gizli skor ayarı yoktur.
- Uzak ligleri oynatan hızlı motorun şut/xG/topa sahip olma istatistikleri de aynı beklenen gol değerinden türetilir.

### Ayrıntılı mevki sistemi (`src/positions.ts`)
- KL/DF/OS/FV korunarak 15 ayrıntılı mevki: KL, SĞB, SLB, STP, SĞKB, SLKB, DOS, MO, OOS, SĞO, SLO, SĞK, SLK, SNT, GF.
- Her oyuncunun doğal mevkisi, alternatif mevkileri ve uyum puanı var. Kaynak veri yalnızca KL/DF/OS/FV içerdiği için,
  kaydı olmayan oyuncuların ayrıntılı mevkisi forma numarası, tercih ettiği ayak ve kimliğinden **kararlı bir tahminle** belirlenir
  ve arayüzde "(tahmini)" olarak gösterilir.
- Uyum renkleri: yeşil (doğal), açık yeşil (uygun), sarı (alternatif), turuncu (düşük), kırmızı (uygun değil).
- Yanlış mevkide oynayan oyuncunun maç motorundaki katkısı uyuma göre düşer (her iki takım için).
- Otomatik ilk 11, rotasyon ve rakip ilk 11'i ayrıntılı mevki uyumunu kullanır.
- 12 diziliş: 4-4-2, 4-3-3, 4-2-3-1, 4-1-4-1, 4-2-2-2, 4-3-1-2, 3-4-3, 3-5-2, 3-4-2-1, 5-3-2, 5-4-1, 4-5-1.
- Taktik ekranı: sahadaki iki oyuncu birbirinin üstüne sürüklenerek veya sırayla iki yuvaya dokunularak yer değiştirir;
  yedekten sahaya sürükle-bırak ve tıklayarak değiştirme korunur. Kadro listesinde seçili yuvaya uyum puanı gösterilir.

### Kondisyon (`src/fitness.ts`)
- Kondisyon, maç keskinliği ve birikmiş yorgunluk ayrı değerler.
- Maç içi kondisyon dakika dakika; tempo, pres, dayanıklılık ve yaşa göre düşer. Kaleciler çok daha az yorulur.
- Maçlar arasında takvimdeki gün sayısına, antrenman yüküne, fizyoterapiste ve yaşa göre toparlanır.
- Sakatlık riski kondisyon, birikmiş yorgunluk, antrenman yoğunluğu ve yaştan hesaplanır.
- Değişiklik tahtası maç motorunun gerçek kondisyon değerini gösterir.

### Kayıt güvenliği (`src/storage.ts`)
- Veri sürümü (`schema: 2`) ve eski kayıtlar için veri kaybetmeyen, tekrarlanabilir göç.
- Her yeni oyun haftasında (maç sonrası) dönüşümlü 3 otomatik yedek; sezon geçişinde son iki sezonun yedeği.
- Yedekler ayrı işlemle yazılır: yedek başarısız olsa (ör. depolama dolu) ana kayıt etkilenmez. Manuel kayıtların üzerine otomatik yazılmaz.
- Bozuk kayıt tespiti: doğrulanamayan kayıt listede işaretlenir, açılmaz, diğer kayıtları engellemez.
- Kayıt adlandırma, kayıt türü/tarihi/kulüp önizlemesi, yalnızca yedekler için onaylı silme.
- Tarayıcı depolama kotası hatası anlaşılır Türkçe mesajla gösterilir; kalıcı depolama izni istenir.
- Maç ortası çıkışta maç durumunun korunması mevcut sistemle çalışmaya devam eder (uçtan uca testte doğrulandı).

### Testler
- `npm test`: 14 test dosyası, 68 test (13'ü Aşama 1 için yeni) – hepsi geçiyor.
- `scripts/web-smoke.cjs` (gerçek Chrome, masaüstü + mobil): 5/5 başarılı.
- Eski kariyer kaydı açılıp yeni sistemle bir hafta oynatıldı ve doğrulandı.

### Bilinen sınırlar (Aşama 1)
- Beraberlik oranı Süper Lig'de %29–30 (gerçek ≈%26). Kısmen rakip yapay zekâsının skor durumuna tepkisinden kaynaklanır; Aşama 2'deki rakip yapay zekâsıyla yeniden ayarlanacak.
- Korner sayısı hedefin biraz altında (8.1).
- 2D sahada deplasman takımının sağ/sol kanatları ayna görüntüsü değil (görselleştirme Aşama 3'te).
- Bu aşamada eklenen sakatlık oranı daha gerçekçi (maç başı ≈0.4); "Sakatlıkta duraklat" açıkken maç daha sık duraklayabilir.

## Aşama 2 – Akıllı yardımcı antrenör ⬜
Otomatik oyuncu değişikliği, skora göre otomatik taktik, gelişmiş rotasyon, uyarı paneli, rakip yapay zekâsı.
Altyapı hazır: maç içi kondisyon (`live.condition`), şut kaydı (`live.shotLog`), mevki uyumu (`slotFit`), en iyi ilk 11 (`bestEleven`).
Mevcut: rakip 60. dakikada gerideyse Gegenpress / 4-3-3; "Az" ve "Tam" rotasyon; sakat/cezalı oyuncu ilk 11'den otomatik çıkarılır.

## Aşama 3 – Taktik ve maç deneyimi ⬜
Oyuncu rolleri ve görevleri, taktik profilleri (Gegenpress, Tiki-taka vb. kısmen mevcut), özel diziliş kaydı, canlı görselleştirme, VAR, duran top organizasyonları, şut haritası ve analizler.
Altyapı hazır: hakem karakteri (`live.referee`), şut kaydı (konum, xG, sonuç), blok/direk/ofsayt/korner/büyük fırsat sayıları.

## Aşama 4 – Kadro yönetimi 🟡
Mevcut: haftalık antrenman günleri, bireysel odak, akademi, transfer (taksit, bonus, kiralık, opsiyon), fizyoterapist/gözlemci.
Yapılacak: sağlık merkezi ekranı, gelişmiş antrenman takvimi, scout görevleri ve raporları, oyuncu kişiliği ve görüşmeleri.

## Aşama 5 – Kariyer deneyimi 🟡
Mevcut: yönetim beklentisi ve değerlendirme, iş teklifleri, finans defteri, taraftar/yönetim göstergeleri, haber akışı.
Yapılacak: basın toplantıları, taraftar sistemi ayrıntıları, aylık/yıllık finans raporu, teknik direktör profili, dinamik dünya.

## Aşama 6 – Son kontroller ⬜
