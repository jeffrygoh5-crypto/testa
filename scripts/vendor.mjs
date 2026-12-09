// Salin Stockfish dan chess.js dari node_modules ke www/vendor (tidak di-commit).
import { cpSync, mkdirSync } from 'node:fs';
const out = 'www/vendor';
mkdirSync(out, { recursive: true });
for (const f of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm'])
  cpSync(`node_modules/stockfish/bin/${f}`, `${out}/${f}`);
cpSync('node_modules/chess.js/dist/esm/chess.js', `${out}/chess.js`);
cpSync('node_modules/stockfish/Copying.txt', `${out}/Stockfish-GPL-3.0.txt`);
