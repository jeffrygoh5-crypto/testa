// Prototipe web mengisi window.CHESS_URL / window.ENGINES dengan URL CDN; APK memakai berkas lokal.
const { Chess } = await import(window.CHESS_URL ?? './vendor/chess.js');

// ---------- Mesin Stockfish (UCI lewat Web Worker) ----------
const ENGINES = window.ENGINES ?? [{ js: 'vendor/stockfish-19-lite-single.js' }];
let worker = null;
let listener = null;
let engineName = '';
const send = (c) => worker.postMessage(c);
const waitFor = (cmd, token) => new Promise((res) => {
  listener = (l) => { if (l.startsWith(token)) { listener = null; res(); } };
  send(cmd);
});
// Nyalakan satu mesin; gagal bila error atau tidak menjawab 'uciok' dalam 15 detik.
function boot({ js, wasm, name = '' }) {
  return new Promise((resolve, reject) => {
    const src = /^https?:/.test(js)
      ? URL.createObjectURL(new Blob([`importScripts(${JSON.stringify(js)})`], { type: 'text/javascript' })) + (wasm ? '#' + encodeURIComponent(wasm) : '')
      : js;
    worker = new Worker(src);
    worker.onmessage = (e) => listener?.(String(typeof e.data === 'string' ? e.data : (e.data?.data ?? '')));
    const fail = () => { clearTimeout(timer); listener = null; worker.terminate(); reject(new Error(`${js} gagal`)); };
    const timer = setTimeout(fail, 15000);
    worker.onerror = (e) => { e.preventDefault(); fail(); };
    listener = (l) => { if (l.startsWith('uciok')) { clearTimeout(timer); listener = null; engineName = name; resolve(); } };
    send('uci');
  });
}
let chain = ENGINES.reduce((p, e) => p.catch(() => boot(e)), Promise.reject())
  .then(() => waitFor('isready', 'readyok'));
chain.catch(() => setStatus('Mesin catur gagal dimuat.'));

// Pencarian diserialkan: satu pencarian pada satu waktu.
function search(fen, { elo = null, ms = 700 } = {}) {
  const job = chain.then(() => new Promise((resolve) => {
    let last = { cp: 0, mate: null, pv: [] };
    listener = (l) => {
      if (l.startsWith('info') && !/bound/.test(l)) {
        const m = l.match(/score (cp|mate) (-?\d+)/);
        if (m) last = { cp: m[1] === 'cp' ? +m[2] : null, mate: m[1] === 'mate' ? +m[2] : null, pv: (l.match(/ pv (.+)$/)?.[1] ?? '').split(' ').filter(Boolean) };
      } else if (l.startsWith('bestmove')) {
        listener = null;
        resolve({ ...last, best: l.split(' ')[1] });
      }
    };
    send(`setoption name UCI_LimitStrength value ${elo ? 'true' : 'false'}`);
    if (elo) send(`setoption name UCI_Elo value ${elo}`);
    send(`position fen ${fen}`);
    send(`go movetime ${ms}`);
  }));
  chain = job.catch(() => {});
  return job;
}
const analyze = (fen) => search(fen, { ms: 700 });

// ---------- Utilitas ----------
const $ = (id) => document.getElementById(id);
const clamp = (n, a = 1000) => Math.max(-a, Math.min(a, n));
// Nilai skor dari sudut pandang pihak yang jalan; mate dipetakan ke +-1000.
const cpOf = (r) => (r.mate != null ? (r.mate > 0 ? 1000 : -1000) : clamp(r.cp));
const fmt = (r, fen) => {
  const sign = fen.split(' ')[1] === 'w' ? 1 : -1; // ke sudut pandang Putih
  if (r.mate != null) return `${r.mate * sign > 0 ? 'Putih' : 'Hitam'} skakmat dalam ${Math.abs(r.mate)}`;
  const v = (r.cp * sign) / 100;
  return `Evaluasi: ${v > 0 ? '+' : ''}${v.toFixed(2)} (Putih ${v >= 0 ? 'unggul' : 'tertinggal'})`;
};
const sanOf = (fen, uci) => {
  const g = new Chess(fen);
  return g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
};
const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟︎' };

// ---------- Keadaan ----------
let game = new Chess();
let user = 'w';
let flipped = false;
let busy = true;
let gen = 0; // naik tiap game baru/undo agar proses lama berhenti
let current = null; // analisis posisi sekarang (giliran pengguna)
let last = null; // langkah terakhir
let selected = null;
let hint = null; // {from,to}

const orientation = () => ((user === 'w') !== flipped ? 'w' : 'b');
const setStatus = (t) => { $('status').textContent = t; };
const setFeedback = (t) => { $('feedback').textContent = t; };

function showEval(r, fen) {
  const pct = r.mate != null ? ((r.mate * (fen.split(' ')[1] === 'w' ? 1 : -1)) > 0 ? 100 : 0)
    : 100 / (1 + Math.exp(-(r.cp * (fen.split(' ')[1] === 'w' ? 1 : -1)) / 400));
  $('evalfill').style.width = `${pct}%`;
  $('evaltext').textContent = fmt(r, fen);
}

