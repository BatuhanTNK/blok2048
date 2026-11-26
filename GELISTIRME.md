# Geliştirme ve test

Node.js 22 veya üzeri gerekir. Android derlemesi ayrıca Java 21 ve Android SDK 36 kullanır.

```powershell
npm ci
npm run test:install
npm test
```

`npm test`, mevcut kural ve tarayıcı testlerini sırayla çalıştırır. Sunucuyu boş bir yerel portta kendisi başlatır ve sonunda kapatır. Başarısız betikleri topluca bildirir ve hata koduyla çıkar. Her betiğin üst süresi üç dakikadır.

| Komut | Kapsam |
|---|---|
| `npm run test:core` | Zorluk, oyun sonu, pati, yedili tahta ve şekil dengesi |
| `npm run test:browser` | Altı ekran boyutunda temel akış, güvenli alan, petler, zorluk arayüzü, ses ve anons |
| `npm run test:performance` | Animasyon açık/kapalı, kaydırma ve zincir senaryoları |
| `npm run build:preview` | Güncel kaynaklardan tek dosyalık HTML üretimi |
| `npm run android:sync` | Web paketini üretip Android projesine kopyalama; APK üretmez |

Kaynak değişikliklerinden sonra tarayıcı testlerinden önce `npm run build:preview` çalıştırın; bazı testler tek dosyalık HTML'i de denetler. Testler mevcut `preview-*.png` ve `tmp/` görsellerini güncelleyebilir. Bunlar oyuncunun gerçek kayıtlarını kullanmaz; ayrı test tarayıcı oturumları açılır.

Performans profili için örnek:

```powershell
$env:CPU_RATE = '4'
$env:BOARD_SIZE = '8'
npm run test:performance
Remove-Item Env:CPU_RATE, Env:BOARD_SIZE
```

Bu ölçümler masaüstü Chromium'a aittir. Android WebView, gerçek dokunma, gezinme çubuğu ve telefon performansı ayrıca cihazda denenmelidir.

## Capacitor rehberleri

Bu bilgisayardaki Codex skill dizinine Cap-go/capgo-skills deposundan beş rehber kuruldu: `debugging-capacitor`, `safe-area-handling`, `capacitor-performance`, `capacitor-testing`, `ios-android-logs`. Bunlar makineye özeldir; npm bağımlılığı veya oyuna eklenen kod değildir.

## Android kontrolü

`adb devices -l` ile bağlı cihazları kontrol edin. Telefon için USB hata ayıklamayı açın ve cihazdaki bilgisayar yetkilendirmesini kabul edin; alternatif olarak Android Studio Device Manager'dan emülatörü başlatın.

Cihazda güncel uygulama olduğunda açılış, çentik, dikey/yatay görünüm, üç tuşlu/hareketli gezinme, arka plandan dönüş, sürükleme, ses ve yoğun birleşme akışlarını kontrol edin. APK yalnızca açıkça istendiğinde üretilir.

## İlk doğrulama — 6 Kasım 2026

- Playwright 1.65.0 ve eşleşen Chromium kuruldu.
- Beş kural testinin tamamı ve yedi tarayıcı testinin altısı geçti. `npm test` mevcut güvenli alan sorunu nedeniyle hata koduyla biter; sonuç tamamen başarılı değildir.
- Ayrı performans testi dört senaryoda geçti (8×8, animasyon açık/kapalı, kaydırma/zincir). Bu masaüstü koşusunda %95 kare süresi yaklaşık 16,8 ms idi; Android cihaz ölçümü değildir.
- `test-safe-area.cjs`: 320×568 görünümünde üst 32 px / alt 16 px güvenli alanla tepsi alt sınırı yaklaşık 581,8 px oluyor; ekran yüksekliği 568 px. Ayrı kontrolde dört tahta boyutunda da tekrarlandı. `src/game.js` içindeki `fitBoard()` 180 px alt sınırına ulaşıyor. Oyun görünümü bu araç kurulumu kapsamında değiştirilmedi.
- Bu bilgisayarda Node.js 20.20.0 var. Web testleri çalıştı; Capacitor 8 için Android senkronizasyonu/derlemesinden önce Node.js 22+ kullanılmalı.
- ADB kurulu; `Medium_Phone_API_36.1` emülatörü tanımlı. Kontrol sırasında bağlı cihaz/çalışan emülatör yoktu; Android uygulaması cihazda doğrulanmadı.

## Android emülatör doğrulaması — 7 Kasım 2026

6 Kasım'da başlatılan kontrol 7 Kasım'da tamamlandı: Android API 36.1 `Medium_Phone_API_36.1` üzerinde 18/18 kontrol başarılı. Dikey WebView 411×914, yatay WebView 914×411 CSS pikseli.

- ADB dokunması ve sürüklemesiyle blok yerleşti; hamle 0→1, skor 0→7. Dört tahta boyutu dikeyde ekrana sığdı; pet bahçesi ve ayarlar açıldı.
- Emülatörün soğuk açılışı, uygulamanın arka plandan dönüşü ve işlemin kapatılıp yeniden başlatılması oyun kaydını korudu.
- Çentik simülasyonunda 48 px güvenli alan dikeyde üste, yatayda sola aktarıldı; tahta ve tepsi sığdı. Dikey görünüme dönüş geçti.
- Üç tuşlu ve hareketli gezinmede kenar kaydırması sistem çubuklarını gösterdi; yaklaşık dört saniye sonra gizlendiler.
- İncelenen oturumda çökme, ANR veya WebView JavaScript hatası görülmedi.

Test paketi 6 Kasım'da taşınabilir Node.js 22.23.4 ve Java 21 ile üretildi; 7 Kasım'da yeniden APK üretilmedi. APK imzası ve paket içindeki 14 web dosyası doğrulandı; güncel `src/` ve pet varlıklarıyla eşleşiyor. Sistem Node.js kurulumu değiştirilmedi.

Bu sonuç fiziksel telefon performansı/FPS veya sesin dinlenerek doğrulanması değildir; emülatör sessiz çalıştırıldı. Önceki 320×568 güvenli alan taşması bu kontrolde düzeltilmedi ve açık kalıyor.

Ayrıntılar ve ekran görüntüleri: [Android test raporu](tmp/android-check-2026-11-06/report.md), [kontrol sonuçları](tmp/android-check-2026-11-06/results.json).
