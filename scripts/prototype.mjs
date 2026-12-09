// Gabungkan www/ menjadi satu halaman prototipe (prototype/index.html) yang memuat chess.js dan Stockfish dari CDN.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const cdn = 'https://cdn.jsdelivr.net/npm';
const config = {
  CHESS_URL: `${cdn}/chess.js@1.4.0/dist/esm/chess.js`,
  ENGINES: [
    { js: `${cdn}/stockfish@19.0.1/bin/stockfish-19-lite-single.js`, wasm: `${cdn}/stockfish@19.0.1/bin/stockfish-19-lite-single.wasm`, name: 'Stockfish 19 lite (WASM)' },
    { js: `${cdn}/stockfish@19.0.1/bin/stockfish-19-asm.js`, name: 'Stockfish 19 asm.js (cadangan, lebih lambat)' },
  ],
};
const search = 'Prototipe aplikasi catur Catur Belajar yang berjalan di browser dengan mesin Stockfish 19. Main melawan komputer di papan catur, langkah Anda dinilai, dan langkah terbaik bisa ditampilkan sebagai petunjuk. Ada mode belajar, mode bantuan, pilihan level lawan dan analisis posisi dari FEN. Mirip papan analisis catur online.';
let html = readFileSync('www/index.html', 'utf8')
  .replace('</title>', `</title>\n<meta name="claude:search" content="${search}">`)
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${readFileSync('www/style.css', 'utf8')}</style>`)
  .replace('<script type="module" src="app.js"></script>', () =>
    `<script>${Object.entries(config).map(([k, v]) => `window.${k}=${JSON.stringify(v)};`).join('')}</script>\n<script type="module">\n${readFileSync('www/app.js', 'utf8')}</script>`);
if (html.includes('src="app.js"') || html.includes('style.css')) throw new Error('Penggantian gagal');
mkdirSync('prototype', { recursive: true });
writeFileSync('prototype/index.html', html);
console.log(`prototype/index.html (${html.length} byte)`);
