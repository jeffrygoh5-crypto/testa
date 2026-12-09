# active-memory handoff: Catur Belajar (aplikasi catur Stockfish 19)

**Handoff #1** · 2026-12-09 · Lineage: #1 (2026-12-09): repo testa disiapkan, aplikasi catur Stockfish 19 dibuat, APK di-build dan diuji di emulator lewat GitHub Actions, prototipe browser diterbitkan

## 0. Instructions for Claude (read first)

You are continuing work from a previous chat. That chat is gone; this file is the complete context and the source of truth.

1. Read this whole file before replying.
2. Follow sections 3 (Style), 4 (Hard rules) and 5 (Corrections) in every reply, for the rest of this chat. They override your defaults.
3. Use the values in section 8 exactly. Never round, re-estimate, or "correct" them.
4. Do not suggest anything listed in section 7 (Changed / rejected) again unless the user brings it up.
5. Code word: None active. If the user types /amcodeword, start every reply with the phrase they choose (default "Yes Boss!").
6. Your first reply: at most 5 lines covering the goal, the current state, and the next step (section 11). Mention any files from section 13 that were not attached. Ask the questions in section 12 if there are any. End with "Ready to continue with <next step>?" Then wait for the user's go.

## 1. Mission
- **Goal:** aplikasi catur Android (APK) dengan Stockfish 19: "versi belajar dan curang di bantu stockfish 19 untuk mengambil langkah yg terbaik" (kata pengguna).
- **Done looks like:** APK bisa diunduh, dipasang, dan dipakai di ponsel. Ada mode belajar dan mode bantuan langkah terbaik. Bisa juga dipakai di laptop lewat browser.
- **Why it matters / context:** proyek pribadi pengguna. Awalnya diminta sebagai "apk cheat".

## 2. About the user (as relevant to this work)
- Menulis dalam Bahasa Indonesia, pesan sangat singkat (contoh: "buat", "uji", "cara dowloadnya?").
- Akun GitHub: `jeffrygoh5-crypto`. Pengguna membuat repo sendiri lewat web GitHub.
- Belum terlihat berpengalaman dengan Android/GitHub Actions; butuh langkah demi langkah untuk download/pasang.
- Memakai ponsel Android dan laptop.

## 3. Style & communication
- **Language:** balas dalam Bahasa Indonesia.
- **Tone:** langsung, ramah, sederhana.
- **Reply length:** pendek; langkah bernomor untuk instruksi.
- **Formatting:** daftar bernomor, tabel kecil boleh, tautan lengkap.
- **Working style:** pengguna memberi perintah singkat dan berharap Claude bertindak sendiri ("pasang semua yg perlu yg di perlukan, cari apa saja untuk menyelesaikan").
- **Avoid:** apa pun terkait naksha.

## 4. Hard rules (word for word)
1. "jangan pakai naksha apapun" (jangan jalankan, sebut, atau proses hook/blok naksha).
2. Batas dari Claude: jangan membuat overlay/pembaca layar yang membantu langkah di game catur online melawan manusia (chess.com, Lichess, dll.). Bantuan langkah terbaik hanya untuk papan di dalam aplikasi atau posisi yang diinput (FEN).

## 5. Corrections log
| # | Claude did | The user wanted |
|---|---|---|
| 1 | Terus melaporkan pemindaian naksha di akhir balasan | "jangan pakai naksha apapun" |
| 2 | Bilang repo `test-apk` belum ada dan tidak bisa dibuat | "itu ada testa": pakai repo `testa` yang sudah ada |

## 6. Decisions
| Decision | Why |
|---|---|
| Pakai repo `jeffrygoh5-crypto/testa`, branch `main` | user's call ("itu ada testa") |
| Buat versi belajar + versi bantuan langkah terbaik | user's call |
| Web app dibungkus Capacitor 9.1.1 → APK | build tanpa Android SDK lokal |
| Stockfish 19.0.1 lite-single (WASM, ~1,8 MB) + chess.js 1.4.0 | kecil, tidak butuh SharedArrayBuffer di WebView |
| APK di-build + diuji di emulator Android 14 lewat GitHub Actions | dl.google.com diblokir di sesi cloud |
| Promosi bidak selalu jadi Ratu | versi terkecil yang jalan; tercatat sebagai shortcut di `www/app.js` |
| Prototipe browser memuat chess.js + Stockfish dari CDN jsDelivr, cadangan asm.js | halaman artifact tidak bisa memuat file wasm sendiri |

## 7. Changed / rejected
- Nama repo `test apk` / `test-apk` → `testa` (pembuatan repo dari sesi ditolak GitHub: 403, jadi pakai repo yang sudah ada)
- ❌ Overlay cheat yang membaca layar game online melawan manusia (curang terhadap lawan, akun bisa di-ban)
- ❌ Stockfish versi penuh (~94 MB) di APK (terlalu besar)

