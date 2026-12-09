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

// Pencarian diserialkan: satu pencarian pada satu waktu. onInfo menerima variasi terbaik selama mesin berpikir;
// stale() true = posisi sudah berubah, pencarian dilewati.
let searching = false;
const stopSearch = () => { if (searching) send('stop'); };
function search(fen, { elo = null, ms = 300, multipv = 1, onInfo = null, stale = null } = {}) {
  const job = chain.then(() => new Promise((resolve) => {
    if (stale?.()) return resolve(null);
    const lines = [];
    let depth = 0;
    listener = (l) => {
      if (l.startsWith('info') && !/bound/.test(l)) {
        const m = l.match(/score (cp|mate) (-?\d+)/);
        const pv = (l.match(/ pv (.+)$/)?.[1] ?? '').split(' ').filter(Boolean);
        if (!m || !pv.length) return;
        depth = +(l.match(/ depth (\d+)/)?.[1] ?? depth);
        lines[+(l.match(/ multipv (\d+)/)?.[1] ?? 1) - 1] = { cp: m[1] === 'cp' ? +m[2] : null, mate: m[1] === 'mate' ? +m[2] : null, pv };
        onInfo?.(lines, depth);
      } else if (l.startsWith('bestmove')) {
        listener = null; searching = false;
        resolve({ ...(lines[0] ?? { cp: 0, mate: null, pv: [] }), best: l.split(' ')[1], lines, depth });
      }
    };
    searching = true;
    send(`setoption name MultiPV value ${multipv}`);
    send(`setoption name UCI_LimitStrength value ${elo ? 'true' : 'false'}`);
    if (elo) send(`setoption name UCI_Elo value ${elo}`);
    send(`position fen ${fen}`);
    send(`go movetime ${ms}`);
  }));
  chain = job.catch(() => {});
  return job;
}
const analyze = (fen) => search(fen, { ms: 300 });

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
let wantHint = false; // tombol petunjuk ditekan saat mesin berpikir
let pendingGrade = ''; // penilaian langkah terakhir, dipertahankan saat petunjuk muncul

const analysisMode = () => $('mode').value === 'analisis';
const orientation = () => (((analysisMode() ? 'w' : user) === 'w') !== flipped ? 'w' : 'b');
const setStatus = (t) => { $('status').textContent = t; };
const setFeedback = (t) => { $('feedback').textContent = t; };

function showEval(r, fen) {
  const pct = r.mate != null ? ((r.mate * (fen.split(' ')[1] === 'w' ? 1 : -1)) > 0 ? 100 : 0)
    : 100 / (1 + Math.exp(-(r.cp * (fen.split(' ')[1] === 'w' ? 1 : -1)) / 400));
  $('evalfill').style.height = `${pct}%`;
  $('evaltext').textContent = fmt(r, fen);
}

// ---------- Papan ----------
function render() {
  const b = edit ? edit.b : game.board();
  const o = orientation();
  const targets = selected && !edit ? game.moves({ square: selected, verbose: true }).map((m) => m.to) : [];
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
  $('evalbar').classList.toggle('flip', o === 'b');
  drawArrow();
}

// Panah langkah terbaik di atas papan (koordinat SVG = petak, 0..8).
function drawArrow() {
  const svg = $('arrows');
  if (!hint || edit) return svg.replaceChildren();
  const o = orientation();
  const xy = (sq) => { const f = sq.charCodeAt(0) - 97, r = 8 - +sq[1]; return o === 'w' ? [f + 0.5, r + 0.5] : [7.5 - f, 7.5 - r]; };
  const [x1, y1] = xy(hint.from), [x2, y2] = xy(hint.to);
  const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L, h = 0.45, w = 0.3;
  const bx = x2 - ux * h, by = y2 - uy * h;
  svg.innerHTML = `<line x1="${x1}" y1="${y1}" x2="${bx}" y2="${by}" stroke-width=".22" stroke-linecap="round"/>`
    + `<polygon points="${x2},${y2} ${bx - uy * w},${by + ux * w} ${bx + uy * w},${by - ux * w}"/>`;
}

