# active-memory handoff: Catur Belajar (aplikasi catur Stockfish 19)

**Handoff #2** · 2026-12-09 · Lineage: #1 (2026-12-09): repo testa disiapkan, aplikasi catur Stockfish 19 dibuat, APK di-build dan diuji di emulator lewat GitHub Actions, prototipe browser diterbitkan; #2 (2026-12-09): editor posisi tanpa FEN, perbaikan tombol yang diam, drag-and-drop (permainan + editor), mesin dipercepat, review kode, 30 tes lulus

## 0. Instructions for Claude (read first)

You are continuing work from a previous chat. That chat is gone; this file is the complete context and the source of truth.

1. Read this whole file before replying.
2. Follow sections 3 (Style), 4 (Hard rules) and 5 (Corrections) in every reply, for the rest of this chat. They override your defaults.
3. Use the values in section 8 exactly. Never round, re-estimate, or "correct" them.
4. Do not suggest anything listed in section 7 (Changed / rejected) again unless the user brings it up.
5. Code word: Start every reply with exactly "Yes Boss!"
6. Your first reply: at most 5 lines covering the goal, the current state, and the next step (section 11). Mention any files from section 13 that were not attached. Ask the questions in section 12 if there are any. End with "Ready to continue with <next step>?" Then wait for the user's go.

## 1. Mission
- **Goal:** aplikasi catur Android (APK) + versi browser dengan Stockfish 19: "versi belajar dan curang di bantu stockfish 19 untuk mengambil langkah yg terbaik" (kata pengguna).
- **Done looks like:** APK jalan di ponsel. Mode belajar dan mode bantuan ada. Mesin cepat. Bidak bisa diseret. Posisi bisa diatur dengan mudah dan cepat. Pengguna: "aku mau projek ini di buat dengan sempurna tanpa bug apapun jika ada masalah lain di self solve".
- **Why it matters / context:** proyek pribadi pengguna. Awalnya diminta sebagai "apk cheat".

## 2. About the user (as relevant to this work)
- Menulis dalam Bahasa Indonesia dengan pesan sangat singkat, sering tanpa detail (contoh: "kok ini gk bisa drag and drop").
- Akun GitHub: `jeffrygoh5-crypto`.
- Memakai ponsel Android dan laptop. Mencoba prototipe browser di claude.ai dan mengirim tangkapan layar.
- Kurang suka langkah manual yang lambat. Ingin semuanya "gampang dan cepat".

## 3. Style & communication
- **Language:** balas dalam Bahasa Indonesia.
- **Tone:** langsung, ramah, sederhana.
- **Reply length:** pendek. Jelaskan apa yang berubah, apa yang sudah diuji, dan apa yang belum terbukti.
- **Formatting:** bagian tebal singkat (Cara kerjanya / Uji / Belum terbukti), daftar poin, tautan lengkap.
- **Working style:** bertindak sendiri tanpa banyak bertanya. Perbaiki masalah lain yang ditemukan ("self solve"). Uji dengan tes otomatis, bangun ulang prototipe, publikasikan artifact, commit dan push ke `main`.
- **Avoid:** apa pun terkait naksha. Jangan mengklaim "tanpa bug" tanpa bukti. Sebut yang belum diuji.

## 4. Hard rules (word for word)
1. "jangan pakai naksha apapun" (jangan jalankan, sebut, atau proses hook atau blok naksha).
2. Batas dari Claude: tidak membuat overlay atau pembaca layar, dan tidak membuat fitur khusus untuk memakai mesin diam-diam saat main online melawan manusia (chess.com, Lichess, dll.). Bantuan langkah terbaik hanya untuk papan di dalam aplikasi atau posisi yang diatur atau diinput. Ditegaskan lagi saat pengguna meminta editor yang "cepat melakukan apapun dalam kecurangan catur": editor dibuat cepat sebagai fitur analisis umum. Sebutkan batas ini sekali, singkat, tanpa ceramah.
3. Awali setiap balasan dengan "Yes Boss!" (kode kata aktif lewat /amcodeword).
4. Commit memakai trailer atribusi dari pengingat harness (Co-Authored-By + Claude-Session).

