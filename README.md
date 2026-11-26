# Blok 2048

Geliştirme ortamı, tek komutla testler ve Android kontrolü: [GELISTIRME.md](GELISTIRME.md).

9 Kasım 2026 pet netlik ve akıcılık düzeltmesi: ara karelerin renk ve şeffaflığı aynı hareket alanıyla işlenir; çift göz/yüz üreten kare karışımı ve 600 ms üst üste geçiş kaldırıldı. Her pet tek bir 384×384, 60 fps şeffaf WebM akışı oynatır; hareket değişimlerinde yeniden WebP çözülmez. Poyraz pati kaldırır/koşar, Bilge gözlüğüne dokunur/uçar, Fındık palamuduyla oynar; hepsi göz kırpar, zıplar, esner ve kısa mola verir. Portreye dokunmak zıplama ve kalp tepkisi verir. Uykuda net yastık görseli, hafif CSS nefesi ve Z harfleri kullanılır. Görünmeyen, arka planda kalan veya hareket ayarı kapalı petlerin video kaynağı bırakılır; medya oynatılamazsa sabit görsel korunur. Enerji, cüzdan ve kayıtlar değişmez. `node scripts/test-pet-motion.cjs` kaynak/tek HTML, gerçek video kareleri, mobil görünüm ve yaşam döngüsünü doğrular. Yerel tarayıcı ölçümleri gerçek Android FPS garantisi değildir.

8 Kasım 2026 pet animasyonları: Poyraz koşar, Bilge kanat çırpar, Fındık zıplayıp palamuduyla oynar. Üçü de uyutulunca kendi yastığında gözleri kapalı dinlenir; yükselen Z harfleri gösterilir. Her pet için ayrı uyanık/uyku WebP döngüsü vardır (384×384). Akıcılık düzeltmesinde dokuz kaynak pozdan 30 fps ara kareli döngüler üretildi; uzun kare beklemeleri kaldırıldı. Hareketli görsellerin gölgeleri ve pencere arkasındaki bulanıklık kaldırıldı; enerji güncellemeleri artık animasyon düğümlerini yeniden oluşturmuyor. Uyanıkken küçük parıltılar, uyandırılınca kısa esneme geçişi eklenir. Lobi, pet bahçesi, oyun içi portre ve enerji bitiş penceresi aynı görselleri kullanır. Animasyon kapalıyken, pet ekran dışında, pencerenin arkasında veya uygulama arka plandayken sabit PNG kullanılır. Enerji, ekonomi ve kayıt kuralları değişmez.

## Güncel zorluk dengesi — 27 Ekim 2026

**5×5 Zor → 6×6 Orta → 7×7 Kolay → 8×8 Rahat.** 8×8 artık 1–6 karelik 33 şekil kullanır; her tepside tekli/ikili ve en fazla bir beşli/altılı vardır. Tek kare zorunluluğu ve yalnızca küçük parçalara geçen yedek üretim kaldırıldı. İlk kaydırma 5×5'te 5, diğerlerinde 4 tepsi; sonraki aralıklar 5/6/7/8'dir. Pet bonusları bu ilk aralığı da temel alır. Profiller `src/core.js` içindeki `BLOK_DIFFICULTY` altında bir aradadır.

Ayar seçiminden bağımsız 100 başlangıçta dikkatli politika ortalamaları 137 / 199 / 259 / 312 hamle; karma politika 91 / 137 / 147 / 191 hamle. Son ayarlar 4.800 otomatik oyunla denetlendi. Bunlar gerçek oyuncu süreleri değildir. Ayrıntılı yöntem, dağılımlar, önce/sonra ve pet karşılaştırmaları: [ZORLUK-DENGESI.md](ZORLUK-DENGESI.md). Aşağıdaki geliştirme notları önceki ayarları da içerir; bu bölüm güncel kurallardır.

## Pet market HTML test sürümü

`index.html` veya `Blok 2048 - tek dosya.html` dosyasını tarayıcıda açın. Lobideki **Pet bahçesi** düğmesi marketi ve koleksiyonu açar. Poyraz ücretsizdir; Bilge 240, Fındık 320 Pati'dir. Petler özgün, şeffaf arka planlı karakter görselleri kullanır. Android APK bu değişiklik için üretilmedi.

