// Uji APK di emulator Android lewat Playwright _android (dijalankan di CI).
import { createRequire } from 'node:module';
const { _android } = createRequire(import.meta.url)('playwright');

const pkg = 'com.testa.catur';
const [device] = await _android.devices();
if (!device) throw new Error('Tidak ada perangkat Android');
await device.shell(`am force-stop ${pkg}`);
await device.shell(`am start -n ${pkg}/.MainActivity`);
const webview = await device.webView({ pkg }, { timeout: 120000 });
const page = await webview.page();

const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let failed = false;
const ok = (cond, msg) => { console.log(cond ? 'ok  -' : 'GAGAL -', msg); if (!cond) failed = true; };
const shot = (name) => device.screenshot({ path: `android-${name}.png` });

try {
  await page.waitForFunction(() => document.getElementById('status')?.textContent.startsWith('Giliran Putih'), null, { timeout: 180000 });
  ok(true, 'Stockfish termuat di WebView Android');
  await page.waitForFunction(() => document.querySelector('#arrows polygon') && document.querySelectorAll('#lines li').length === 3, null, { timeout: 120000 });
  ok(true, `analisis bebas: panah + 3 variasi (${await page.locator('#evaltext').textContent()})`);
  await shot('1-analisis');
  await page.selectOption('#mode', 'belajar');
  await page.click('#newBtn');
  await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Anda'), null, { timeout: 120000 });

  await page.locator('[data-sq=e2]').click();
  await page.locator('[data-sq=e4]').click();
  await page.waitForFunction(() => document.getElementById('feedback').textContent.startsWith('e4:'), null, { timeout: 120000 });
  await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Giliran Anda'), null, { timeout: 120000 });
  ok(true, `langkah dinilai: "${await page.locator('#feedback').textContent()}"`);
  ok((await page.locator('.sq.last').count()) === 2, 'lawan membalas');

  await page.selectOption('#mode', 'bantu');
  await page.waitForFunction(() => document.querySelectorAll('.sq.hint').length === 2, null, { timeout: 60000 });
  ok(true, 'mode bantuan menandai langkah terbaik');
  await shot('2-bantuan');
} catch (e) {
  ok(false, `${e.message.split('\n')[0]} | status: ${await page.locator('#status').textContent().catch(() => '?')}`);
  await shot('gagal').catch(() => {});
}
ok(errors.length === 0, `tanpa error JS (${errors.join('; ') || 'nol'})`);
await device.close();
process.exit(failed ? 1 : 0);