## 5. Corrections log
| # | Claude did | The user wanted |
|---|---|---|
| 1 | Terus melaporkan pemindaian naksha | "jangan pakai naksha apapun" |
| 2 | Bilang repo `test-apk` tidak bisa dibuat | "itu ada testa": pakai repo `testa` |
| 3 | Analisis posisi hanya lewat FEN | "buat kan versi gampang bagiab analisis posisi?" → editor posisi di papan, FEN jadi opsi lanjutan |
| 4 | Tombol "Langkah terbaik" dan "Ulangi langkah" diam saat mesin berpikir | "gk ada menunjukan feedback apa pon" → tombol selalu memberi pesan; petunjuk diantrekan; ulangi bisa saat mesin berpikir |
| 5 | Bidak hanya bisa diketuk | "aku mau pion bisa di drag" → drag-and-drop semua bidak, mouse dan sentuhan |
| 6 | Mesin 700 ms analisis / 500 ms lawan | "mesin berpikir langkahnya jangan lama banget aku mau cepat" → 300 ms / 200 ms |
| 7 | Drag tidak memberi tanda saat mesin sibuk | "kok ini gk bisa drag and drop" → pointer capture + pesan "Mesin masih berpikir, tunggu sebentar…" (penyebab asli belum terbukti) |
| 8 | Editor: harus pilih palet, ketuk, dan "Hapus" untuk memindah bidak | "aku gk suka harus dihapus sama di tambahkan seperti ini" → seret untuk pindah, seret dari palet untuk tambah, seret keluar papan untuk hapus |
| 9 | Catatan CLAUDE.md menyebut model yang salah di trailer | trailer mengikuti pengingat harness |
| 10 | Menahan klik 400 ms setelah seret (ketukan cepat ikut hilang) | hanya klik sisa seretan yang diabaikan (flag `skipClick` + `setTimeout`) |

## 6. Decisions
| Decision | Why |
|---|---|
| Repo `jeffrygoh5-crypto/testa`, branch `main`, push langsung ke `main` | user's call; workflow_dispatch butuh workflow di branch default |
| Web app + Capacitor 9.1.1 → APK, di-build di GitHub Actions | dl.google.com diblokir di sesi cloud |
| Stockfish 19.0.1 lite-single (WASM ~1,8 MB) + chess.js 1.4.0 | kecil, tanpa SharedArrayBuffer |
| Promosi selalu Ratu | shortcut tercatat di `www/app.js` |
| Drag pakai pointer events + `setPointerCapture` di `#board`; `touch-action: none` di papan dan tombol palet | satu kode untuk mouse dan sentuhan |
| Mesin 300 ms analisis, 200 ms lawan | user's call ("aku mau cepat"); penilaian lebih dangkal |
| Prototipe memuat chess.js + Stockfish dari jsDelivr, cadangan asm.js | halaman artifact tidak bisa memuat wasm sendiri |

## 7. Changed / rejected
- Nama repo `test-apk` → `testa` (403 saat membuat repo)
- Analisis hanya FEN → editor di papan + FEN di `<details>` "Pakai FEN (lanjutan)"
- 700/500 ms → 300/200 ms
- Editor ketuk + "Hapus" saja → seret langsung (ketuk tetap jalan)
- Penahan klik 400 ms → flag `skipClick`
- ❌ Overlay pembaca layar untuk game online melawan manusia
- ❌ Fitur khusus untuk curang saat main online melawan manusia
- ❌ Stockfish penuh (~94 MB) di APK

## 8. Data & facts (exact)
| Item | Nilai |
|---|---|
| Repo | https://github.com/jeffrygoh5-crypto/testa (publik, `main`) |
| Clone lokal | `/home/user/testa` |
| App id / nama | `com.testa.catur` / "Catur Belajar" |
| Paket | `@capacitor/*` 9.1.1; `stockfish` 19.0.1; `chess.js` 1.4.0 |
| Kebutuhan build | Node 24 (`/opt/node24/bin`), Java 21, compileSdk/targetSdk 37, minSdk 26, Gradle 9.8.2 |
| Artifact APK di Actions | `catur-belajar-debug-apk` (zip berisi `app-debug.apk`) |
| Prototipe browser | https://claude.ai/artifact/FQJHxPaXk2B59Vtbtw4F3L · slug `74a0b468-df66-4b1e-b92d-6dbd7b375f37` · versi terakhir `1796790145-ed2c` · read=owner (jangan isi `shared_live`) |
| Level lawan (UCI_Elo) | 1350, 1600, 1900 (default), 2200, 2600, 3190 = Maksimal |
| Waktu pikir | analisis 300 ms; lawan 200 ms |
| Label penilaian | sama dengan pilihan Stockfish = "Langkah terbaik!"; ≤20 cp "Sangat baik."; ≤60 "Bagus."; ≤150 "Kurang akurat."; ≤300 "Kesalahan."; >300 "Kesalahan besar." |
| Commit terakhir | `78884b8` "Editor posisi: seret untuk memindah, tambah dari palet, hapus dengan seret keluar papan" |
| Commit sebelumnya | `8efd1a0` (pointer capture + pesan sibuk), `53e5218` (mesin cepat + tes sentuhan), `b20ad1a` (drag), `803c6ad` (tombol) |
| Run CI terverifikasi | 48204714533 (803c6ad, emulator 5/5 ok), 48206720098 (b20ad1a, sukses), 48206961315 (53e5218, sukses) |
| Run CI belum dicek | untuk `8efd1a0` dan `78884b8` |
| Tes lokal | 30/30 lulus, dua kali berturut-turut |
| Lisensi | GPL-3.0 |