23 Ekim 2026 pet tasarımı: lobi kartı, koleksiyon/market, oyun içi arkadaş özeti ve dinlenme penceresi yenilendi. Orman yeşili ve krem tonları açık/koyu temaya uyarlanır. Masaüstünde üç karakter yan yana, telefonda tek sütun görünür. **Keşfet** sekmesi yetenek ve sahiplenmeye, **Petlerim** enerji/deneyim ve yükseltmeye odaklanır. Seçili, dinlenen ve henüz sahip olunmayan petler ayrı durum etiketleri taşır. Oyun içi karakter görselleri her hamlede yeniden oluşturulmaz. Pet fiyatları, yetenekleri, cüzdan ve kayıt kuralları korunur.

Görseller `assets/pets/` altında; imagegen üretim bilgileri ve tam istemler [görsel kaynak notlarında](assets/pets/README.md). `scripts/build-preview.cjs` PNG, WebP ve WebM dosyalarını tek dosyalık HTML'e gömer; dosya başka konuma taşındığında da petler görünür. `scripts/build-web.cjs` aynı varlıkları çevrimdışı web paketine kopyalar.

- Bir yeni oyunda bir pet seçilir; kayıtlı oyun kendi pet ve seviye bilgisini korur. Satın alma/seviye değişiklikleri yeni oyunda uygulanır.
- Yeni parça başına patili hücre olasılığı: tüm tahta boyutlarında %8. En fazla bir hücre işaretlenir; yalnızca birleşen işaret başına 1 Pati kazanılır. Tepsi ödülü kaldırıldı. Aktif petin tepsi deneyimi 10 / 8 / 6 / 5 olarak korunur. Eski bakiye korunur; eski tahtalar ve mevcut tepsiler işaretsiz devam eder. İşaretler kayıtla saklanır.
- Poyraz başlangıçta bir hak verir; seviye 5'te depo 3, seviye 10'da hak kazanımı bir tepsi kısalır. Bilge skor, Fındık patili parça çıkma olasılığını göreli %5–15 artırır.
- Yükseltme mevcut seviye × 30 deneyim ve seviye × 40 Pati gerektirir; maksimum seviye 10'dur. Fazla deneyim korunur.
- 7 Kasım 2026 enerji dengesi: tepsi başına 0,5 enerji tüketilir; tam enerji yaklaşık 600 blok yerleştirmeye yeter. Uyku sırasında 15 saniyede 1 enerji yenilenir, sıfırdan tam dinlenme 25 dakika sürer; kapalı uygulamada da cihaz saatine göre hesaplanır. Erken uyandırma ücretsizdir. Sıfır enerjiyle son tepsi tamamlanınca pet otomatik uyur, oyun petsiz sürdürülebilir. Uyutma, petin kayıtlı oyunlardaki yeteneğini duraklatır; kazanılmış hakları silmez. Uyandırınca oyun ekranındaki Geri çağır düğmesi aynı peti oyun başındaki seviyesiyle geri getirir. Başlangıç kaydırması tekrar verilmez; başka pete geçilemez.
- Cüzdan, petler ve oyun kayıtları `blok2048.progress.v1` altında birlikte kaydedilir. Eski kayıtlar petsiz olarak okunur; klasik ve petli rekorlar ayrıdır. Tarayıcı verilerini temizlemek ilerlemeyi siler. Farklı HTML adresleri/tarayıcılar ortak kayıt garantisi taşımaz.
- Ekonomi değerleri ilk test ayarlarıdır; henüz gerçek oyuncu sürelerine göre dengelenmedi.

Tek dosyayı güncelleme: `node scripts/build-preview.cjs`. Kontroller: `node scripts/test-pets.cjs` (Playwright gerekir; `PLAYWRIGHT_PATH` paket yolunu, `TEST_HTML` farklı HTML girişini seçer). Testler ekonomi, pet yetenekleri, satın alma/yükseltme, uyku, eski kayıt geçişi, tükenme ve dört ekran boyutunu kapsar.

