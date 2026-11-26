# HTML lobi ve büyük tahta prototipi

İlk aşama tarayıcı arayüzüdür. Android kaynakları, web varlık kopyaları ve APK bu aşamada güncellenmez.

## Akış

1. Sayfa lobiyle açılır. Kayıt varsa boyutu ve skoru gösteren “Devam et” görünür.
2. 5×5, 6×6, 7×7 veya 8×8 kartına dokunmak o boyutun kayıtlı oyununu açar; kayıt yoksa yeni oyun başlar. Her boyut ayrı kaydedilir. Eski tek oyun kaydı ilk açılışta kendi boyutuna aktarılır.
3. Lobiye dönmek tahtayı korur. Sayfayı yenileyince de lobi üzerinden kayda devam edilir.
4. Görünüm ayarı (cihaz / açık / koyu), animasyon ayarı (açık / azaltılmış / cihaz), oyun açıklaması ve boyuta özel rekorlar lobide bulunur. Animasyonlar varsayılan olarak açıktır.
5. Yeni oyun düğmesi yalnızca açık boyutun kaydını sıfırlar. Hamle yapılmışsa onay istenir; diğer boyutların kayıtları korunur.
6. Lobinin üst bölümü kompakt tutulur. Son oyun kartında boyut, skor ve hamle sayısı; tahta kartlarında hücre sayısı, rekor ve kayıtlı oyunun skoru görünür. Bitmiş oyunlar “Sonucu gör” olarak işaretlenir.
7. Ayarlar açılır bir bölümdedir. Ayarlar yalnızca tahta kartlarının altındaki bölümden açılır. Görünüm görsel kartlarla, animasyonlar yan yana seçeneklerle belirlenir; radyo düğmeleri klavyeyle de kullanılabilir. Tahta kartları doğrudan oyunu açan düğmelerdir.

## Ekran kullanımı

Oyun ekranında üstte lobi, boyut, yeni oyun ve kompakt skor alanı; ortada kare tahta; altta ipucu, kaydırma kontrolleri ve üç parça bulunur. Tahta, iki yanda 8 piksel boşluk bırakarak genişler. Kısa ekranlarda diğer kontrollerin gerçek yüksekliği ve güvenli alanlar ölçülür; kalan alana sığan en büyük kare kullanılır. Yatay telefonlarda tahta solda, kontroller sağdadır.

Oyun kuralları değiştirilmez. Gizlenen tahtanın ölçüleri oyuna dönünce yeniden hesaplanır. Lobi açıkken ok tuşları oyuna hamle yaptırmaz.

## Deneme ve sonraki aşama

`index.html` veya `Blok 2048 - tek dosya.html` tarayıcıda açılır. Tek dosya çıktısını yenilemek için `node scripts/build-preview.cjs` çalıştırılır.

Tarayıcı kontrolleri: 320×568, 360×640, 390×844, 430×932, 844×390 ve 1280×800; dört tahta boyutu; sürükleyerek yerleştirme; kayıtla devam; sıfırlama onayı; tema kaydı; tek dosya HTML. Test betiği `scripts/test-preview.cjs`, Playwright gerektirir.

HTML görünümü kullanıcı tarafından denendikten sonra Android'e aktarım yapılır. O aşamada Capacitor eşitlemesi, gerçek cihazda güvenli alan ve dokunma kontrolü, ardından test APK'sı hazırlanır.