function showHint(prefix = '') {
  if (!current) return;
  hint = { from: current.best.slice(0, 2), to: current.best.slice(2, 4) };
  setFeedback(`${prefix ? prefix + ' ' : ''}Langkah terbaik: ${sanOf(current.fen, current.best)}. ${fmt(current, current.fen)}`);
  render();
}

// ---------- Alur permainan ----------
// Variasi utama dalam notasi SAN, mis. "1. e4 e5 2. Nf3".
function pvSan(fen, pv) {
  const g = new Chess(fen); const out = [];
  for (const u of pv.slice(0, 10)) {
    const n = g.moveNumber(), t = g.turn();
    let m; try { m = g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; }
    out.push((t === 'w' ? `${n}. ` : out.length ? '' : `${n}… `) + m.san);
  }
  return out.join(' ');
}
let paintAt = 0;
function showLines(fen, lines, depth, done) {
  const top = lines[0];
  if (!top || (!done && Date.now() - paintAt < 150)) return; // batasi gambar ulang saat mesin mengirim banyak info
  paintAt = Date.now();
  current = { fen, ...top, best: top.pv[0] };
  hint = { from: top.pv[0].slice(0, 2), to: top.pv[0].slice(2, 4) };
  showEval(top, fen);
  $('evaltext').textContent += ` · kedalaman ${depth}${done ? ' (selesai)' : ''}`;
  const sign = fen.split(' ')[1] === 'w' ? 1 : -1;
  $('lines').replaceChildren(...lines.filter(Boolean).map((l) => {
    const li = document.createElement('li'), b = document.createElement('b');
    b.textContent = l.mate != null ? `#${l.mate * sign}` : `${l.cp * sign >= 0 ? '+' : ''}${((l.cp * sign) / 100).toFixed(2)}`;
    li.append(b, ' ' + pvSan(fen, l.pv));
    return li;
  }));
  setFeedback(`Langkah terbaik: ${sanOf(fen, top.pv[0])}. Panah hijau di papan.`);
  drawArrow();
}

// Analisis bebas: gerakkan bidak kedua warna, mesin menganalisis terus sampai posisi berubah.
async function live(g) {
  user = game.turn(); busy = false; wantHint = false; pendingGrade = '';
  if (game.isGameOver()) {
    hint = null; current = null; render(); $('lines').replaceChildren();
    return setStatus(game.isCheckmate() ? `Skakmat! ${game.turn() === 'w' ? 'Hitam' : 'Putih'} menang.` : 'Remis.');
  }
  setStatus(`Giliran ${game.turn() === 'w' ? 'Putih' : 'Hitam'} · gerakkan bidak mana pun`);
  const fen = game.fen();
  paintAt = 0; setFeedback('Mesin menganalisis…'); // jangan tampilkan saran posisi sebelumnya
  const stale = () => g !== gen || game.fen() !== fen || !analysisMode();
  stopSearch();
  const r = await search(fen, { ms: 8000, multipv: 3, stale, onInfo: (lines, depth) => { if (!stale()) showLines(fen, lines, depth, false); } });
  if (r && !stale()) showLines(fen, r.lines, r.depth, true);
}