Block Blast tarzı parça yerleştirmeyi 2048 birleşmeleriyle birleştiren tarayıcı oyunu.

## Çalıştırma

index.html dosyasını tarayıcıda açın. Kurulum ve derleme gerekmez.

## Kaynaklar

- index.html: oyun arayüzü
- src/styles.css: tasarım ve animasyonlar
- src/core.js: oyun kuralları
- src/game.js: etkileşimler ve kayıt

## GitHub Pages

Repository Settings → Pages → Deploy from a branch → main → / (root) → Save.

## Oyun

5×5, 6×6, 7×7 ve 8×8 tahtalar; dolu çizgilerde zincirleme birleşme; tahta boyutuna göre 5/6/7/8 tepside bir kaydırma hakkı, en fazla 2 hak depolama. Büyük parçalar daha seyrek üretilir.

Kayıtlar tarayıcıda yerel olarak saklanır. Google Fonts erişilemezse sistem yazı tipi kullanılır.

## Android (Capacitor)

Paket kimliği: com.batuhantnk.blok2048. İlk Android sürümü: 1.0 (versionCode 1).

Güncel test sürümü: **1.7 (versionCode 8)**, `Blok-2048-v1.7-test.apk`.
1.7 üst şerit düzeltmesi (APK derlemesi, imzası ve paket kaynakları doğrulandı): Capacitor SystemBars'ın WebView sürümüne bağlı dış padding yönetimi kapatıldı. MainActivity WebView'u fiziksel ekran kenarında tutar; yalnızca kamera/çentik insets değerlerini CSS'e aktarır. Güvenli alan boşluğu html yerine body içinde tutulur, böylece sayfanın arka planı ekranın üstünden başlayarak çizilir ve kontroller çentiğin altında kalır. Java/kaynak derlemesi ve lint geçti (0 hata, 33 uyarı); `scripts/test-safe-area.cjs` dikey üst/alt ve yatay sol/sağ çentik payıyla tüm tahta boyutlarını doğrular. Gerçek cihaz doğrulaması yeni APK ile yapılmalıdır; APK yalnızca kullanıcı istediğinde oluşturulur.
1.6 başlık çubuğu düzeltmesi (APK derlemesi, imzası ve paket kaynakları doğrulandı): tam ekran pencere ayarı artık BridgeActivity başlıksız temayı kurduktan sonra uygulanır. Ana uygulama ve açılış temaları başlık/action bar oluşturmaz; splash sonrası tema açıkça başlıksız seçilmiştir. Java/kaynak derlemesi ve lint kontrolü geçti (0 hata); cihazda doğrulama bekleniyor. Yeni APK yalnızca kullanıcı istediğinde oluşturulur.
1.5 kare akıcılığı düzeltmesi (APK derlemesi, imzası ve web kaynaklarının eşleşmesi doğrulandı): blok konumu dış katmanda, birleşme büyümesi iç yüzeyde çizilir. Hareketler zamanlayıcı yerine Web Animations API'nin gerçek bitişiyle ilerler. Birleşmeler hücre bağımlılıklarına göre eşzamanlı gruplara ayrılır; büyük sonuç grupları kare başına en fazla 8 yüzey günceller. Yoğun hamlelerde aynı anda en fazla 4 büyüme efekti oynar; parçacıklar ve tek tek puan yazıları yerine halka ve toplam zincir bildirimi kullanılır. Skor her karede yeniden yazılmaz; ilerleme çubukları genişlik yerine transform ile hareket eder. Yeni APK yalnızca kullanıcı istediğinde oluşturulur.