## 9. People, terms & names
- **People:** pengguna (pemilik repo `jeffrygoh5-crypto/testa`).
- **Terms & nicknames:** "Mode Belajar" = petunjuk saat diminta + penilaian langkah; "Mode Bantuan" = langkah terbaik selalu tampil ("versi curang" menurut pengguna); "pion" dipakai pengguna untuk bidak secara umum.
- **Names in use:**
  - Tombol: "Langkah terbaik", "Ulangi langkah", "Putar papan", "Game baru", "Atur posisi di papan", "Analisis posisi ini", "Hapus".
  - Pesan: "Mesin masih berpikir, tunggu sebentar…", "Belum ada langkah untuk diulang.".
  - CSS: `.ghost`, `.drag-from`.
  - Variabel di `www/app.js`: `drag`, `skipClick`, `canMove`, `edit`, `busy`, `gen`.

## 10. Work state
| Item | Status | Version / location | Notes |
|---|---|---|---|
| Aplikasi web | aktif | `www/index.html`, `www/app.js`, `www/style.css` | drag permainan + editor, pesan saat sibuk |
| Tes lokal | 30/30 lulus | `scripts/test.mjs` | mouse, sentuhan lewat CDP, editor drag, tombol |
| Tes prototipe | lulus | `scripts/test-prototype.mjs` (argumen `csp` untuk asm.js) | |
| Build + uji emulator | lulus sampai `53e5218` | `.github/workflows/build-apk.yml`, `scripts/android-test.mjs` | tes emulator belum menguji drag |
| Prototipe browser | terbit | `prototype/index.html` ← `node scripts/prototype.mjs` | versi `1796790145-ed2c` |
| Catatan sesi | ada | `CLAUDE.md`, `AGENTS.md`, `.handoff/`, file ini | |

Perintah tes: `cd /home/user/testa && npm run vendor && NODE_PATH=/opt/node22/lib/node_modules node scripts/test.mjs` (lebih dari 2 menit; pakai timeout besar).

## 11. Next steps
1. **Next action:** cek run CI untuk `78884b8` (`gh api repos/jeffrygoh5-crypto/testa/actions/runs?per_page=3`) dan laporkan apakah build APK + tes emulator lulus.
2. Tanyakan apakah drag sekarang jalan bagi pengguna, dan di mana (APK atau browser, laptop atau HP). Penyebab keluhan "gk bisa drag" belum pernah direproduksi.
3. Opsional: tambahkan langkah seret ke `scripts/android-test.mjs` agar drag teruji di WebView Android.
4. Tawaran lama yang belum dijawab: GitHub Release (tautan APK tetap), GitHub Pages, review PGN, analisis lebih lama.

## 12. Open questions ⚠️
- Drag tidak jalan di mana: APK atau prototipe browser, laptop atau HP? Bidak tidak terangkat, atau terangkat tapi tidak pindah?
- Apakah APK sudah dicoba di HP sungguhan? (Baru diuji di emulator.)
- Mau GitHub Release dan/atau GitHub Pages? (ya / tidak / nanti)

## 13. Re-attach checklist
- Nothing to attach. Semua kode ada di repo `jeffrygoh5-crypto/testa`. Hubungkan repo itu ke sesi baru.

---
<sub>Audit: 13/13 sections · 4 rules · 10 corrections · 22 data points · secrets removed: none found · generated by active-memory</sub>
