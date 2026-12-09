# Catur Belajar

Aplikasi catur Android dengan **Stockfish 19** (versi lite, WebAssembly). Aplikasi web yang dibungkus Capacitor menjadi APK.

## Fitur
- **Analisis bebas (mode awal):** gerakkan bidak putih dan hitam sesuka hati; mesin terus menganalisis, menampilkan panah langkah terbaik, bar evaluasi, kedalaman, dan 3 variasi terbaik.
- **Mode Belajar:** main melawan Stockfish; setiap langkah Anda dinilai (terbaik, bagus, kurang akurat, kesalahan) beserta langkah yang lebih baik. Tombol *Langkah terbaik* memberi petunjuk bila diminta.
- **Mode Bantuan:** langkah terbaik dan evaluasi selalu tampil di setiap giliran Anda.
- Level lawan 1350 sampai maksimal, pilih warna, ulangi langkah, putar papan.
- **Analisis posisi:** tempel FEN untuk bermain atau menganalisis dari posisi mana pun.

Aplikasi ini untuk belajar dan bermain melawan komputer. Jangan dipakai untuk membantu langkah di game online melawan manusia.

## Build APK
Push ke `main` menjalankan workflow **Build APK**. Unduh `app-debug.apk` dari *Artifacts* pada halaman Actions, lalu pasang di ponsel (izinkan sumber tidak dikenal).

## Pengembangan lokal
```bash
npm ci
npm run vendor   # salin Stockfish dan chess.js ke www/vendor
npm test         # uji e2e di Chromium (butuh playwright)
```
Untuk mencoba tampilannya, sajikan folder `www/` dengan server statis (`.wasm` harus bertipe `application/wasm`).

## Lisensi
Stockfish.js berlisensi GPL-3.0, jadi proyek ini juga GPL-3.0.