Kare profili: `CPU_RATE=4 TRACE=1 MOTION=on node scripts/test-performance.cjs` (Playwright kurulumu ve yerel sunucu gerekir; isteğe bağlı `BOARD_SIZE=5/6/7/8`, `SCENARIO=slide/chain`). Dört kat CPU yavaşlatmalı 390×844 masaüstü Chromium'da başlangıç ölçümlerinde en uzun kare 50–117 ms aralığındaydı. Son 8×8 ölçümünde iki senaryonun %95 kare süresi 16,7–16,8 ms, en uzun kare yaklaşık 33 ms oldu; yoğun kaydırmada layout sayısı 48'den 16'ya indi. Profilin kendisi ek yük oluşturur, sonuçlar donanıma göre değişir ve gerçek Android'de sabit 60 FPS garantisi değildir. Telefona bağlı ADB cihazı bulunmadığı için cihaz/GPU ölçümü henüz yapılamadı.

1.4 tam ekran düzenlemesi: Android kamera/çentik alanına tam ekran çizimi açıldı; güvenli alanın arka planı siyah yerine uygulama rengiyle doldurulur. APK derlemesi, imzası ve paket içindeki web kaynaklarının eşleşmesi doğrulandı; Android lint: 0 hata, 34 uyarı; cihazda doğrulama bekleniyor. Yeni APK yalnızca kullanıcı istediğinde oluşturulur.
1.4 performans düzenlemesi: animasyon kapalı hamleler doğrudan son tahtayı çizer; bağımsız birleşmeler aynı anda oynar, zincir animasyonlarının toplam beklemesi sınırlandırılır. Zorunlu `offsetWidth` okumaları kaldırıldı; efekt sayısı en fazla 48, patlama başına parçacık sayısı 4. Puan yazıları animasyon kapalıyken üretilmez. Test: `scripts/test-performance.cjs` (Playwright; `PREVIEW_URL` ile yerel sunucu seçilebilir). 390×844 masaüstü Chromium ölçümünde yoğun kaydırma animasyon kapalı yaklaşık 1259 ms → 4 ms, açık 7421 ms → 1297 ms; bunlar animasyon beklemelerini de içeren hamle süreleridir, cihaz FPS ölçümü değildir. Altı ekran boyutunda mevcut testler ve yoğun kaydırma/zincir senaryolarında tahta-skor doğrulaması geçti. Gerçek Android cihaz performansı henüz doğrulanmadı.
Lobi, ekranı dolduran tahta, boyuta özel oyun kayıtları, tema/animasyon seçim kartları ve eğimli 2–4–8–16 uygulama simgesi içerir. Önceki test APK'sıyla aynı imzayı kullanır; güncelleme için uygulamayı kaldırmadan yeni APK kurulur.
1.2 sürümünde Android geçici sürükleyici tam ekran modu eklendi: durum ve gezinme çubukları gizlenir, ekran kenarından kaydırınca geçici olarak görünür ve Android tarafından tekrar gizlenir. Uygulamaya dönüşte, pencere odağı geri geldiğinde ve yön değişiminde tam ekran yeniden uygulanır.
1.3 sürümünde sürüklenen parça DOM'a eklenmeden önce konumlandırılır, hareketler ekran yenileme hızında birleştirilir ve hareketli gölge filtresi yerine hücre gölgesi kullanılır. Bekleyen hareket karesi bırakma/iptal sırasında temizlenir; bırakma konumu son işaretçi koordinatından hesaplanır.
1.3 derlemesi ve APK imzası doğrulanmıştır; altı ekran boyutunda oyun testleri ve dokunarak sürükleme/sabit tutma testi geçmiştir. 1.2 Android lint sonucu 0 hata, 34 uyarıdır. Gerçek cihazda titreme kontrolü beklenmektedir. Cihazda açılış, alttan kaydırarak gezinme çubuğunu gösterme ve otomatik gizlenmesi, arka plandan dönüş ve ekran döndürme de kontrol edilmelidir; hem üç tuşlu hem hareketle gezinme kullanılmalıdır.

Simge kaynakları `scripts/build-icon.py` ile oluşturulur (Pillow, fontTools ve Windows Segoe UI Bold gerekir). Android 8+ için vektör adaptive icon, eski sürümler için yoğunluğa göre PNG simgeler üretilir.

Gereksinimler: Node.js 22 veya üzeri, Java 21, Android Studio ve Android SDK 36.

Kurulum ve güncelleme:

