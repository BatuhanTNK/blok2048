# Blok 2048 — zorluk dengelemesi

27 Ekim 2026

Hedef: **5×5 Zor → 6×6 Orta → 7×7 Kolay → 8×8 Rahat**. Dört tahtada da plan yapmanın karşılığı olmalı; komşu seviyeler arasındaki fark ölçülü kalmalı.

## Önceki sorunlar

- 8×8 yalnızca 1–3 karelik parçalar kullanıyor, her tepsiye zorunlu bir tek kare ekliyordu. Boş tahtada parçaların yaklaşık %34,5'i tek kareydi. Geniş alan, dolulukla küçülen parçalar ve küçük parçalara dönen yedek üretim birlikte aşırı destek oluşturuyordu.
- 5×5'in doluluk desteği ve küçük parça yedeği, bazı oyun tarzlarında 6×6'dan daha uzun oyunlar veriyordu. Tahta boyutu tek başına istenen sıralamayı sağlamıyordu.
- Petsiz 6×6 ve 7×7'de ilk kaydırmayı 6/7 tepsi beklemek erken kayıpları artırıyordu.
- 8×8 için blok kataloğu ve görülme yüzdeleri yoktu.

## Uygulanan kurallar

| Tahta | Seviye | Parça boyutu | İlk kaydırma | Sonraki kaydırmalar | Tepsi arama sınırı |
| --- | --- | --- | --- | --- | --- |
| 5×5 | Zor | 1–4 kare | 5 tepsi | 5 tepsi | 64 |
| 6×6 | Orta | 1–5 kare | 4 tepsi | 6 tepsi | 24 |
| 7×7 | Kolay | 1–6 kare | 4 tepsi | 7 tepsi | 48 |
| 8×8 | Rahat | 1–6 kare | 4 tepsi | 8 tepsi | 80 |

Her tepside en az bir tekli/ikili, 6×6 ve üzerindeki tahtalarda en fazla bir beşli/altılı var. Doluluk şekil ağırlıklarını ayrıca küçültmüyor. Üç parçanın yerleştirilebildiği bir tepsi sınırlı sayıda aranıyor; bulunamazsa çekilenler arasındaki en az bir hamlesi olan ilk tepsi seçiliyor. Yalnızca küçük parçalara geçen ayrı bir kurtarma havuzu yok. Arama bütçesi ve başlangıçta sığma kontrolü nedeniyle bu, her olası çözümü bulma garantisi değildir.

5×5'te küçük parçaların başlangıç payı hafif yükseltildi; buna karşılık sıkışınca verilen aşırı destek kaldırıldı. 6×6'nın başlangıç dağılımı korundu. 7×7'de ikili payı biraz artırıldı. 8×8'e dörtlüler, beşli çubuk/L/T/artı ve 2×3/3×2 altılı dikdörtgenler eklendi; 3×3 dokuzlu üretilmiyor.

Arama sayıları tek başına kolaylık ölçüsü değildir: boşluk, şekil havuzu ve kaydırma aralığıyla birlikte kalibre edildi. Sayı üretme ve birleşme kuralları aynı. Profiller `src/core.js` içindeki `BLOK_DIFFICULTY` altında bir arada tutuluyor.

## Gerçek üreticiden ölçülen parça payları

Her tahta için sabit tohumla 100.000 boş tahta tepsisi, yani 300.000 parça üretildi. Oranlar tek bir parçanın boyut payıdır; tepsi başına gelme olasılığı değildir. Oyun içindeki yerleştirilebilirlik kontrolü oranları değiştirir.

| Tahta | 1 kare | 2 kare | 3 kare | 4 kare | 5 kare | 6 kare |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 5×5 | %10,05 | %45,05 | %35,35 | %9,55 | — | — |
| 6×6 | %9,93 | %39,78 | %28,11 | %12,31 | %9,88 | — |
| 7×7 | %9,90 | %32,99 | %27,62 | %16,76 | %8,84 | %3,90 |
| 8×8 | %8,97 | %29,55 | %23,00 | %22,42 | %10,59 | %5,47 |

