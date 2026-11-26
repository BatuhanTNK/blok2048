# Oyun Efektleri — Ahşap & Kristal Ses Paketi

Bu klasördeki tüm efekt dosyaları **Blok 2048** için sıfırdan ve özgün olarak üretilmiştir (`scripts/generate-sound-pack.py`). Dışarıdan lisanslı üçüncü parti kayıt içermez.

- **Ton ailesi:** Fa Majör pentatonik (sıcak gül ağacı marimba, ceviz/akçaağaç blok tıkırtıları, kalimba ve yumuşak kristal çanlar)
- **Format:** Mono 16-bit PCM WAV (`44.1 kHz` temel tahta vuruşları, `24 kHz` uzun melodik efektler), `src/effect-clips.js` içine çevrimdışı paketlenir (`node scripts/build-effects.cjs`)

| Dosya | Kullanım |
| --- | --- |
| `pickup.wav` | Bloğu tepsiden tutma — hafif akçaağaç tıkırtısı |
| `place.wav` | Bloğu tahtaya bırakma — tok ceviz tahta vuruşu |
| `merge.wav` | Eşit sayı birleşmesi — marimba + kristal tını (zincirde pentatonik yükselir) |
| `line.wav` | Dolu satır/sütun temizleme — yuvarlanan marimba & kristal arp akoru |
| `slide.wav` | Tahta kaydırma — cilalı ahşap blokların kayma sesi |
| `invalid.wav` | Geçersiz hamle — yumuşak çift boğuk ahşap tıkırtısı |
| `pati.wav` | Pati kazanımı — kalimba ve kristal parıltısı |
| `level.wav` | Pet yükseltme efekti — yükselen marimba & çelesta akoru |
| `over.wav` | Oyun sonu efekti — sakin inen ahşap kapanış |