```sh
npm ci
npm run android:sync
npm run android:open
```

Windows üzerinde deneme APK'sı: npm run android:apk

APK çıktısı: android/app/build/outputs/apk/debug/app-debug.apk
Bu APK geliştirme anahtarıyla imzalanır; mağaza yayını için ayrıca sürüm imzası ve AAB gerekir.

Oyun kaynağı index.html ve src/ klasörüdür. scripts/build-web.cjs bunları www/ içine kopyalar; Android paketinden çevrimiçi yazı tipi bağlantılarını çıkarır. www/ ve Android'e kopyalanan web dosyaları üretilen çıktılardır; doğrudan düzenlenmez.

Web ve Android kayıtları ayrı tutulur. Uygulama güncellemesi aynı paket kimliğiyle kurulduğunda yerel kayıt korunur; uygulamayı kaldırmak kayıtları silebilir.

Parça üretimi ilk düzene döndürüldü: tüm boyutlarda orijinal şekil ağırlıkları, doluluk desteği ve üç parçalı çözüm araması kullanılır. Büyük tahtalara özel parça büyütme ve küçük parça zorlamaları kaldırıldı. Kayıt sürümü 5, 8 tepsiye kadar ilerlemeyi saklar; eski kayıtlardaki hazır haklar korunur.

8×8 başlangıç desteği: oynayarak kazanılan ilk kaydırma 4 tepside, sonrakiler 8 tepside gelir. Poyraz seviye 10 ile ilk hak 3, sonrakiler 7 tepsidir; başlangıç hediyesi bu ilk hakkı tüketmez. Kayıt sürümü 6 bu aşamayı saklar.

Parça güvenlik sınırı: yeni tepsilerde en fazla 6 karelik parça ve tepsi başına en fazla bir 5–6 karelik parça üretilir. 3×3 (9 kare) üretimden çıkarıldı. Eski kayıttaki 9 karelik ve ikinci büyük parçalar 2×2'ye dönüştürülür; değerleri, pati işaretleri, skor ve cüzdan korunur.

Güncel rahat parça düzeni (tüm boyutlar): üretim en fazla 4 kareyle sınırlıdır. Her yeni tepside en az bir 1–2 karelik parça vardır. 1–2 kareliklerin ağırlığı 1,5; 4 kareliklerin ağırlığı 0,30 katsayısı ile ayarlanır. Kayıtlı 5/6/9 karelik parçalar değer ve pati işareti korunarak ikili parçaya küçültülür. build-preview.cjs kaynak içeriklerine göre varlık URL sürümlerini yeniler. GitHub origin/main (0eb6445) karşılaştırıldı; GitHub üzerinde yayın yapılmadı.

8×8 Rahat: 1–3 karelik parçalar, her yeni tepside en az bir tek kare. Kayıtlı 4+ karelik 8×8 parçaları ikili parçaya küçültülür. 5×5, 1–4; 6×6, 1–5; 7×7, 1–6 kare kullanır. Tekrarlanabilir 20 başlangıçlık otomatik test raporu: playability-8x8-relaxed.json.

Ses efektleri: Kenney Impact Sounds (CC0) paketinden kısa ahşap tutma/bırakma ve cam birleşme/çizgi vuruşları kullanılır; önceki Interface Sounds klipleri değiştirildi. Birleşme zincirinde en fazla dört vuruş üçer yarım ses yükselir; çoklu çizgi temizliğinde kısa vurgular yükselir. Başlangıçta efekt düzeyi %95, anons düzeyi %16, ana ses %45'tir; her kanal ayrı ayarlanabilir. Çizgi kutlaması ve 2048 anonsu efekt başlangıcından yaklaşık 0,10–0,12 saniye sonra başlar. Böylece blok vuruşuna öncelik verilir. Konuşmacı ve seri kuralları korunur. Kaynak/lisans/düzenlemeler: assets/sfx/SOURCES.md. node scripts/build-effects.cjs işlenmiş WAV dosyalarını src/effect-clips.js içine gömer; build-preview.cjs tek dosyalık HTML'e ekler. İlk etkileşim, ses düzeyi, sessize alma, arka planda durdurma ve ses desteklenmeyen cihazlarda sessiz çalışma korunur. Test: scripts/test-sound.cjs; sesin beğenilmesi ayrıca denenmelidir.

