// Uji prototipe: CDN dialihkan ke node_modules. Mode "csp" meniru kebijakan yang memblokir fetch lintas host,
// sehingga mesin WASM gagal dan cadangan asm.js harus dipakai.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const csp = process.argv[2] === 'csp';
let html = await readFile('prototype/index.html', 'utf8');
if (csp) html = html.replace('<head>', `<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' https://cdn.jsdelivr.net/npm/ blob:; style-src 'unsafe-inline'; worker-src blob:; connect-src 'none'; img-src data: blob:">`);
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
// Di mode csp, percobaan WASM yang diblokir memang melempar 'Failed to fetch' sebelum cadangan dipakai.
page.on('pageerror', (e) => { if (!(csp && /Failed to fetch/.test(e.message))) errors.push(e.message); });
await page.route('https://cdn.jsdelivr.net/npm/**', async (route) => {
  const m = route.request().url().match(/npm\/(chess\.js|stockfish)@[^/]+\/(.+)$/);
  const type = m[2].endsWith('.wasm') ? 'application/wasm' : 'text/javascript';
  route.fulfill({ body: await readFile(`node_modules/${m[1]}/${m[2]}`), headers: { 'content-type': type, 'access-control-allow-origin': '*' } });
});
await page.route('http://proto.test/', (r) => r.fulfill({ body: html, contentType: 'text/html' }));
await page.goto('http://proto.test/');
await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Putih'), null, { timeout: 90000 });
const fb = await page.locator('#engine').textContent();
console.log(csp ? '[csp]' : '[biasa]', 'mesin:', fb);
await page.waitForFunction(() => document.querySelector('#arrows polygon') && document.querySelectorAll('#lines li').length === 3, null, { timeout: 90000 });
await page.locator('[data-sq=e2]').click(); await page.locator('[data-sq=e4]').click();
await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Hitam'), null, { timeout: 90000 });
await page.waitForFunction(() => /Langkah terbaik: /.test(document.getElementById('feedback').textContent), null, { timeout: 90000 });
console.log(csp ? '[csp]' : '[biasa]', await page.locator('#feedback').textContent(), '|', await page.locator('#evaltext').textContent());
if (process.argv[3]) await page.screenshot({ path: process.argv[3] });
const expect = csp ? /asm\.js/ : /WASM/;
if (!expect.test(fb) || errors.length) { console.error('GAGAL', fb, errors); process.exit(1); }
await browser.close();