Yuvarlama nedeniyle satır toplamları %100'den çok az farklı olabilir.

## Ölçüm yöntemi

Aynı 100 tohum (1–100), her tahtada üç politika:

1. Rastgele geçerli hamle.
2. Hamlelerin %75'inde birleşme/boşluk gözeten, kalanında rastgele oynayan karma politika.
3. Her hamlede birleşme/boşluk gözeten dikkatli politika.

Politika, kalan parçaların sığmasını ve tek başına kalan boşlukları da değerlendiriyor. Kaydırma yalnızca yerleştirme kalmadığında kullanılıyor. Her oyun 4 başlangıç taşıyla başlıyor; sınır 600 yerleştirme.

Bu ölçüm oyuncu süresi veya kazanma garantisi değildir. Küçük tahtalarda kısa çizgiler daha erken birleşebildiğinden 2048'e erişim oranı tek başına zorluk sıralaması olarak kullanılmadı. Ortalama/medyan hamle, erken bitiş ve kaydırma baskısı birlikte incelendi.

## Aynı başlangıçlarla önce / sonra

| Tahta | Karma önce | Karma sonra | Dikkatli önce | Dikkatli sonra |
| --- | ---: | ---: | ---: | ---: |
| 5×5 | 130,44 | 99,37 | 206,81 | 142,06 |
| 6×6 | 123,39 | 137,25 | 182,13 | 196,34 |
| 7×7 | 118,07 | 162,11 | 225,79 | 259,69 |
| 8×8 | 600* | 191,22 | 600* | 314,59 |

*Eski 8×8'de karma ve dikkatli politikanın 100 oyununun tamamı 600 hamle sınırına ulaştı; gerçek ortalama bitiş uzunluğu ölçülemedi. Yeni ayarda bu testlerin tamamı sınırdan önce bitti.

## Ayar seçerken kullanılmayan 100 başlangıçla doğrulama

Tohumlar 1001–1100. Bu grup ayarlar seçildikten sonra çalıştırıldı; sonuçlara göre yeniden ayar yapılmadı.

| Tahta | Rastgele ort. hamle | Karma ort. hamle | Dikkatli ort. hamle | Karma medyan | Karma: 30 hamleden önce bitiş |
| --- | ---: | ---: | ---: | ---: | ---: |
| 5×5 | 24,41 | 91,00 | 136,92 | 99 | %26 |
| 6×6 | 35,37 | 136,72 | 199,27 | 152 | %13 |
| 7×7 | 37,96 | 147,12 | 259,07 | 146 | %9 |
| 8×8 | 44,69 | 190,53 | 311,61 | 188 | %0 |

Her üç politikada ortalama sıralaması 5×5 < 6×6 < 7×7 < 8×8 oldu. Karma politikada komşu tahta ortalamaları yaklaşık 1,08–1,50 kat; dikkatli politikada 1,20–1,46 kat aralığında. Tek tek tohumlarda veya her yardımcı ölçütte kesin sıralama beklenmez; örneğin 7×7'nin karma medyanı 6×6'dan biraz düşüktür.

## Poyraz ile kontrol

Gerçek pet kodu; başlangıç hediyesi, enerji tüketimi, yaklaşık 150 hamleden sonra uyuma ve seviye 10 bonusu dahil. Her seviye için 100 tohum × 4 tahta × 3 politika = 1.200 oyun. Oyuncunun cüzdanı veya kayıtları kullanılmadı.

| Tahta | Seviye 1 karma | Seviye 1 dikkatli | Seviye 10 karma | Seviye 10 dikkatli |
| --- | ---: | ---: | ---: | ---: |
| 5×5 | 122,65 | 144,57 | 144,24 | 156,07 |
| 6×6 | 164,62 | 208,64 | 189,18 | 217,04 |
| 7×7 | 201,54 | 288,68 | 232,31 | 305,65 |
| 8×8 | 232,92 | 326,35 | 258,96 | 350,75 |