Ses stüdyosu (23 Ekim 2026): Ayarlar içinden ana ses, efekt ve anons düzeyleri ayrı kontrol edilir. Efekt/anons açma düğmeleri birbirinden bağımsızdır; seçimler tarayıcıya kaydedilir. 9 efekt ve 8 anons, örnek dinleme ve hangi olayda çaldığını açıklayan listelerle gösterilir. Karışımı dinle düğmesi dolu çizgi + Great! örneğini çalar; Örneği durdur iki kanalı da durdurur. Ses kapatma, sıfıra çekme, ayarları kapatma, oyuna geçiş ve arka plana alma, ilgili bekleyen örnekleri iptal eder. Varsayılan denge ve mevcut ses kayıtları korunur. Bu düzen index.html, tek dosyalık HTML ve www paketine uygulanır. Kontroller: node scripts/test-sound-settings.cjs, node scripts/test-sound.cjs ve node scripts/test-voice.cjs (Playwright; PLAYWRIGHT_PATH ile paket yolu seçilebilir).

Tek anons paketi: Super Dialogue Audio Pack (Dillon Becker, CC BY 4.0), yalnızca Meghan Christian kayıtları. Önceki üç paket ve paket seçimi kaldırıldı. Başlangıç: Ready + Let's go; ilk 2048: Woo; oyun sonu: Game over; pet yükseltmesi: Complete. New high score kaydı örnek menüsünde dinlenebilir. Kaynak ve dönüşümler: assets/voice/SOURCES.md. Çevrimdışı paketleme: node scripts/build-voice-clips.cjs ardından node scripts/build-preview.cjs.

Çizgi serisi anonsları: çizgi temizleyen hamlelerde Great → Wow → Woo → Great döngüsü ilerler. Araya en fazla iki çizgisiz hazırlık hamlesi girebilir; üst üste üçüncü çizgisiz hamle seriyi sıfırlar. Çizgi temizlenince hazırlık sayacı sıfırlanır. Tek hamlede birkaç satır/sütun temizlemek bir adım sayılır; komşu birleşmeleri tek başına anons üretmez. Yerleştirme ve kaydırma aynı kurala tabidir; geçersiz bırakma ve iptal edilen kaydırma sayaçları etkilemez. clearStreak (0–3) ve clearMisses (0–3) her tahtanın kaydında saklanır, yeni oyun ile sıfırlanır. Eski kayıtlarda eksik hazırlık sayacı sıfır kabul edilir. Sessize almak veya örnek dinlemek sayaçları değiştirmez. Seri anonsları 3,5 saniye bekleme kuralına takılmaz; yeni anons önceki sesi keserek üst üste binmeyi önler.
5x5 blok kataloğu: Blokları incele penceresi 22 şekli ve her yönün yaklaşık görülme payını gösterir. Aile toplamları bütün yönleri kapsar. Referans, boş tahtada en büyük taş 4 iken gerçek genTray üreticisinden sabit tohumla üretilen 100.000 tepsidir (300.000 parça); küçük parça garantisi ve yerleştirme denetimi dahildir. Oranlar tepsi başına en az bir kez görülme şansı değildir. Oyun ilerledikçe doluluk/boşluk ve çözüm araması oranları değiştirir. scripts/build-shape-chances.cjs referansı üretir; build-preview.cjs çekirdek değişince otomatik yeniler ve her iki HTML sürümüne ekler. Bu referans hesaplaması üretim ağırlıklarını değiştirmez.

5×5 ikili çapraz parçalar: diag-r (↘) ve diag-l (↙), iki hücreli 2×2 çapraz şekiller. İki yönün temel ağırlığı eşit (2,6); 100.000 boş tahta tepsisinde yaklaşık %7,63 / %7,50, toplam %15,13 pay ölçüldü. Önceki toplam yaklaşık %5,14 idi. Küçük parça garantisine iki karelik parça olarak katılır; doluluk/yerleştirme kontrolleri gerçek dağılımı değiştirir. 7×7 ve 8×8 şekil havuzları korunur. Katalog 9 aile ve 22 yönü listeler.

