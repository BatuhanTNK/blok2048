# Blok 2048 çalışma kuralları

- JavaScript/HTML/CSS web oyunu; Android paketi Capacitor 8 kullanır. Yeni bir oyun motoru veya UI framework'ü eklemeyin.
- Ana kaynaklar: `index.html`, `src/`, `assets/`. `src/core.js` oyun kuralları ve zorluk; `src/game.js` etkileşim ve kayıt; `src/pets.js` pet ekonomisi; `src/sound.js` ses; CSS dosyaları görünüm içindir.
- `www/`, Android'e kopyalanan web varlıkları ve `Blok 2048 - tek dosya.html` üretilen çıktılardır; doğrudan düzenlemeyin. Tek dosya için `npm run build:preview`, Android web varlıkları için `npm run android:sync` kullanın. Önizleme üretimi `index.html` içindeki varlık sürümlerini de günceller.
- APK/AAB yalnızca kullanıcı açıkça istediğinde oluşturulur. `android:sync` APK oluşturmaz.
- Mevcut kullanıcı değişikliklerini koruyun. Kayıt formatı, puan, pet ekonomisi ve zorluk davranışı değişiyorsa eski kayıtlarla uyumluluğu kontrol edin.
- Araçlar: Node.js 22+, Android derlemesi için Java 21 ve Android SDK 36. Bağımlılıklar `npm ci`, test tarayıcısı `npm run test:install` ile kurulur.
- `npm test`: mevcut 5 kural ve 7 tarayıcı test betiği. Yerel sunucu otomatik açılıp kapanır. `npm run test:core` ve `npm run test:browser` grupları ayrı çalıştırır.
- `npm run test:performance`: animasyon açık/kapalı kaydırma ve zincir profili; normal test grubundan ayrıdır. Gerçek Android FPS garantisi değildir.
- Tarayıcı testlerinin bir kısmı tek dosyalık HTML'i de doğrular; web kaynağı değişmişse önce `npm run build:preview` çalıştırın. Testler `preview-*.png` ve `tmp/` altındaki QA çıktılarını güncelleyebilir.
- Uzun oynanabilirlik simülasyonu ayrı ve isteğe bağlıdır: `node scripts/test-playability.cjs`; `BOARD_SIZE`, `PLAY_SEEDS`, `REPORT_SUFFIX` ile ayarlanır ve JSON raporu yazar.
- Android çentik/tam ekran, gezinme, arka plandan dönüş ve cihaz performansını bağlı cihaz/emülatörde doğrulayın. `adb devices -l` boşsa cihaz testini geçti saymayın.
- Kurulum ve komut ayrıntıları: `GELISTIRME.md`. Güncel denge: `ZORLUK-DENGESI.md`; README'deki eski sürüm notlarını güncel davranış sanmayın.