Poyraz'ın iki seviyesinde de üç politikanın ortalamaları istenen sırada. Seviye 10 ilk hakkı 5×5'te 4, diğerlerinde 3 tepsiye indirir. Sonraki aralıklar yine tahta boyutundan bir eksiktir. Uyuma/geri çağırma bonusu aynı profilden hesaplanır.

## Kayıtlar, arayüz ve doğrulama

- Kayıtlı geçerli tepsi, tahta, skor, pati işaretleri ve cüzdan korunur. Yeni dağılım sonraki tepside başlar.
- Eski 6×6/7×7 kaydında yeni ilk hak eşiği aşılmışsa hak bir kez verilir; fazla tamamlanmış tepsiler sonraki hakka aktarılır. Tekrar açmak tekrar ödül vermez.
- 8×8 için 33 yönlü katalog ve yüzdeler eklendi; lobi/oyun başlıkları ve yardım metni güncellendi. Tek dosyalık HTML yeniden üretildi.
- Geometri, sınırlar, dağılım, oyun sonu, sayı toplamının korunması, kaydırma, pet yetenekleri ve kayıt geçişleri test edildi. 320×568, 390×844, 844×390 ve 1280×800 ekranlarda katalog, altılı yerleştirme ve kaydet/yükle kontrolü geçti.
- Genel oyun regresyonu altı ekran boyutunda geçti: 320×568, 360×640, 390×844, 430×932, 844×390 ve 1280×800. Fare/dokunmatik sürükleme, boyutlar arası ayrı kayıt, devam etme, sıfırlama ve tema denetlendi. Pet tarayıcı testleri ve tek dosyalık HTML de geçti. Önceden eski kayıt deposunu ve ses menüsü öncesi arayüzü bekleyen testler güncellendi; sürükleme ölçümü düzen oturduktan sonra yapılıyor.
- Masaüstü Node ölçümünde 8×8 tepsi üretiminin %95 süresi, %0/%60/%80/%90 dolu örneklerde en fazla yaklaşık 2,01 ms oldu. Bu telefon FPS ölçümü değildir.
- Son ayarlar için 4.800 oyun: iki petsiz 1.200'lük grup, Poyraz seviye 1 ve 10 için iki 1.200'lük grup. İlk durum için ayrıca 1.200 oyun; ara ayar denemeleri bu toplama dahil değil.

## Tekrar çalıştırma ve kanıt dosyaları

- `node scripts/test-difficulty.cjs`
- `node scripts/test-shape-balance.cjs`
- `node scripts/test-seven-shapes.cjs`
- `node scripts/analyze-difficulty.cjs`: varsayılan 20 tohum; PLAY_SEEDS, BOARD_SIZES, PET_MODE (none/fox1/fox10), MOVE_LIMIT ve REPORT_PATH ortam değişkenlerini destekler.
- `node scripts/test-difficulty-ui.cjs`: Playwright; PLAYWRIGHT_PATH ile paket, PREVIEW_URL ile yerel adres seçilir.
- `node scripts/build-preview.cjs`: katalog yüzdeleri, varlık sürümleri ve tek dosyalık HTML.

Ham raporlar: [önce](tmp/difficulty-2026-10-27/before-100.json), [sonra](tmp/difficulty-2026-10-27/after-100.json), [bağımsız doğrulama](tmp/difficulty-2026-10-27/validation-100.json), [Poyraz 1](tmp/difficulty-2026-10-27/fox1-100.json), [Poyraz 10](tmp/difficulty-2026-10-27/fox10-100.json), [üretim süreleri](tmp/difficulty-2026-10-27/generation-timing.json). Önceki çekirdek, yeniden karşılaştırma için aynı klasörde before-core.cjs olarak saklandı.