6×6, iki yönlü çaprazlar dahil 1–5 karelik şekiller kullanır. 6×6 kartında ayrı Blokları incele düğmesi vardır; ortak pencere seçilen tahta başlığıyla açılır. Yüzdeler 5×5 ve 6×6 için ayrı 100.000 tepsilik örneklemden hesaplanır (BlokShapeChances.bySize).

6×6 beş karelik parçalar: yatay/dikey beşli çubuk (h5/v5), dört yönde L (big-a..d), dört yönde T (t5-a..d) ve artı (plus5); 11 yeni yön, toplam 33 şekil ve 13 katalog ailesi. Her yeni tepside en fazla bir beşli ve en az bir tek/ikili parça bulunur. 6×6'da doluluk ağırlıkları azaltmaz; yerleştirme denetimi uygun olmayan tepsileri tekrar çeker. Yeni beşliler kayıtta korunur; 6×6 eski bir tepside birden fazla beşli varsa fazlası sayı ve pati işareti korunarak ikiliye küçültülür. MAX_PIECE_CELLS çekirdek, kayıt, katalog ve olasılık örnekleminin ortak sınırıdır.

6×6 denge ayarı: `src/core.js` içindeki `SIX_SHAPE_SIZE_WEIGHTS`, hücre sayısına göre göreli katsayıları tek yerde tutar: 1 → 2; 2 → 1,6; 3 → 1; 4 → 0,4; 5 → 0,7. Bunlar doğrudan yüzde değildir; şekillerin temel ağırlıkları ve üçlü tepsi kuralları son payı belirler. Gerçek üreticiyle 100.000 boş tahta tepsisinde ölçülen parça payları:

| Parça boyutu | Görülme payı |
| --- | ---: |
| 1 kare | %9,93 |
| 2 kare (çaprazlar dahil) | %39,78 |
| 3 kare | %28,11 |
| 4 kare | %12,31 |
| 5 kare | %9,88 |

Beşli parçaların önceki payı %20,04'tü; beşli içeren tepsiler %60,12'den %29,63'e indi. Oranlar boş tahta referansıdır; yerleştirilebilirlik denetimi oyun içindeki payı değiştirebilir. 5×5, 7×7 ve 8×8 üretimi aynı tohumlarla karşılaştırılarak korundu. 20 başlangıç × 2 oyun politikasıyla önce/sonra raporları `playability-6x6-before-balance.json` ve `playability-6x6-balanced.json`: rastgele yasal hamlelerde ortalama 12,6 → 17,5; birleşme ve boşluk gözeten politikada 118,8 → 201,2 hamle. Bu benzetim gerçek oyuncu deneyiminin yerine geçmez. Ayardan sonra `node scripts/build-preview.cjs` katalog yüzdelerini ve tek dosyalık HTML'i yeniler; `node scripts/test-shape-balance.cjs` dağılımı kontrol eder.

6×6 sıkışık tahta için orta zorluk: üç parçanın da sırayla yerleşebildiği tepsi araması en fazla 24 çekiliş yapar. Önceki 12 denemelik ayara göre destek artırıldı. Çözüm bulunamazsa bu çekilişlerde en az bir parçası sığan ilk normal tepsi kullanılır; hiçbiri sığmıyorsa ilk normal çekiliş kalır. Yalnızca tekli/ikili parçalara geçen yedek üretim kullanılmaz. Her tepside en az bir tekli/ikili ve en fazla bir beşli kuralı sürer; üç parçanın da yerleşmesi garanti edilmez. Boş tahta dağılımı ve diğer boyutlar aynı kalır. Oyuncunun %75 dolu örnek tahtasında 5.000 tepsilik testte tamamen yerleştirilebilir tepsiler %56,70 → %80,60; yalnızca küçük parçalardan oluşan tepsiler %44,80 → %61,64; dört/beş karelik parçaların toplam payı %10,19 → %4,62 oldu. `playability-6x6-crowded-harder.json` ve `playability-6x6-crowded-medium.json` aynı 20 başlangıç ve iki politikayla karşılaştırmayı saklar. Birleşme/boşluk politikasında 100 hamle başına kaydırma kullanımı 3,99 → 3,66; ortalama oyun uzunluğu 147,85 → 157,15 hamle. Bunlar otomatik benzetim sonuçlarıdır. Mevcut kayıt ve tepsi korunur; yeni üretim kuralı sonraki tepsilerde uygulanır.