async function step() {
  const g = gen;
  render();
  $('lines').hidden = !analysisMode();
  document.body.classList.toggle('analisis', analysisMode()); // sembunyikan pilihan lawan/warna
  if (analysisMode()) return live(g);
  if (game.isGameOver()) {
    busy = false;
    setStatus(game.isCheckmate() ? `Skakmat! ${game.turn() === user ? 'Anda kalah.' : 'Anda menang.'}` : 'Remis.');
    return;
  }
  busy = true;
  if (game.turn() !== user) {
    setStatus('Lawan berpikir…');
    const level = +$('level').value;
    const r = await search(game.fen(), { elo: level >= 3190 ? null : level, ms: 200 });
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
  const grade = pendingGrade; pendingGrade = '';
  if ($('mode').value === 'bantu' || wantHint) { wantHint = false; showEval(current, fen); showHint(grade); }
  busy = false;
  setStatus(game.inCheck() ? 'Giliran Anda (skak!)' : 'Giliran Anda');
  render();
}

async function userMove(from, to) {
  if (analysisMode()) {
    last = game.move({ from, to, promotion: 'q' }); // shortcut: promosi selalu Ratu
    selected = null; hint = null;
    return step();
  }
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
  pendingGrade = best ? `${last.san}: ${label}` : `${last.san}: ${label} Lebih baik: ${sanOf(before.fen, before.best)}.`;
  setFeedback(pendingGrade);
  return step();
}

// ---------- Atur posisi (editor papan) ----------
let edit = null; // { b: papan 8x8 seperti game.board(), pick: 'wq' | 'x' }
const PIECES = ['wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'x', 'bk', 'bq', 'br', 'bb', 'bn', 'bp'];
const cloneBoard = (b) => b.map((r) => r.map((p) => p && { type: p.type, color: p.color }));
const idx = (sq) => [8 - +sq[1], sq.charCodeAt(0) - 97];

function fenOf(b, turn) {
  const rows = b.map((r) => {
    let s = ''; let n = 0;
    for (const p of r) {
      if (!p) { n++; continue; }
      if (n) { s += n; n = 0; }
      s += p.color === 'w' ? p.type.toUpperCase() : p.type;
    }
    return s + (n || '');
  });
  const at = (sq) => { const [r, f] = idx(sq); const p = b[r][f]; return p ? p.color + p.type : ''; };
  // Hak rokade diberikan bila raja dan benteng masih di petak awal.
  const castle = (at('e1') === 'wk' ? (at('h1') === 'wr' ? 'K' : '') + (at('a1') === 'wr' ? 'Q' : '') : '')
    + (at('e8') === 'bk' ? (at('h8') === 'br' ? 'k' : '') + (at('a8') === 'br' ? 'q' : '') : '');
  return `${rows.join('/')} ${turn} ${castle || '-'} - 0 1`;
}

// Mengembalikan pesan kesalahan dalam bahasa sederhana, atau null bila posisi sah.
function checkPosition(b, turn) {
  const all = b.flat().filter(Boolean);
  const kings = (c) => all.filter((p) => p.type === 'k' && p.color === c).length;
  if (kings('w') !== 1 || kings('b') !== 1) return 'Harus ada tepat satu raja putih dan satu raja hitam.';
  if ([...b[0], ...b[7]].some((p) => p?.type === 'p')) return 'Pion tidak boleh berada di baris 1 atau 8.';
  try {
    if (new Chess(fenOf(b, turn === 'w' ? 'b' : 'w')).inCheck()) return `Raja ${turn === 'w' ? 'hitam' : 'putih'} sedang diskak padahal bukan gilirannya. Ganti "Giliran jalan".`;
    const g = new Chess(fenOf(b, turn));
    if (g.isGameOver()) return g.isCheckmate() ? 'Posisi ini sudah skakmat.' : 'Posisi ini sudah remis, tidak ada yang perlu dianalisis.';
  } catch (err) { return `Posisi tidak sah: ${err.message}`; }
  return null;
}

function renderPalette() {
  $('palette').replaceChildren(...PIECES.map((k) => {
    const btn = document.createElement('button');
    btn.dataset.p = k;
    btn.setAttribute('aria-pressed', String(edit?.pick === k));
    if (k === 'x') { btn.textContent = 'Hapus'; btn.className = 'erase'; btn.setAttribute('aria-label', 'Hapus bidak'); }
    else {
      btn.textContent = GLYPH[k[1]];
      btn.className = 'p-' + k[0];
      btn.setAttribute('aria-label', `${k[0] === 'w' ? 'putih' : 'hitam'} ${k[1]}`);
    }
    return btn;
  }));
}

function openEditor() {
  gen++; stopSearch(); busy = false; selected = null; hint = null; last = null; current = null;
  edit = { b: cloneBoard(game.board()), pick: 'wp' };
  $('editTurn').value = game.turn();
  $('editor').hidden = false; $('editBtn').hidden = true;
  setStatus('Atur posisi: seret bidak di papan untuk memindah, seret dari bawah papan untuk menambah.');
  setFeedback('Seret bidak keluar papan untuk menghapus. Ketuk juga bisa: pilih bidak di bawah, ketuk petak.');
  renderPalette(); render();
  $('editor').scrollIntoView({ block: 'nearest' });
}
function closeEditor() { edit = null; $('editor').hidden = true; $('editBtn').hidden = false; }

function newGame(fen) {
  closeEditor();
  gen++; stopSearch();
  game = fen ? new Chess(fen) : new Chess();
  user = fen ? game.turn() : $('color').value;
  if (fen) $('color').value = user;
  flipped = false; last = null; selected = null; hint = null; current = null; wantHint = false; pendingGrade = '';
  $('evalfill').style.height = '50%'; $('evaltext').textContent = '';
  setFeedback(analysisMode() ? 'Gerakkan bidak putih atau hitam. Panah hijau = langkah terbaik menurut mesin.' : 'Ketuk atau seret bidak ke petak tujuan.');
  step();
}

// ---------- Event ----------
// Seret bidak (mouse dan sentuhan). Ketukan biasa tetap ditangani oleh handler klik di bawah.
let drag = null, skipClick = false;
const canMove = () => !edit && !busy && !game.isGameOver() && game.turn() === user;
$('board').addEventListener('pointerdown', (e) => {
  const sq = e.target.closest('.sq')?.dataset.sq;
  if (sq && !edit && busy && !game.isGameOver() && game.get(sq)?.color === user) setStatus('Mesin masih berpikir, tunggu sebentar…');
  if (!sq || !e.isPrimary || e.button !== 0) return;
  if (edit) { // editor: bidak apa pun di papan bisa dipindah
    const [r, f] = idx(sq);
    if (edit.b[r][f]) drag = { from: sq, x: e.clientX, y: e.clientY, ghost: null, p: edit.b[r][f] };
    return;
  }
  const p = canMove() && game.get(sq);
  if (p && p.color === user) drag = { from: sq, x: e.clientX, y: e.clientY, ghost: null, p };
});
// Editor: seret dari palet ke papan untuk menambah bidak.
$('palette').addEventListener('pointerdown', (e) => {
  const k = e.target.closest('[data-p]')?.dataset.p;
  if (edit && k && k !== 'x' && e.isPrimary && e.button === 0) drag = { from: null, x: e.clientX, y: e.clientY, ghost: null, p: { color: k[0], type: k[1] } };
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!e.buttons) { drag.ghost?.remove(); drag = null; return render(); } // tombol sudah dilepas di luar jendela/menu
  if (!drag.ghost) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    if (!edit) selected = drag.from;
    render();
    $('board').setPointerCapture(e.pointerId); // seretan tetap terkirim walau elemen asal diganti render() atau kursor keluar jendela
    if (drag.from) $('board').querySelector(`[data-sq=${drag.from}]`).classList.add('drag-from');
    drag.ghost = Object.assign(document.createElement('div'), { className: 'ghost p-' + drag.p.color, textContent: GLYPH[drag.p.type] });
    document.body.append(drag.ghost);
  }
  drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
});
const endDrag = (e) => {
  const d = drag; drag = null;
  if (!d?.ghost) return;
  d.ghost.remove();
  skipClick = true; setTimeout(() => { skipClick = false; }); // klik yang dibuat browser dari pelepasan ini datang di tugas yang sama
  const to = e.type === 'pointerup' && document.elementFromPoint(e.clientX, e.clientY)?.closest('#board .sq')?.dataset.sq;
  if (edit) {
    if (e.type !== 'pointerup') return render(); // dibatalkan sistem: tidak mengubah apa pun
    const piece = { color: d.p.color, type: d.p.type };
    if (d.from && d.from !== to) { const [r, f] = idx(d.from); edit.b[r][f] = null; } // dilepas di luar papan = hapus
    if (to) { const [r, f] = idx(to); edit.b[r][f] = piece; }
    return render();
  }
  if (to && canMove() && game.moves({ square: d.from, verbose: true }).some((m) => m.to === to)) return userMove(d.from, to);
  render(); // dilepas di luar petak sah: bidak kembali, tetap terpilih
};
addEventListener('pointerup', endDrag);
addEventListener('pointercancel', endDrag);

