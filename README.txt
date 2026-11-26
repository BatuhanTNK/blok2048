BLOK 2048

Oyunu açmak için index.html dosyasına çift tıklayın.
Kurulum veya derleme gerekmez.

Kaynak dosyaları:
- index.html: oyun arayüzü
- src/styles.css: tasarım ve animasyonlar
- src/core.js: oyun kuralları, parça üretimi ve kaydırma
- src/game.js: arayüz, sürükleme, animasyonlar ve kayıt
- Blok 2048 - tek dosya.html: tüm kaynakları içeren taşınabilir sürüm

Güncel ayarlar:
5x5, 6x6, 7x7 ve 8x8 tahtalar.
Gelen sayılar en büyük taşın dörtte biriyle sınırlı (başlangıç sınırı 4).
Dolu çizgilerde eşit sayılar zincirleme birleşir.
Zorluk: 5×5 Zor → 6×6 Orta → 7×7 Kolay → 8×8 Rahat.
Başlangıçta petsiz 0 kaydırma hakkı; ilk hak 5×5’te 5, diğerlerinde 4 tepsi. Sonraki haklar tahta boyutuna göre 5/6/7/8 tepsi; depo sınırı 2.
4 hücreli ve daha büyük parçaların seçilme ağırlıkları azaltılmıştır.

Oyun kayıtları tarayıcının yerel depolamasında tutulur. Masaüstünden açılan
oyun, localhost üzerinde oynanan oyunun kaydını otomatik devralmayabilir.
Google Fonts internet varsa yüklenir; yoksa sistem yazı tipi kullanılır.