7×7 genişletilmiş şekil havuzu: 1–6 kare, 33 şekil ve 13 katalog ailesi. Beş karelik çubuk/L/T/artı şekilleri ve iki altılı dikdörtgen (`r23`: 2×3, `r32`: 3×2) üretime katıldı. Altılı uzun çubuk ve 3×3 kare üretilmez. Her tepside en az bir tekli/ikili ve en fazla bir beşli veya altılı bulunur. Yerleştirme desteği 7×7'de 48, 6×6'da 24 denemedir; doluluk ağırlıkları ayrıca azaltmaz ve yalnızca küçük parçalara geçen yedek üretim yoktur. `SEVEN_SHAPE_SIZE_WEIGHTS` hücre sayısı katsayılarını tutar; temel şekil ağırlıkları ve tepsi kurallarıyla birlikte hedef dağılımı verir.

| 7×7 parça boyutu | Başlangıç hedefi | 100.000 boş tahta tepsisinde ölçüm |
| --- | ---: | ---: |
| 1 kare | %10 | %10,01 |
| 2 kare | %32 | %31,97 |
| 3 kare | %28 | %27,90 |
| 4 kare | %17 | %17,10 |
| 5 kare | %9 | %8,99 |
| 6 kare | %4 | %4,02 |

Lobide 7×7 için **Blokları incele** düğmesi vardır; iki altılı yönün her biri yaklaşık %2 gösterilir. Referans verisi `BlokShapeChances.bySize[7]` altında, şema sürümü 3'tedir. Kayıt okuyucu yeni şekilleri, değerleri ve pati işaretlerini korur; kurala aykırı ikinci beşli/altılı ikiliye küçültülür. Eski 7×7 oyunları sonraki tepsilerde yeni havuzu kullanır. 5×5/6×6/8×8 üretimi aynı tohumlarla karşılaştırıldı ve korundu. `node scripts/test-seven-shapes.cjs` şekil geometrisini, üretim paylarını, tepsi sınırlarını ve kaydet/yükle uyumunu doğrular. `playability-7x7-before-six-cells.json` ve `playability-7x7-six-cells.json` aynı 20 başlangıç × iki politika karşılaştırmasını saklar. Yeni düzende birleşme/boşluk politikasında ortalama 176,55 hamle ve 100 hamlede 4,13 kaydırma ölçüldü; 20 oyunun 16'sı 2048'e ulaştı. Eski düzende aynı politikanın 20 oyunu da 600 hamlelik test sınırına ulaştığından eski oyunların bitiş uzunluğu ölçülmedi. APK oluşturulmadı; HTML önizlemeleri güncellendi.

7×7 kolaylaştırma (23 Ekim 2026): çözüm arama sınırı 24'ten 48'e çıkarıldı. Başlangıç yüzdeleri ve şekiller korundu. On küçük boşluğu olan örnek sıkışık tahtada 3.000 tepsiyle, tamamen yerleştirilebilir tepsiler %50,57 → %75,67 oldu; beşli/altılı parçalar bu tahtada da gelmeye devam eder. `playability-7x7-six-cells-easier.json`, aynı 20 başlangıç ve iki politikayla sonraki ölçümdür: birleşme/boşluk politikasında ortalama 176,55 → 216,35 hamle, 100 hamle başına kaydırma kullanımı 4,13 → 3,91. Oyuncu deneyimi ayrıca denenmelidir. Mevcut tepsi korunur; yeni destek sonraki tepside başlar.