$('board').addEventListener('click', (e) => {
  if (skipClick) return; // klik sisa dari seretan
  const sq = e.target.closest('.sq')?.dataset.sq;
  if (sq && edit) {
    const [r, f] = idx(sq);
    const cur = edit.b[r][f];
    const p = edit.pick === 'x' ? null : { color: edit.pick[0], type: edit.pick[1] };
    edit.b[r][f] = cur && p && cur.color === p.color && cur.type === p.type ? null : p;
    return render();
  }
  if (!sq || busy || game.isGameOver() || game.turn() !== user) return;
  if (selected && game.moves({ square: selected, verbose: true }).some((m) => m.to === sq)) return userMove(selected, sq);
  const p = game.get(sq);
  selected = p && p.color === user ? sq : null;
  render();
});
const editFirst = 'Selesaikan atau batalkan "Atur posisi" dulu.';
$('hintBtn').onclick = () => {
  if (edit) return setFeedback(editFirst);
  if (game.isGameOver()) return setFeedback('Permainan sudah selesai. Tekan "Ulangi langkah" atau "Game baru".');
  if (busy || !current || current.fen !== game.fen()) {
    wantHint = true;
    return setFeedback('Mesin sedang berpikir. Langkah terbaik akan muncul sebentar lagi…');
  }
  showHint();
};
$('flipBtn').onclick = () => { flipped = !flipped; render(); };
$('undoBtn').onclick = () => {
  if (edit) return setFeedback(editFirst);
  if (!game.history().length) return setFeedback('Belum ada langkah untuk diulang.');
  gen++; stopSearch(); // hentikan proses mesin yang sedang berjalan; hasilnya diabaikan
  game.undo(); // analisis bebas: mundur satu langkah; main: mundur sampai giliran Anda lagi
  if (!analysisMode()) while (game.turn() !== user && game.history().length) game.undo();
  last = null; selected = null; hint = null; current = null; wantHint = false; pendingGrade = '';
  setFeedback('Langkah diulang.');
  step();
};
$('newBtn').onclick = () => newGame();
$('mode').onchange = () => {
  if (edit) return;
  gen++; stopSearch();
  current = null; hint = null; wantHint = false; pendingGrade = ''; selected = null;
  if (!analysisMode()) user = $('color').value;
  setFeedback(analysisMode() ? 'Analisis bebas: gerakkan bidak putih atau hitam.' : 'Ketuk atau seret bidak ke petak tujuan.');
  step();
};
$('fenBtn').onclick = () => {
  try {
    const g = new Chess($('fen').value.trim());
    if (g.isGameOver()) throw new Error('Posisi sudah berakhir.');
  } catch (err) { return setFeedback(`FEN tidak valid: ${err.message}`); }
  newGame($('fen').value.trim());
};

$('editBtn').onclick = openEditor;
$('palette').addEventListener('click', (e) => {
  if (skipClick) return; // klik sisa dari seretan
  const k = e.target.closest('button')?.dataset.p;
  if (k) { edit.pick = k; renderPalette(); }
});
$('clearBtn').onclick = () => { edit.b = edit.b.map((r) => r.map(() => null)); render(); };
$('startBtn').onclick = () => { edit.b = cloneBoard(new Chess().board()); $('editTurn').value = 'w'; render(); };
$('cancelEdit').onclick = () => { closeEditor(); setFeedback('Kembali ke permainan.'); step(); };
$('analyzeBtn').onclick = () => {
  const turn = $('editTurn').value;
  const err = checkPosition(edit.b, turn);
  if (err) return setFeedback(err);
  $('mode').value = 'analisis'; // langsung tampilkan langkah terbaik dan variasinya
  newGame(fenOf(edit.b, turn));
};

chain.then(() => { if (engineName) $('engine').textContent = engineName; newGame(); });
