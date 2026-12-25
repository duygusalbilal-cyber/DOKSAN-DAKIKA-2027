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
- ~~Maç ortası çıkışta maç durumunun korunması~~ — yanlış raporlanmıştı; Aşama 2'de eklendi (aşağıya bakın).

### Testler
- `npm test` (Aşama 1 sonunda): 14 test dosyası, 68 test – hepsi geçiyordu.
- `scripts/web-smoke.cjs` (gerçek Chrome, masaüstü + mobil): 5/5 başarılı.
- Eski kariyer kaydı açılıp yeni sistemle bir hafta oynatıldı ve doğrulandı.

### Bilinen sınırlar (Aşama 1)
- Beraberlik oranı Süper Lig'de %29–30 (gerçek ≈%26). Kısmen rakip yapay zekâsının skor durumuna tepkisinden kaynaklanır; Aşama 2'deki rakip yapay zekâsıyla yeniden ayarlanacak.
- Korner sayısı hedefin biraz altında (8.1).
- 2D sahada deplasman takımının sağ/sol kanatları ayna görüntüsü değil (görselleştirme Aşama 3'te).
- Bu aşamada eklenen sakatlık oranı daha gerçekçi (maç başı ≈0.4); "Sakatlıkta duraklat" açıkken maç daha sık duraklayabilir.

## Aşama 2 – Akıllı yardımcı antrenör (0.10.0) ✅

### Yardımcı antrenör (`src/assistant.ts`, `src/AssistantPanel.tsx`, `src/managedMatch.ts`)
- Üç mod: **Manuel** (yalnızca uyarı), **Öneri** (öneri sunar, kullanıcı onaylar), **Tam otomatik** (izin verilen kararları uygular).
- Ayrı otomasyon izinleri: oyuncu değişikliği, taktik değişikliği, maç öncesi rotasyon, bildirimler. Ayarlar kariyer bazında kaydedilir;
  maç öncesi (Maç Merkezi ve Taktik ekranı) ve maç sırasında ("Yardımcı" sekmesi) değiştirilebilir.
- Değerlendirilen veriler: maç içi kondisyon, birikmiş yorgunluk, sakatlık, sarı/kırmızı kart ve faul sayısı, canlı oyuncu puanı,
  skor, dakika, rakip gücü, son 10–15 dakikanın topa sahip olma/şut/xG değerleri, rakibin hangi kanattan şut bulduğu,
  oyuncuların doğal mevkileri, kalan değişiklik hakkı ve penceresi.

### Akıllı otomatik oyuncu değişikliği
- Ayrı ayrı açılıp kapanan seçenekler: yorgun, sakat, sakatlık riski yüksek, ikinci sarı riski yüksek, düşük performans,
  skora göre, gençlere süre, yıldızları dinlendir, kaleciyi zorunlu olmadıkça değiştirme, değişiklikten önce onay iste.
- Ayarlanabilir kondisyon sınırı (%65), performans sınırı (6.0) ve başlangıç dakikası (60′). Sakatlık her dakika değerlendirilir.
- Yedek seçimi mevki uyumuna göre: en az "alternatif mevki" uyumu şart; sırf dinç diye yanlış mevkideki oyuncu alınmaz.
- Sarı kartlı her oyuncu çıkarılmaz: mevki, faul sayısı, rakip baskısı ve karar verme yeteneğinden ikinci sarı riski hesaplanır.
- Düşük performansa en az 30 dakika süre tanınır. Değişiklikler arasında bekleme süresi var; uygun olduğunda son bölüm için
  bir hak ve son pencere saklanır; 88. dakikadan sonra acil olmayan değişiklik yapılmaz.
- Kaleci yalnızca sakatlık, ciddi kondisyon düşüşü (%35 altı) veya kırmızı kartta değişir.
- 5 değişiklik / 3 pencere kuralı; devre arası ve başlama vuruşu pencere hakkı tüketmez; aynı dakikadaki değişiklikler tek pencere sayılır.
- Kırmızı kart: savunmacı veya kaleci atılırsa bir hücumcu çıkar, boşalan yere uygun yedek girer; diziliş (ör. 4-4-1) anlatıma yazılır.
- Her otomatik kararın gerekçesi canlı anlatımda: “70′ Yardımcı antrenör · Yiğit Sevim, kondisyonu %79 olduğu için taze güç Oğuz Tuncer ile değiştirildi.”

### Skora göre otomatik taktik
- Profiller: başlangıç taktiği, geride hücum (60′), beraberlikte güce göre risk veya puanı koruma (70–75′), bir farkla önde kontrollü oyun (75′),
  üç farkla önde tempo düşürme (70′), son dakika hücumu (85′), 10 kişi düzeni, eksik rakibe baskı, yoğun baskıya karşı savunma dengesi,
  kapanan rakibe karşı kanat oyunu. Değerler sabit kural değil; rakip gücü ve teknik direktör karakteri eşikleri kaydırır.
- Erken öne geçince tamamen savunmaya çekilmez. Kararlar arasında 8 dakika bekleme süresi var (kırmızı kart ve son dakika hariç).
- Kullanıcının elle yaptığı taktik değişikliği otomatik taktiği 15 dakika durdurur. "Başlangıç taktiğine dön" planı ve kilidi sıfırlar.

### Uyarı paneli
- Kondisyon, sakatlık, sakatlık riski, ikinci sarı, düşük performans, savunma zaafı, rakip taktik değişikliği, orta saha kontrolü,
  hücum üretkenliği, rakibin etkili olduğu kanat, değişiklik önerisi, diziliş önerisi, skor koruma, kalan değişiklik hakkı.
- Önem seviyeleri: düşük, orta, yüksek, kritik. "Uygula", "Reddet" ve kritik olmayanlarda "Daha sonra hatırlat" (10 dakika).
  Reddedilen uyarı tekrar gösterilmez; değişiklik önerisi olan oyuncu için ayrıca bilgi uyarısı çıkmaz.

### Akıllı rotasyon ve otomatik ilk 11 (`src/management.ts`)
- Seçenekler: rotasyon yok, az, dengeli, tam, genç ağırlıklı, önemli maç kadrosu, otomatik en iyi ilk 11.
- Maçın önemi (derbi, kupa, güçlü/zayıf rakip, şampiyonluk ve küme yarışı) rotasyon eşiğini değiştirir.
- "İlk 11'de sabitle" (📌) ile korunan oyuncular rotasyonda dinlendirilmez. Sakat/cezalı oyuncu rotasyon kapalıyken de ilk 11'den çıkar.
- Her rotasyon değişikliğinin nedeni gösterilir. Kulübe seçilmemişse mevki dağılımına uygun 9 kişilik kulübe (1 KL, 3 DF, 3 OS, 2 FV) kurulur.

### Rakip yapay zekâsı (`src/opponentAI.ts`)
- Teknik direktör karakterleri: hücumcu, savunmacı, genç odaklı, esnek, dengeli. Karakter ve kadro kalitesi diziliş ve başlangıç planını belirler.
- Yardımcı antrenörle aynı karar çekirdeği: skora göre taktik, yorgun/sakat oyuncu değişikliği, ikinci sarı riski, kırmızı kart düzeni.
- Esnek ve dengeli teknik direktörler gözlenen oyuna karşı önlem alır (topa sahip olan rakibe kontratak, yoğun prese uzun top).
- Rakip yalnızca sahada gözlenebilen veriyi kullanır; kullanıcının gizli taktik ayarlarını bilmez.

### Diğer düzeltmeler
- **Yarıda kalan maç artık kurtarılıyor.** (Aşama 1 raporunda bu özelliğin çalıştığı yazılmıştı; aslında yalnızca biten maçın
  sonucu korunuyordu.) Maç 5 dakikada bir, devre arasında ve duraklatıldığında kaydedilir; sayfa yenilenince aynı dakikadan,
  skor, değişiklik hakları, taktik ve yardımcı antrenör durumuyla duraklatılmış olarak devam eder. "Maçı bırak" kopyayı siler.
- Maç içi taktik ve değişiklikler kullanıcının kayıtlı ilk 11'ini ve başlangıç taktiğini artık değiştirmiyor.
- Maç içi kondisyon tüketimi gerçekçi seviyeye çekildi (maç sonu ortalama ≈%78).
- Canlı oyuncu puanı şut kalitesi, isabet, kilit pas, kurtarış ve faulleri de içeriyor.

### Kalibrasyon (Süper Lig, 3.000 maç, rakip yapay zekâsıyla)
Gol 2.79/maç · ev %43 · beraberlik %26 (Aşama 1: %29–30) · favori galibiyeti %75 · 7+ gollü maç %2.8.

### Testler
- `npm test`: 15 test dosyası, 86 test (18'i Aşama 2 için yeni) – hepsi geçiyor.
- Gerçek Chrome: öneri uyarısı → Uygula, 71′'de sayfa yenileme → aynı dakikadan devam, tam otomatik maç, tarayıcı konsolunda hata yok.
- `scripts/web-smoke.cjs`: geçiyor.

### Bilinen sınırlar (Aşama 2)
- Güçleri birbirine yakın liglerde (1. Lig, Premier Lig) beraberlik oranı ≈%30 (gerçek ≈%26–28).
- Rakip teknik direktörün kişisel geçmişi/ismi yok; karakter kulüp ve teknik direktör değişiminden türetiliyor.
- Uyarı paneli maç ekranında en fazla 4 bildirim gösterir.

## Aşama 3 – Taktik ve maç deneyimi (0.11.0) ✅

### Oyuncu rolleri ve görevleri (`src/roles.ts`)
- 24 rol: standart/libero kaleci; klasik, pasör, kesici stoper; standart, hücumcu, kanat, içe kat eden bek; ön libero, top kazanan,
  derin oyun kurucu, iki yönlü, merkez orta saha, ileri oyun kurucu, on numara; klasik kanat, içe kat eden kanat, iç forvet,
  hedef santrfor, fırsatçı golcü, komple forvet, sahte dokuz, pres yapan forvet.
- Her rolün uygun görevleri (savunma/destek/hücum) var. Rol ve görev maç motorunda: ünite katkısı (pas/hücum/savunma),
  şut ve fırsat payı, pres katkısı, topa sahipken ve değilken saha konumu. Oyuncunun role uygunluğu özelliklerinden yıldızla gösterilir.
- Eski kayıtlardaki "Oyun kurucu / Bitirici / Markajcı" rolleri yeni rollere eşlenir. Rakip takımlar mevkinin varsayılan rolüyle oynar.
- Test: fırsatçı golcü rolündeki santrforun şut payı sahte dokuza göre belirgin biçimde yüksek.

### Taktik profilleri, geçişler, konumlanma (`src/matchTactics.ts`)
- 11 hazır profil: Gegenpress, Tiki taka, Kontrollü pas oyunu, Kontratak, Kanat oyunu, Direkt futbol, Düşük blok, Yüksek pres,
  Dengeli futbol, Skor koruma, Son dakika hücumu. Her biri pres, tempo, pas yönü, genişlik, geçiş, savunma çizgisi ve konumlanmayı değiştirir.
- Geçişler: top kazanınca (kontra / topu tut), top kaybedince (karşı pres / geri çekil) motorda topa sahip olmayı ve kontra kalitesini etkiler.
- Topa sahipken önde konumlanma ile rakip topa sahipken savunma çizgisi ayrı ayarlanır ve sahaya yansır.

### Diziliş ve taktik kütüphanesi
- 12 hazır dizilişe ek olarak özel diziliş: satırlar (ör. 4-1-2-1-2) ve her yuvanın ayrıntılı mevkisi seçilip kaydedilir.
- Taktikler isimle kaydedilir/yüklenir (diziliş, plan, geçişler, roller, görevler); yükleme ilk 11'i değiştirmez.

### Duran toplar (`src/setPieces.ts`)
- Penaltı sırası (3 oyuncu), sol/sağ korner, yakın/uzak frikik kullanıcıları; korner (ön direk, arka direk, kısa korner, karışık)
  ve frikik (doğrudan şut, orta, ceza sahası dışı) organizasyonu; duran top savunması (alan, adam adama, karma).
- Organizasyon ve hava gücü farkı pozisyon kalitesini (xG) değiştirir. Atanan oyuncu sahada yoksa en uygun alternatif seçilir.

### VAR
- Gol incelemesi (atağın başındaki marjinal ofsayt, elle oynama), penaltı incelemesi (hafif temas iptali / kaçan penaltı),
  doğrudan kırmızı kart incelemesi (sarıya çevirme), yanlış oyuncuya kart. Hepsi motordaki gerçek pozisyona bağlı.
- VAR kapalıyken marjinal ofsayt golleri geçerli sayılır ve yanlış oyuncuya gösterilen kart düzeltilmez. Maç başı ≈0.25 inceleme, ≈0.09 iptal gol.
- Taktik → Duran toplar bölümünden açılıp kapatılır (varsayılan açık).

### Canlı maç görselleştirmesi ve izleme
- İkinci yarıda takımlar saha değiştirir; hücum yönü göstergesi. Rol ve görevler oyuncuların sahadaki yerini değiştirir.
- İzleme seçenekleri: tam maç, geniş özet, önemli anlar, sadece goller, hızlı simülasyon ve "Anında sonuç". Hepsi aynı dakika dakika
  motoru ve aynı yardımcı antrenör kararlarını kullanır; yalnızca oynatma hızı değişir.
- Mevcut: kırmızı kart gören oyuncu sahadan kalkar, değişiklikler anında yansır, forma renk çakışması önlenir, önemli an tekrarları.

### İstatistik ve analiz (`src/matchStats.ts`, `src/MatchAnalysis.tsx`, `src/matchReport.ts`)
- Takım istatistikleri: topa sahip olma, şut, isabetli, bloklanan, xG, xA, büyük fırsat, kaçırılan büyük fırsat, pas ve isabet oranı,
  kilit pas, orta, top kazanma/kaybı, ikili mücadele, hava topu, top kapma, pas arası, uzaklaştırma, kurtarış, faul, ofsayt, korner, kartlar, VAR iptali.
- Grafikler: şut haritası, ısı haritası, pas ağı, ortalama oyuncu konumları, hücum yönleri, momentum, dakikaya göre xG, kondisyon değişimi.
- Maç sonu raporu: neden kazandık/kaybettik/berabere kaldık, neden gol yedik, etkili ve yetersiz oyuncular, taktik değişikliklerinin
  sonucu (değişiklik öncesi/sonrası xG), sonraki maç önerileri. Kesin olmayan nedenler olasılık diliyle yazılır.
- Not: motor her dakikayı bir hücum evresi olarak simüle eder. İkili mücadele, hava topu, top kazanma ve orta sayıları bu evrelerin
  sonuçlarından sabit evre çarpanlarıyla türetilir (rastgele sayı değildir); pas isabeti pasörün yeteneği ve rakip presinden hesaplanır.

### Kalibrasyon (2.000–4.000 maç)
- Süper Lig: 2.77 gol, ev %43, beraberlik %24, favori galibiyeti (güç farkı ≥6) %79–82. Favori oranı hedefin üst sınırında;
  gerçek Süper Lig'de büyük takımlar zayıf rakiplere karşı benzer oranda kazanıyor (ör. 2023-24'te Galatasaray 38 maçta 33 galibiyet).
- 1. Lig: 2.35 gol (gerçek ≈2.6) ve beraberlik %31; Premier Lig: 2.58 gol, beraberlik %29.

### Testler
- `npm test`: 16 test dosyası, 99 test (13'ü Aşama 3 için yeni) – hepsi geçiyor.
- Gerçek Chrome: rol/görev seçimi, taktik profili, duran top ataması, taktik kaydetme, özel diziliş, hızlı izleme + anında sonuç,
  ikinci yarı saha değişimi, analiz sekmeleri, maç raporu; konsol hatası yok. `scripts/web-smoke.cjs` geçiyor.

### Bilinen sınırlar (Aşama 3)
- Rakip takımlar rol/görev ve duran top organizasyonu seçmez (mevki varsayılanları ve karışık organizasyon kullanılır).
- Maç içinde (canlı maç ekranından) rol değiştirilemez; roller Taktik ekranında ayarlanır.
- Pas ağı ve ortalama konum maç boyu ham saha koordinatıdır (devre değişimi için aynalanmaz).
- 1. Lig'de gol ortalaması gerçeğin biraz altında.

## Aşama 4 – Kadro yönetimi (0.12.0) ✅

### Antrenman (`src/training.ts`, `src/TrainingView.tsx`)
- 7 günlük takvim, 15 seans türü (kondisyon, taktik, bitiricilik, pas, duran top, maç hazırlığı, rejenerasyon, dinlenme…), 4 yoğunluk.
- Haftalık yük ve dinlenme günü kondisyon/yorgunluk/sakatlık riskine bağlıdır; eski kayıtlardaki gün listesi yeni takvime dönüştürülür.
- Bireysel program: özellik grubu, yeni mevki (tamamlanınca alternatif mevki olur), yeni rol (tamamlanınca rol uygunluğu artar), dinlenme.
- Antrenman özellik artışı oyuncu başına en fazla +8; hız yaş, kişilik, antrenör ve tesise bağlı. Haftalık antrenman raporu.
- **Takım uyumu** ve **taktik alışkanlık** maç motorunu küçük oranda etkiler (pas oyunu/savunma düzeni). Diziliş değişince alışkanlık yarıya iner.
- Maç hazırlığı ve duran top antrenmanı bir sonraki maçta küçük bonus verir.

### Sağlık merkezi (`src/health.ts`, `src/HealthCentre.tsx`)
- 8 sakatlık türü (temaslı/temassız), fizyoterapist süreyi ve iyileşmeyi kısaltır, aşırı yük ve yorgunluk sakatlık riskini artırır.
- Son haftasındaki oyuncu "erken dönüş" ile oynatılabilir; nüksetme olasılığı vardır. Oyuncu başına öneri ve bireysel dinlenme.

### Kişilik ve oyuncu ilişkileri (`src/personality.ts`, `src/relations.ts`, `src/RelationsView.tsx`)
- 9 kişilik özelliği (1–20): profesyonellik, hırs, liderlik, sadakat, disiplin, baskıya dayanıklılık, takım oyunculuğu, kararlılık, tutarlılık.
- Kadro statüsü (Yıldız / İlk 11 / Rotasyon / Yedek / Genç) ve beklenen süre; süre, sonuç, statü ve sözler moral ve ilişkiyi etkiler.
- Oyuncu istekleri (forma, görüşme, sözleşme), bireysel görüşmeler (haftada oyuncu başına bir kez), verilen sözlerin takibi (tutuldu/bozuldu).
- En fazla 3 doğal lider ve kaptan kötü sonuçlarda takım moralini korur; yeni transferler uyumu geçici düşürür.
- Takım konuşması: maç öncesi, devre arası ve maç sonu 10 seçenek; tepki oyuncunun kişiliğine ve skora göre değişir.

### Scout (`src/scouting.ts`, `src/ScoutView.tsx`)
- Bilgi düzeyi: kendi oyuncu %100, aynı lig ~%35, diğerleri ~%10. Bilgi düşükse yetenek, potansiyel ve özellikler aralık olarak görünür
  (transfer listesi, profil, karşılaştırma). Kişilik ve tam rapor yeterli gözlemden sonra açılır.
- 8 scout görevi (genç yetenek, ilk 11 seviyesi, ucuz fırsat, sözleşmesi biten, yüksek potansiyel…), mevki/ülke/süre seçimi; görev başına haftalık 4.000 €.

### Altyapı (`src/youth.ts`, `src/YouthView.tsx`)
- Gizli gelişim eğrisi (erken/normal/geç gelişen, duraklayan), haftalık U19 maçı, gelişim planı ve mentor (26+ yaş A takım oyuncusu).
- Potansiyel kesin değildir: süre almayan veya profesyonelliği düşük gençlerin potansiyeli aşınabilir.
- Seçme kalitesi tesis ve altyapı antrenörüne bağlı ve gerçekçi dağılımlıdır; 21 yaş altı oyuncular sezon sonuna kadar kiralık gönderilebilir.

### Transfer görüşmesi (`src/negotiation.ts`, `src/TransferCentre.tsx`)
- Kulüp teklifinde takas oyuncusu ve satıştan pay; oyuncu teklifinde forma sözü, maç başı ve başarı primi.
- Satıştan pay, oyuncu sonradan satıldığında kulübe otomatik ödenir; verilen forma sözü İlişkiler ekranında takip edilir.

### Düzeltilen hatalar
- Haftalık ilerlemede, maç primleri oyuncu süresi hesaplanmadan kullanıldığı için oluşabilecek çökme (Aşama 4 testleri yakaladı).
- Yaşı kaynak veride bulunmayan (0) oyuncular gelişim, scout ve kiralık hesaplarında 0 yaşında sayılıyordu; artık "bilinmiyor" olarak ele alınır.
- Kısa sakatlıklarda fizyoterapist etkisi yuvarlama nedeniyle kayboluyordu.
- Genel `input{width:100%}` kuralı onay kutularını tablo dışına taşıyordu.

### Testler
- `src/phase4.test.ts`: 13 test (antrenman yükü/takvim/programlar, sakatlık ve erken dönüş, kişilik, moral/söz/istek, takım konuşması,
  scout bilgi/aralık/görev, takas/satıştan pay/forma sözü, altyapı gelişimi/seçme/kiralık, Aşama 4 alanları olmayan eski kayıt uyumu).
- Toplam 112 test geçti; derleme, tarayıcı akış testi ve yeni ekranların Chrome görüntü kontrolü yapıldı.
- Motor (300 maç, Süper Lig): 2,81 gol/maç, %24,7 beraberlik, %39,3 ev galibiyeti — Aşama 3 değerleriyle uyumlu.

### Bilinen sınırlar (Aşama 4)
- Kişilik kaynak veride olmadığından oyuncunun özelliklerinden kararlı biçimde türetilir; gerçek kişilikle aynı olmayabilir.
- Diğer kulüplerin oyuncuları için sakatlık geçmişi tutulmaz; sağlık merkezi yalnızca kendi kadroyu kapsar.
- Transfer listesinde yeteneğe göre sıralama gerçek değeri kullanır; sıra, aralık gösterilen oyuncular için ipucu verebilir.
- Altyapı antrenörü ve scout görevleri yalnızca kullanıcının kulübü için çalışır; rakip kulüpler altyapı kararı vermez.

## Aşama 5 – Kariyer deneyimi (0.13.0) ✅

### Finans (`src/finance.ts`, Finans ekranı)
- Her hareket kategorili ve sezon/hafta damgalı: bilet, kombine, sponsorluk, yayın, forma, turnuva ödülleri, oyuncu satışları;
  oyuncu maaşları, teknik ekip maaşları, transfer, primler, tesis, stadyum, borç/taksit.
- Aylık ve yıllık raporlar (aylık defter, kayıt sınırına takılmaz). Haftalık kasa değişimi kayıtlarla birebir eşleşir (testli).
- Yeni gelir/giderler: forma ve ürün satışları, stadyum ve tesis giderleri, teknik direktör maaşı.
- Kombine satışı taraftar memnuniyeti ve itibara göre; kombine sahipleri iç saha maçlarında bilet ödemez.
- Yönetim her sezon transfer ve haftalık maaş bütçesi belirler; transfer ve sözleşme yenileme bu sınırlara uyar. Satış bonservisinin yarısı transfer bütçesine döner.

### Yönetim kurulu (`src/board.ts`, Yönetim Kurulu ekranı)
- Haftalık güven: sonuç (rakip gücüne göre), lig hedefi, kasa ve zarar, taraftar, baskı.
- Güven 30'un altına düşünce yazılı uyarı ve 5 haftalık süre; düzelmezse veya güven 10'un altına inerse görevden alma.
- İkincil sezon hedefleri: sezonu kârla kapatmak, 21 yaş altına 1000 dakika. Sezon sonu değerlendirmesine eklenir.
- Talepler (sezonda bir kez): transfer bütçesi, maaş bütçesi, antrenman tesisi (8 hafta), stadyum kapasitesi (16 hafta). Reddedilen talep güveni 2 düşürür.
  Eski doğrudan stadyum/tesis yatırım düğmeleri bu taleplerle değiştirildi.

### Basın, taraftar, haberler (`src/press.ts`, `src/fans.ts`, Basın ve Haberler ekranı)
- Maç öncesi ve sonrası basın toplantısı: duruma göre 3 soru (performans, derbi, hakem/VAR/penaltı, transfer söylentisi, öne çıkan veya kötü oynayan oyuncu,
  sakatlıklar, sezon hedefi, taktik, yönetim). Cevaplar moral, taraftar, yönetim, itibar, baskı ve ilgili oyuncunun moralini sınırlı ölçüde etkiler.
  Yardımcı antrenörü göndermek de mümkün (küçük itibar kaybı).
- Taraftar: memnuniyet (rakip gücüne göre beklenti, derbide iki kat etki, büyük farklar), tribün doluluğu, kombine, forma satışları,
  yıldız transfer heyecanı (yıldız satışında tepki), derbi beklentisi, kötü seride protesto ve iyi seride coşku mesajları (tekrarsız).
- Haber akışı: maç sonuçları, ligdeki öne çıkan skorlar, transferler, sakatlıklar, teknik direktör değişiklikleri, rekorlar, basın ve taraftar.

### Teknik direktör kariyeri (`src/managerCareer.ts`, Teknik Direktör ekranı)
- Profil: itibar, maç/G/B/M, galibiyet yüzdesi, goller, kupalar, kariyer geçmişi (kulüp, dönem, ayrılış nedeni), favori taktik,
  en farklı galibiyet/mağlubiyet, derbi performansı, sözleşme, kariyer kazancı.
- Olaylar: başarılı sezonda sözleşme uzatma teklifi veya %10 maaş artışı; sona eren sözleşme güven düşükse uzatılmaz;
  hedefini tutan teknik direktöre sezon içinde başka kulüp teklifi (3 hafta süreli); yüksek itibarda milli takım teklifi; istifa; görevden alma.
- Kulüp değişince futbol dünyası, sezon geçmişi, oyuncu gelişimleri, kariyer kaydı, haberler ve gelen kutusu korunur.

### Dinamik dünya (`src/world.ts`)
- Rakip kulüpler haftalık gelir/gider ile bütçe yönetir; mali sıkıntıdaki kulüp transfer döneminde en değerli oyuncusunu satar.
- Ligin son üçünde art arda kaybeden kulüpler sezon içinde teknik direktör değiştirir (yeni ad ve oyun anlayışı). Sezon sonu değişiklikleri de yeni ad alır.
- Rekor haberleri: sezonun en farklı skoru, 10+ maçlık yenilmezlik serileri, 10/15/20/25/30 gol eşikleri.
- Mevcut rakip transferleri ve sezon arası oyuncu gelişimi korunur.

### Gelen kutusu (`src/inbox.ts`)
- 12 kategori, 3 öncelik (bilgi, önemli, karar gerekli). Okundu/okunmadı, arşiv, kategori ve okunmamış filtresi, tümünü okundu say.
- Karar gerektiren teklifler üstte, Kabul et / Reddet düğmeleriyle. Aynı mesaj 6 hafta içinde tekrar eklenmez.
- Eski haberler ilk açılışta okunmuş olarak aktarılır.

### Düzeltilen hatalar
- Türkçe "İ" harfiyle başlayan mesajlar (ör. "İş teklifi") sınıflandırmada yakalanmıyordu.

### Testler
- `src/phase5.test.ts`: 22 test (kategori/rapor/kasa eşleşmesi, bütçe sınırları, yönetim talepleri ve proje tamamlanması, basın soruları ve etkileri,
  taraftar etkileri ve tekrarsız protesto, uyarı ve görevden alma, kariyer kaydı, kulüp değişimi, sözleşme ve kupa, rakip TD değişikliği,
  mali sıkıntı satışı, rekor tekrarı, gelen kutusu, Aşama 5 alanları olmayan eski kayıtla tam sezon ve sezon geçişi).
- `management.test.ts`'teki haftalık finans testi sabit satır sayısı (5) yerine satır içeriğini kontrol edecek şekilde güncellendi (yeni gider/gelir satırları nedeniyle).
- `scripts/careerSeason.ts`: gerçek verili kulüple çok sezonluk denetim (finans, taraftar, yönetim, dünya, gelen kutusu, hafta süresi).
  Galatasaray 2 sezon: rakip bütçeleri sezonda ortalama +1,3 milyon € değişiyor; haftalık ilerleme ~80–90 ms.

### Bilinen sınırlar (Aşama 5)
- Ekonomi ölçeği Aşama 5 öncesinden gelir: bilet ve yayın gelirleri oyuncu maaşlarına göre yüksektir (maaşlar gerçeğin altında). Kapsamlı yeniden dengeleme ayrı bir iş.
- Milli takım görevi itibar ve gelir sağlar; milli maçlar ayrıca simüle edilmez.
- Rakip kulüplerin işletme giderleri tek bir oranla modellenir (gelirin yaklaşık %22'si kasada kalır).
- Aşama 5 öncesi finans hareketleri raporlara dahil edilmez; eski kariyerlerde teknik direktör istatistikleri yalnızca mevcut sezonun oynanmış maçlarından başlar.
- Eski "basın toplantısı / soyunma odası / oyuncuyla görüş" düğmeleri kaldırıldı; yerlerini yeni basın toplantıları ile Aşama 4'teki takım konuşmaları ve bireysel görüşmeler aldı.

## Aşama 6 – Son kontroller ✅

### 3B maç özeti (`src/Highlight3D.tsx`)
- Maç duraklayınca veya bitince “3B özeti izle” düğmesi motorun kaydettiği golleri ve kurtarışları sırayla oynatır.
- Oyuncu konumları, şut noktası, topun yönü, forma renkleri ve golü atan oyuncu maç kaydından gelir. Pas öncesi koşular, kalecinin uçuşu ve sevinç görsel tamamlamadır; sonucu değiştirmez.
- Yayın kamerasının ardından kale arkasından ağır çekim tekrar gelir. three.js yalnızca özet açılınca yüklenir (yaklaşık 133 kB gzip).

### Sırayla oynama (`src/coop.ts`, `src/CoopView.tsx`)
- 2–3 teknik direktör aynı takımı aynı kayıttan dönüşümlü yönetir; sıra her maçta ya da 2, 3, 5 maçta bir değişir.
- Her maçın sonucu o maçı yönetene yazılır, maç başı puana göre sıralama tutulur.
- Kayıt dosya olarak gönderilebilir. Geri gelen dosya yeni kayıt açmaz, aynı kaydın üstüne yazılır (öncesinde yedek alınır).

### Kontroller
- Tür denetimi, bütün birim testleri (50 sezonluk dayanıklılık testi dahil) ve üretim derlemesi.
- Tarayıcıda uçtan uca: yeni kariyer, sırayla oynama, maç, anında sonuç, 3B özet, sonucu kaydetme, sıra devri.

