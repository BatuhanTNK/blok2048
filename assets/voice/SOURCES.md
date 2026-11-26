# Kutlama Melodileri & Pet Sevinçleri — Ahşap & Kristal Paketi

Bu klasördeki tüm kutlama melodileri **Blok 2048** için sıfırdan ve özgün olarak üretilmiştir (`scripts/generate-sound-pack.py`). Dışarıdan lisanslı seslendirme veya konuşma kaydı içermez.

- **Ton ailesi:** Fa Majör / Lidya pentatonik — stereo sıcak marimba, kalimba, kristal çanlar ve sevimli ahşap okarina pet sevinç tınıları
- **Format:** 44.1 kHz Stereo OGG Vorbis, `src/voice-clips.js` içine çevrimdışı paketlenir (`node scripts/build-voice-clips.cjs`)

| Dosya | Etiket | Kullanım |
| --- | --- | --- |
| `melody-ready.ogg` | Açılış esintisi | Yeni oyun açılışının ilk kalimba & marimba dokunuşu |
| `melody-begin.ogg` | Oyun başlangıcı | Yeni oyun açılışının parlak akoru ve pet selamı |
| `melody-combo.ogg` | 1. seri · Neşeli tını | Çizgi serisinin 1. adımı (marimba üçlüsü + Poyraz neşeli tınısı) |
| `melody-flawless_victory.ogg` | 2. seri · Kristal şelale | Çizgi serisinin 2. adımı (kristal arp + Bilge sıcak uyumu) |
| `melody-winner.ogg` | 3. seri · Büyük fanfar | Çizgi serisinin 3. adımı ve 2048 taşına ulaşma fanfarı |
| `melody-level_up.ogg` | Pet seviye coşkusu | Pet eğitimi tamamlanıp seviye atladığında çalan kutlama |
| `melody-new_highscore.ogg` | Yeni rekor parıltısı | Mevcut en yüksek skor geçildiğinde çalan altın parıltı |
| `melody-game_over.ogg` | Sakin kapanış | Oyun bittiğinde çalan yumuşak akşam marimbası |
