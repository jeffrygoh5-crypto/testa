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
// Mode awal: analisis bebas.
await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Putih'), null, { timeout: 60000 });
ok(true, 'mesin Stockfish siap, mode analisis bebas');
await page.waitForFunction(() => document.querySelectorAll('#lines li').length === 3 && document.querySelector('#arrows polygon'), null, { timeout: 30000 });
ok(/kedalaman \d+/.test(await page.locator('#evaltext').textContent()), `analisis: 3 variasi, panah, ${await page.locator('#evaltext').textContent()}`);
await click('e2'); await click('e4');
await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Hitam'), null, { timeout: 30000 });
await click('e7'); await click('e5');
await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Putih'), null, { timeout: 30000 });
ok((await page.locator('[data-sq=e5]').textContent()) !== '' && (await page.locator('[data-sq=e4]').textContent()) !== '', 'analisis: bisa menggerakkan bidak putih dan hitam');
await page.click('#undoBtn');
await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Hitam'), null, { timeout: 30000 });
ok((await page.locator('[data-sq=e5]').textContent()) === '' && (await page.locator('[data-sq=e7]').textContent()) !== '', 'analisis: ulangi langkah mundur satu langkah');
// Mode belajar melawan mesin.
await page.selectOption('#mode', 'belajar');
await page.click('#newBtn'); await turn();
ok((await page.locator('#lines').isHidden()), 'mode belajar: daftar variasi disembunyikan');

// Tombol tidak boleh diam: ulangi langkah sebelum ada langkah memberi pesan.
await page.click('#undoBtn');
ok(/Belum ada langkah/.test(await page.locator('#feedback').textContent()), 'ulangi langkah tanpa riwayat memberi pesan');

// Mode belajar: e2e4 lalu menunggu penilaian dan balasan lawan.
await click('e2'); await click('e4');
await page.waitForFunction(() => document.getElementById('feedback').textContent.startsWith('e4:'), null, { timeout: 60000 });
await turn();
const fb = await page.locator('#feedback').textContent();
ok(/^e4: /.test(fb), `umpan balik langkah: "${fb}"`);
ok(/Evaluasi/.test(await page.locator('#evaltext').textContent()), 'evaluasi tampil');
ok((await page.locator('.sq.last').count()) === 2, 'langkah terakhir ditandai');

// Tombol ditekan saat mesin berpikir: harus ada respons, petunjuk muncul begitu siap, penilaian tidak hilang.
await click('d2'); await click('d4');
await page.click('#hintBtn');
ok(/sedang berpikir/.test(await page.locator('#feedback').textContent()), 'langkah terbaik saat mesin berpikir memberi pesan tunggu');
await turn();
const fb2 = await page.locator('#feedback').textContent();
ok(/^d4: .*Langkah terbaik: /.test(fb2) && (await page.locator('.sq.hint').count()) === 2, `petunjuk antrean muncul + penilaian tetap: "${fb2}"`);
await page.click('#undoBtn'); await turn();

// Ulangi langkah saat lawan sedang berpikir harus tetap jalan.
await click('g1'); await click('f3');
await page.click('#undoBtn'); await turn();
ok((await page.locator('[data-sq=g1]').textContent()) !== '' && (await page.locator('[data-sq=f3]').textContent()) === '', 'ulangi langkah saat mesin berpikir tetap mengembalikan kuda');

// Tombol petunjuk
await page.click('#hintBtn');
ok(/^Langkah terbaik: /.test(await page.locator('#feedback').textContent()) && (await page.locator('.sq.hint').count()) === 2, 'petunjuk langkah terbaik tampil');

// Ulangi langkah
await page.click('#undoBtn'); await turn();
ok((await page.locator('[data-sq=e2]').textContent()) !== '', 'ulangi langkah mengembalikan bidak ke e2');