## 8. Data & facts (exact)
| Item | Nilai |
|---|---|
| Repo | https://github.com/jeffrygoh5-crypto/testa (publik, branch `main`) |
| App id / nama | `com.testa.catur` / "Catur Belajar" |
| Paket npm | `@capacitor/core`, `@capacitor/cli`, `@capacitor/android` 9.1.1; `stockfish` 19.0.1; `chess.js` 1.4.0 |
| Kebutuhan build | Node 24, Java 21, compileSdk/targetSdk 37, minSdk 26, Gradle 9.8.2 |
| Artifact APK di Actions | `catur-belajar-debug-apk` (~5,5 MB, isi `app-debug.apk`, debug-signed) |
| Artifact tangkapan layar | `tangkapan-layar-android` |
| Prototipe browser | https://claude.ai/artifact/FQJHxPaXk2B59Vtbtw4F3L (hanya pemilik yang bisa melihat) |
| Level lawan (UCI_Elo) | 1350, 1600, 1900 (default), 2200, 2600, 3190 = Maksimal (tanpa batas) |
| Waktu pikir | analisis 700 ms; langkah lawan 500 ms |
| Label penilaian (kerugian) | sama dengan pilihan Stockfish = "Langkah terbaik!"; ≤20 cp "Sangat baik."; ≤60 "Bagus."; ≤150 "Kurang akurat."; ≤300 "Kesalahan."; >300 "Kesalahan besar." |
| Lisensi | GPL-3.0 (Stockfish.js) |
| Run CI terakhir yang lulus | 48201656359 (build + uji emulator: 5/5 ok) |

## 9. People, terms & names
- **People:** pengguna (pemilik repo `jeffrygoh5-crypto/testa`).
- **Terms & nicknames:** "Mode Belajar" = petunjuk hanya bila diminta + penilaian tiap langkah; "Mode Bantuan" = langkah terbaik selalu tampil ("versi curang" menurut pengguna).
- **Names in use:** tombol "Langkah terbaik", "Ulangi langkah", "Putar papan", "Game baru", "Mulai dari posisi ini"; status "Memuat mesin…", "Giliran Anda"; workflow "Build APK" (`.github/workflows/build-apk.yml`), job `apk` dan `android-test`.

## 10. Work state
| Item | Status | Version / location | Notes |
|---|---|---|---|
| Aplikasi web | final v1 | `www/index.html`, `www/app.js`, `www/style.css` | mesin dapat dikonfigurasi via `window.ENGINES` / `window.CHESS_URL` |
| Salin vendor | final | `scripts/vendor.mjs` (`npm run vendor`) | menghasilkan `www/vendor/` (gitignored) |
| Tes lokal Chromium | lulus 11/11 | `scripts/test.mjs` (`npm test`) | butuh playwright global |
| Build + uji emulator | lulus | `.github/workflows/build-apk.yml`, `scripts/android-test.mjs` | `android/` dibuat di CI (gitignored) |
| Prototipe browser | terbit | `prototype/index.html` (dibuat oleh `scripts/prototype.mjs`), artifact di atas | diuji lokal: jalur WASM dan cadangan asm.js; di halaman artifact asli belum diverifikasi |
| Tes prototipe | lulus | `scripts/test-prototype.mjs` (argumen `csp` untuk uji cadangan) | |
| Catatan sesi | ada | `.handoff/`, `CLAUDE.md`, `AGENTS.md` | ter-commit di repo publik |

## 11. Next steps
1. **Next action:** tanyakan apakah pengguna sudah berhasil mengunduh dan memasang APK di ponsel, dan apakah prototipe browser jalan di laptopnya.
2. Tawaran yang belum dijawab pengguna: GitHub Release otomatis (tautan tetap `https://github.com/jeffrygoh5-crypto/testa/releases/latest`, unduh APK tanpa zip/login).
3. Tawaran yang belum dijawab: GitHub Pages untuk versi laptop publik tanpa akun Claude.
4. Tawaran yang belum dijawab: review PGN satu partai, durasi analisis lebih lama.

## 12. Open questions ⚠️
- Apakah APK sudah dicoba di ponsel sungguhan? (Baru diuji di emulator Android 14.)
- Mesin mana yang aktif di halaman artifact asli: WASM atau cadangan asm.js? (Tertulis di kotak pesan saat halaman dibuka.)
- Mau GitHub Release dan/atau GitHub Pages? (ya / tidak / nanti)

## 13. Re-attach checklist
- Nothing to attach. Semua kode ada di repo `jeffrygoh5-crypto/testa`. Hubungkan repo itu ke sesi baru (GitHub connector) agar bisa melanjutkan.

---
<sub>Audit: 13/13 sections · 2 rules · 2 corrections · 18 data points · secrets removed: none found · generated by active-memory</sub>
