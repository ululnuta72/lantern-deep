// Maze generation (recursive backtracker + a few knocked-through loops so a
// wrong turn can be escaped at a cost), BFS distances, and shortest paths.
import { DIRS } from './config.js';
import { shuffle } from './random.js';

export function generateMaze(rng, cols, rows, loops) {
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    cells.push({ x, y, walls: [true, true, true, true], seen: false });
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = shuffle(rng, [0, 1, 2, 3]).filter(d => {
      const n = at(cur.x + DIRS[d].dx, cur.y + DIRS[d].dy);
      return n && !n.seen;
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[0];
    const next = at(cur.x + DIRS[d].dx, cur.y + DIRS[d].dy);
    cur.walls[d] = false;
    next.walls[(d + 2) % 4] = false;
    next.seen = true;
    stack.push(next);
  }
  // Knock through extra walls: loops reward route knowledge over luck.
  let knocked = 0, guard = 0;
  while (knocked < loops && guard++ < 400) {
    const c = cells[Math.floor(rng() * cells.length)];
    const d = Math.floor(rng() * 4);
    const n = at(c.x + DIRS[d].dx, c.y + DIRS[d].dy);
    if (n && c.walls[d]) { c.walls[d] = false; n.walls[(d + 2) % 4] = false; knocked++; }
  }
  for (const c of cells) delete c.seen;
  return { cols, rows, cells, at };
}

export function openNeighbors(maze, x, y) {
  const cell = maze.at(x, y), out = [];
  for (let d = 0; d < 4; d++) if (!cell.walls[d]) out.push({ x: x + DIRS[d].dx, y: y + DIRS[d].dy, dir: d });
  return out;
}

export function bfsDistances(maze, sx, sy) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[sy * maze.cols + sx] = 0;
  while (queue.length) {
    const cur = queue.shift();
    for (const n of openNeighbors(maze, cur.x, cur.y)) {
      if (dist[n.y * maze.cols + n.x] === -1) {
        dist[n.y * maze.cols + n.x] = dist[cur.y * maze.cols + cur.x] + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

export function shortestPath(maze, sx, sy, tx, ty) {
  const prev = new Map([[sy * maze.cols + sx, null]]);
  const queue = [{ x: sx, y: sy }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) break;
    for (const n of openNeighbors(maze, cur.x, cur.y)) {
      const k = n.y * maze.cols + n.x;
      if (!prev.has(k)) { prev.set(k, cur); queue.push(n); }
    }
  }
  if (!prev.has(ty * maze.cols + tx)) return [];
  const path = [];
  let cur = { x: tx, y: ty };
  while (cur) { path.unshift(cur); cur = prev.get(cur.y * maze.cols + cur.x); }
  return path;
}

export function deadEnds(maze) {
  return maze.cells.filter(c => c.walls.filter(Boolean).length === 3);
}
