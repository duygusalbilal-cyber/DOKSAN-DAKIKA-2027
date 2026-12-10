# DOKSAN DAKİKA 2027

Türkçe, çevrimdışı futbol menajerliği simülasyonu. GitHub Actions taşınabilir Windows uygulaması ve web/PWA paketi üretir.

## Kariyer

Kurgusal kariyerle başlayabilir veya 2026/27 OpenFootballBase paketinden ülke, lig ve kulüp seçebilirsiniz. Seçtiğiniz ek ligler aynı haftalarda simüle edilir. Oyun içi kupa ve yükselme kuralları kendi simülasyon formatını kullanır. Kaynak pakette eksik ligi ve kadroyu yapay isimlerle tamamlama işlemi yapılmaz.

Kariyer kayıtları menüsünde birden fazla kayıt açabilir, JSON dosyası içe ve dışa aktarabilir veya yedeği yeni bir kayıt olarak geri yükleyebilirsiniz. Web ve Windows profilleri ayrı yerel depolama kullanır. Profil ya da bilgisayar değiştirirken JSON dışa aktarma yoluyla kayıt taşıyabilirsiniz.

Maç haftasını hızlı oynayabilir veya canlı maç merkezine geçebilirsiniz. İki mod aynı maç kurallarını kullanır. Taktik, antrenman, transfer, finans, gelen kutusu, akademi ve sezon arşivi kariyer menüsündedir.

## Futbol verileri

Paket yalnızca repodaki Parquet dosyalarından üretilir. Dönüştürme sırasında SHA-256 özetleri, satır sayıları, kadro yeterliliği ve kaleci bulunması kontrol edilir. Paket kapsamı ile uyarılar web çıktısındaki `football-coverage.json` dosyasında bulunur. Kaynak ve lisans bilgileri `football-data/SCHEMA.md` ve `public/football-attribution.txt` dosyalarında tutulur.

Kaynakta bulunmayan futbolcu özellikleri, finans, oyun içi transferler ve akademi oyuncuları simülasyon verisidir. Paket doğrulanmış bir gerçek transfer geçmişi içermez.

## Derleme ve doğrulama

`DD27 Build and Test` iş akışı bağımlılıkları kilit dosyasından yükler, futbol verisini dönüştürür, Vitest ve TypeScript kontrollerini çalıştırır. Ardından web paketi ve Windows EXE üretilir. İş akışı web uygulamasını çevrimdışı açar ve paketlenmiş Windows penceresinin açıldığını doğrular.

Başarılı çalıştırmanın artefaktları `DD27-Windows` ve `DD27-Web` adlarıyla yayımlanır.