// ---------- Papan ----------
function render() {
  const b = game.board();
  const o = orientation();
  const targets = selected ? game.moves({ square: selected, verbose: true }).map((m) => m.to) : [];
  const frag = document.createDocumentFragment();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const rank = o === 'w' ? r : 7 - r;
      const file = o === 'w' ? f : 7 - f;
      const sq = 'abcdefgh'[file] + (8 - rank);
      const p = b[rank][file];
      const el = document.createElement('div');
      el.className = 'sq ' + ((rank + file) % 2 === 0 ? 'l' : 'd');
      el.dataset.sq = sq;
      if (sq === selected) el.classList.add('sel');
      if (targets.includes(sq)) el.classList.add('dot');
      if (last && (sq === last.from || sq === last.to)) el.classList.add('last');
      if (hint && (sq === hint.from || sq === hint.to)) el.classList.add('hint');
      if (p) {
        el.textContent = GLYPH[p.type];
        el.classList.add('p-' + p.color);
        el.setAttribute('aria-label', `${p.color === 'w' ? 'putih' : 'hitam'} ${p.type} ${sq}`);
      }
      frag.append(el);
    }
  }
  $('board').replaceChildren(frag);
}

function showHint() {
  if (!current) return;
  hint = { from: current.best.slice(0, 2), to: current.best.slice(2, 4) };
  setFeedback(`Langkah terbaik: ${sanOf(current.fen, current.best)}. ${fmt(current, current.fen)}`);
  render();
}

// ---------- Alur permainan ----------
async function step() {
  const g = gen;
  render();
  if (game.isGameOver()) {
    busy = false;
    setStatus(game.isCheckmate() ? `Skakmat! ${game.turn() === user ? 'Anda kalah.' : 'Anda menang.'}` : 'Remis.');
    return;
  }
  busy = true;
  if (game.turn() !== user) {
    setStatus('Lawan berpikir…');
    const level = +$('level').value;
    const r = await search(game.fen(), { elo: level >= 3190 ? null : level, ms: 500 });
    if (g !== gen) return;
    last = game.move({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), promotion: r.best[4] });
    return step();
  }
  setStatus('Menganalisis posisi…');
  const fen = game.fen();
  const r = await analyze(fen);
  if (g !== gen) return;
  current = { fen, ...r };
  hint = null;
  if ($('mode').value === 'bantu') { showEval(current, fen); showHint(); }
  busy = false;
  setStatus(game.inCheck() ? 'Giliran Anda (skak!)' : 'Giliran Anda');
  render();
}

async function userMove(from, to) {
  const g = gen;
  busy = true;
  const before = current;
  // shortcut: promosi selalu menjadi Ratu, tambahkan pilihan bidak jika diperlukan.
  last = game.move({ from, to, promotion: 'q' });
  selected = null; hint = null;
  const uci = last.from + last.to + (last.promotion ?? '');
  render();
  if (game.isGameOver()) return step();
  setStatus('Menilai langkah Anda…');
  const fen = game.fen();
  const after = await analyze(fen);
  if (g !== gen) return;
  showEval(after, fen);
  // after dari sudut pandang lawan, jadi kerugian = nilai sebelum + nilai sesudah.
  const loss = cpOf(before) + cpOf(after);
  const best = uci === before.best;
  const label = best ? 'Langkah terbaik!' : loss <= 20 ? 'Sangat baik.' : loss <= 60 ? 'Bagus.'
    : loss <= 150 ? 'Kurang akurat.' : loss <= 300 ? 'Kesalahan.' : 'Kesalahan besar.';
  setFeedback(best ? `${last.san}: ${label}` : `${last.san}: ${label} Lebih baik: ${sanOf(before.fen, before.best)}.`);
  return step();
}

function newGame(fen) {
  gen++;
  game = fen ? new Chess(fen) : new Chess();
  user = fen ? game.turn() : $('color').value;
  if (fen) $('color').value = user;
  flipped = false; last = null; selected = null; hint = null; current = null;
  $('evalfill').style.width = '50%'; $('evaltext').textContent = '';
  setFeedback(`Ketuk bidak, lalu ketuk petak tujuan.${engineName ? ` Mesin: ${engineName}.` : ''}`);
  step();
}

// ---------- Event ----------
$('board').addEventListener('click', (e) => {
  const sq = e.target.closest('.sq')?.dataset.sq;
  if (!sq || busy || game.isGameOver() || game.turn() !== user) return;
  if (selected && game.moves({ square: selected, verbose: true }).some((m) => m.to === sq)) return userMove(selected, sq);
  const p = game.get(sq);
  selected = p && p.color === user ? sq : null;
  render();
});
$('hintBtn').onclick = () => { if (!busy && current) showHint(); };
$('flipBtn').onclick = () => { flipped = !flipped; render(); };
$('undoBtn').onclick = () => {
  if (busy || game.history().length < 2) return;
  game.undo(); game.undo();
  gen++; last = null; selected = null; hint = null;
  setFeedback('Langkah diulang.');
  step();
};
$('newBtn').onclick = () => newGame();
$('mode').onchange = () => { if (current && !busy) { if ($('mode').value === 'bantu') { showEval(current, current.fen); showHint(); } else { hint = null; render(); } } };
$('fenBtn').onclick = () => {
  try {
    const g = new Chess($('fen').value.trim());
    if (g.isGameOver()) throw new Error('Posisi sudah berakhir.');
  } catch (err) { return setFeedback(`FEN tidak valid: ${err.message}`); }
  newGame($('fen').value.trim());
};

chain.then(() => newGame());
