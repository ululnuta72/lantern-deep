// Seeded randomness so a run (and every screenshot) is reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
export function pickFarCells(rng, dist, cols, rows, count, minGap) {
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    if (dist[y * cols + x] > 6) cells.push({ x, y, d: dist[y * cols + x] });
  shuffle(rng, cells);
  cells.sort((a, b) => b.d - a.d);
  const chosen = [];
  for (const c of cells) {
    if (chosen.every(o => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) >= minGap)) chosen.push(c);
    if (chosen.length >= count) break;
  }
  return chosen;
}
