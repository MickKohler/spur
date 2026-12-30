// QR codes (ISO/IEC 18004), only what Spur needs: one part of plain text for the address, one dense part for the trip.
// Pure functions, see tests/, where a reader checks the result.

// For error correction level M: bytes of correction per block, number of blocks. Index is the version.
const ECC = {
  L: [
    0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30,
    30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  M: [
    0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
    28, 28, 28, 28, 28, 28, 28, 28, 28,
  ],
};
const BLOCKS = {
  L: [
    0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20,
    21, 22, 24, 25,
  ],
  M: [
    0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37,
    38, 40, 43, 45, 47, 49,
  ],
};
const LEVEL = { L: 1, M: 0 };
const DENSE = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/** All modules that can hold data or correction, in bits. */
const room = (v) => {
  let n = (16 * v + 128) * v + 64;
  if (v > 1) {
    const a = Math.floor(v / 7) + 2;
    n -= (25 * a - 10) * a - 55;
    if (v > 6) n -= 36;
  }
  return n;
};
const capacity = (v, level) => Math.floor(room(v) / 8) - ECC[level][v] * BLOCKS[level][v];

/* ---------- Reed-Solomon ---------- */
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x > 127 ? 0x11d : 0);
}
const times = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const generator = (n) => {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const next = Array(g.length + 1).fill(0);
    g.forEach((c, k) => {
      next[k] ^= c;
      next[k + 1] ^= times(c, EXP[i]);
    });
    g = next;
  }
  return g.slice(1);
};
const remainder = (data, g) => {
  const r = Array(g.length).fill(0);
  for (const b of data) {
    const f = b ^ r.shift();
    r.push(0);
    g.forEach((c, i) => (r[i] ^= times(c, f)));
  }
  return r;
};

/* ---------- Bits ---------- */
const bitsOf = (plain, dense, v) => {
  const bits = [];
  const put = (n, length) => {
    for (let i = length - 1; i >= 0; i--) bits.push((n >> i) & 1);
  };
  const bytes = new TextEncoder().encode(plain);
  if (bytes.length) {
    put(4, 4);
    put(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach((b) => put(b, 8));
  }
  if (dense) {
    put(2, 4);
    put(dense.length, v < 10 ? 9 : v < 27 ? 11 : 13);
    for (let i = 0; i < dense.length; i += 2) {
      const a = DENSE.indexOf(dense[i]);
      if (i + 1 < dense.length) put(a * 45 + DENSE.indexOf(dense[i + 1]), 11);
      else put(a, 6);
    }
  }
  return bits;
};

const codewords = (bits, v, level) => {
  const size = capacity(v, level) * 8;
  bits.push(...Array(Math.min(4, size - bits.length)).fill(0));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 0xec; data.length < size / 8; pad ^= 0xec ^ 0x11) data.push(pad);
  // cut into blocks, add correction, interleave
  const n = BLOCKS[level][v];
  const all = Math.floor(room(v) / 8);
  const short = n - (all % n);
  const length = Math.floor(all / n) - ECC[level][v];
  const g = generator(ECC[level][v]);
  const blocks = [];
  for (let i = 0, at = 0; i < n; i++) {
    const part = data.slice(at, (at += length + (i < short ? 0 : 1)));
    blocks.push({ part, fix: remainder(part, g) });
  }
  const out = [];
  for (let i = 0; i <= length; i++) for (const b of blocks) if (i < b.part.length) out.push(b.part[i]);
  for (let i = 0; i < g.length; i++) for (const b of blocks) out.push(b.fix[i]);
  return out;
};

/* ---------- Drawing ---------- */
const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
const draw = (words, v, level, mask) => {
  const n = v * 4 + 17;
  const grid = Array.from({ length: n }, () => Array(n).fill(false));
  const fixed = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, on) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    grid[y][x] = on;
    fixed[y][x] = true;
  };
  for (let i = 0; i < n; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [
    [3, 3],
    [n - 4, 3],
    [3, n - 4],
  ])
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        set(cx + x, cy + y, d !== 2 && d !== 4);
      }
  if (v > 1) {
    const count = Math.floor(v / 7) + 2;
    const step = v === 32 ? 26 : Math.ceil((n - 13) / (count * 2 - 2)) * 2;
    const spots = [6, ...Array.from({ length: count - 1 }, (_, i) => n - 7 - i * step).reverse()];
    spots.forEach((cy, i) =>
      spots.forEach((cx, j) => {
        if ((!i && !j) || (!i && j === count - 1) || (i === count - 1 && !j)) return;
        for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
      }),
    );
  }
  const format = (LEVEL[level] << 3) | mask;
  let r = format;
  for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
  const f = ((format << 10) | r) ^ 0x5412;
  const bit = (k) => ((f >> k) & 1) === 1;
  for (let i = 0; i < 6; i++) set(8, i, bit(i));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
  set(8, n - 8, true);
  if (v > 6) {
    r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25);
    const code = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const on = ((code >> i) & 1) === 1;
      const a = n - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, on);
      set(b, a, on);
    }
  }
  // two columns at a time, up and down, from the lower right
  let i = 0;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++)
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = (right + 1) & 2 ? k : n - 1 - k;
        if (fixed[y][x]) continue;
        const on = i < words.length * 8 && ((words[i >> 3] >> (7 - (i & 7))) & 1) === 1;
        grid[y][x] = on !== MASKS[mask](x, y);
        i++;
      }
  }
  return grid;
};
/** How hard a pattern is to read, by the rules of the standard. */
const trouble = (grid) => {
  const n = grid.length;
  let sum = 0;
  let dark = 0;
  const column = Array.from({ length: n }, (_, x) => grid.map((row) => row[x]));
  for (const lines of [grid, column])
    for (const line of lines) {
      let run = 1;
      for (let i = 1; i <= n; i++) {
        if (i < n && line[i] === line[i - 1]) run++;
        else {
          if (run > 4) sum += run - 2;
          run = 1;
        }
      }
      const s = line.map(Number).join('');
      for (const p of ['10111010000', '00001011101']) for (let k = s.indexOf(p); k >= 0; k = s.indexOf(p, k + 1)) sum += 40;
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (grid[y][x]) dark++;
      if (x && y && grid[y][x] === grid[y][x - 1] && grid[y][x] === grid[y - 1][x] && grid[y][x] === grid[y - 1][x - 1]) sum += 3;
    }
  return sum + Math.floor(Math.abs((dark / n / n) * 20 - 10)) * 10;
};

/**
 * The smallest code for `plain` followed by `dense` (digits, capitals and $%*+-./: only), as rows of true and false.
 * Returns null if it does not fit into `largest`. Level M survives more dirt, L is used once M gets too fine.
 */
export const qrCode = (plain, dense = '', largest = 25) => {
  if ([...dense].some((c) => !DENSE.includes(c))) throw Error('sign');
  for (const [level, to] of [
    ['M', Math.min(18, largest)],
    ['L', largest],
  ])
    for (let v = 1; v <= to; v++) {
      const bits = bitsOf(plain, dense, v);
      if (bits.length > capacity(v, level) * 8) continue;
      const words = codewords(bits, v, level);
      const grids = MASKS.map((_, mask) => draw(words, v, level, mask));
      const worth = grids.map(trouble);
      return grids[worth.indexOf(Math.min(...worth))];
    }
  return null;
};
