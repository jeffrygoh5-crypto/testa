// Uji ujung-ke-ujung di Chromium (butuh `playwright` terpasang): npm run vendor && npm test
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  try {
    const p = join('www', req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
    res.setHeader('Content-Type', types[extname(p)] ?? 'application/octet-stream');
    res.end(await readFile(p));
  } catch { res.statusCode = 404; res.end(); }
}).listen(0);
const url = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const ok = (cond, msg) => { if (!cond) { console.error('GAGAL:', msg); process.exitCode = 1; } else console.log('ok  -', msg); };
const status = () => page.locator('#status').textContent();
const turn = async () => { await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Anda'), null, { timeout: 60000 }); };
const click = (sq) => page.locator(`[data-sq=${sq}]`).click();

await page.goto(url);
await turn();
ok(true, 'mesin Stockfish siap, giliran Putih');

// Mode belajar: e2e4 lalu menunggu penilaian dan balasan lawan.
await click('e2'); await click('e4');
await page.waitForFunction(() => document.getElementById('feedback').textContent.startsWith('e4:'), null, { timeout: 60000 });
await turn();
const fb = await page.locator('#feedback').textContent();
ok(/^e4: /.test(fb), `umpan balik langkah: "${fb}"`);
ok(/Evaluasi/.test(await page.locator('#evaltext').textContent()), 'evaluasi tampil');
ok((await page.locator('.sq.last').count()) === 2, 'langkah terakhir ditandai');

// Tombol petunjuk
await page.click('#hintBtn');
ok(/^Langkah terbaik: /.test(await page.locator('#feedback').textContent()) && (await page.locator('.sq.hint').count()) === 2, 'petunjuk langkah terbaik tampil');

// Ulangi langkah
await page.click('#undoBtn'); await turn();
ok((await page.locator('[data-sq=e2]').textContent()) !== '', 'ulangi langkah mengembalikan bidak ke e2');

// Mode bantuan + main sebagai Hitam
await page.selectOption('#mode', 'bantu');
await page.selectOption('#color', 'b');
await page.click('#newBtn'); await turn();
ok(/Langkah terbaik: /.test(await page.locator('#feedback').textContent()), 'mode bantuan menampilkan langkah terbaik otomatis');
ok((await page.locator('[data-sq=a1]').boundingBox()).y < (await page.locator('[data-sq=a8]').boundingBox()).y, 'papan berputar: Hitam di bawah');

// FEN: posisi skakmat dalam 1 (Putih jalan: Qh5#? gunakan mate-in-1 sederhana)
await page.fill('#fen', '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');
await page.click('#fenBtn'); await turn();
ok(/Ra8/.test(await page.locator('#feedback').textContent()), 'FEN: menemukan Ra8# (skakmat dalam 1)');
await page.fill('#fen', 'bukan fen'); await page.click('#fenBtn');
ok(/tidak valid/.test(await page.locator('#feedback').textContent()), 'FEN tidak valid ditolak');

ok(errors.length === 0, `tanpa error JS (${errors.join('; ') || 'nol'})`);
await browser.close(); server.close();