// Seret bidak: e2 ke e4 dengan mouse.
const center = async (sq) => { const b = await page.locator(`[data-sq=${sq}]`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
await page.click('#newBtn'); await turn();
await page.locator('#board').scrollIntoViewIfNeeded();
await page.mouse.move(...await center('e2')); await page.mouse.down();
await page.mouse.move(...await center('e3'), { steps: 5 });
ok(await page.locator('.ghost').count() === 1, 'bidak terangkat saat diseret');
await page.mouse.move(...await center('e4'), { steps: 5 }); await page.mouse.up();
ok(await page.locator('.ghost').count() === 0, 'bidak dilepas');
// Menekan bidak saat mesin masih sibuk harus memberi pesan, bukan diam.
await page.mouse.move(...await center('d2')); await page.mouse.down(); await page.mouse.up();
ok(/Mesin masih berpikir/.test(await status()), `tekan bidak saat sibuk memberi pesan: "${await status()}"`);
await page.waitForFunction(() => document.getElementById('feedback').textContent.startsWith('e4:'), null, { timeout: 60000 });
ok(true, 'seret e2 ke e4 menjalankan langkah');
await turn();
// Seret ke petak tidak sah: bidak kembali.
await page.mouse.move(...await center('d2')); await page.mouse.down();
await page.mouse.move(...await center('a4'), { steps: 5 }); await page.mouse.up();
ok((await page.locator('[data-sq=d2]').textContent()) !== '' && (await page.locator('[data-sq=a4]').textContent()) === '', 'seret ke petak tidak sah: bidak kembali');

// Mode bantuan + main sebagai Hitam
await page.selectOption('#mode', 'bantu');
await page.selectOption('#color', 'b');
await page.click('#newBtn'); await turn();
ok(/Langkah terbaik: /.test(await page.locator('#feedback').textContent()), 'mode bantuan menampilkan langkah terbaik otomatis');
ok((await page.locator('[data-sq=a1]').boundingBox()).y < (await page.locator('[data-sq=a8]').boundingBox()).y, 'papan berputar: Hitam di bawah');

// Atur posisi di papan: susun skakmat dalam 1 (Ra8#), tanpa FEN.
const pick = (p) => page.locator(`#palette [data-p=${p}]`).click();
await page.click('#editBtn');
ok(await page.locator('#editor').isVisible(), 'editor posisi terbuka');
// Editor: seret langsung, tanpa hapus lalu tambah.
const dragPts = async (a, b) => { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(...b, { steps: 6 }); await page.mouse.up(); };
const txt = (sq) => page.locator(`[data-sq=${sq}]`).textContent();
await page.locator('#board').scrollIntoViewIfNeeded();
await dragPts(await center('e7'), await center('e5'));
ok((await txt('e7')) === '' && (await txt('e5')) !== '', 'editor: seret memindah bidak e7 ke e5');
const bb = await page.locator('#board').boundingBox();
await dragPts(await center('h7'), [bb.x + bb.width + 40, bb.y + 10]);
ok((await txt('h7')) === '', 'editor: seret keluar papan menghapus bidak');
const qb = await page.locator('#palette [data-p=wq]').boundingBox();
await dragPts([qb.x + qb.width / 2, qb.y + qb.height / 2], await center('d4'));
ok((await txt('d4')) === '♛\ufe0e' || (await page.locator('[data-sq=d4].p-w').count()) === 1, 'editor: seret dari palet menambah ratu putih di d4');
await page.click('#clearBtn');
await page.click('#analyzeBtn');
ok(/tepat satu raja/.test(await page.locator('#feedback').textContent()), 'papan kosong ditolak dengan pesan jelas');
await pick('wk'); await click('g1');
await pick('wr'); await click('a1');
await pick('bk'); await click('g8');
await pick('bp'); for (const sq of ['f7', 'g7', 'h7']) await click(sq);
await pick('wp'); await click('c3'); await click('c3'); // ketuk dua kali = hapus
ok((await page.locator('[data-sq=c3]').textContent()) === '', 'ketuk ulang menghapus bidak');
await page.selectOption('#editTurn', 'w');
await page.click('#analyzeBtn');
await page.waitForFunction(() => /Langkah terbaik: Ra8/.test(document.getElementById('feedback').textContent), null, { timeout: 30000 });
ok(/Langkah terbaik: Ra8/.test(await page.locator('#feedback').textContent()) && !(await page.locator('#editor').isVisible()), 'editor: analisis menemukan Ra8#');

// FEN (lanjutan): posisi skakmat dalam 1
await page.click('summary');
await page.fill('#fen', '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');
await page.fill('#fen', '6k1/5ppp/8/8/8/8/5PPP/1R4K1 w - - 0 1');
await page.click('#fenBtn');
await page.waitForFunction(() => /Langkah terbaik: Rb8/.test(document.getElementById('feedback').textContent), null, { timeout: 30000 });
ok(/Rb8/.test(await page.locator('#feedback').textContent()), 'FEN: menemukan Rb8# (skakmat dalam 1)');
await page.fill('#fen', 'bukan fen'); await page.click('#fenBtn');
ok(/tidak valid/.test(await page.locator('#feedback').textContent()), 'FEN tidak valid ditolak');

ok(errors.length === 0, `tanpa error JS (${errors.join('; ') || 'nol'})`);
// Seret dengan jari (sentuhan): konteks terpisah, event sentuh lewat CDP.
{
  const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } });
  const tp = await ctx.newPage();
  await tp.goto(url);
  await tp.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Putih'), null, { timeout: 60000 });
  await tp.locator('#board').scrollIntoViewIfNeeded();
  const cdp = await ctx.newCDPSession(tp);
  const ctr = async (sq) => { const b = await tp.locator(`[data-sq=${sq}]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const touch = (type, pt) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [pt] : [] });
  const t0 = Date.now();
  await touch('touchStart', await ctr('e2'));
  for (const sq of ['e3', 'e4']) await touch('touchMove', await ctr(sq));
  ok(await tp.locator('.ghost').count() === 1, 'sentuhan: bidak terangkat');
  await touch('touchEnd');
  await tp.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Hitam'), null, { timeout: 60000 });
  ok((await tp.locator('[data-sq=e4]').textContent()) !== '', 'sentuhan: seret e2 ke e4 menjalankan langkah');
  await tp.waitForFunction(() => document.querySelector('#arrows polygon'), null, { timeout: 30000 });
  ok(true, `panah langkah terbaik Hitam muncul dalam ${Date.now() - t0} ms`);
  const vw = await tp.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  ok(vw[0] <= vw[1], `layar HP 390px: tidak ada geser ke samping (${vw[0]} <= ${vw[1]})`);
  await ctx.close();
}
await browser.close(); server.close();
