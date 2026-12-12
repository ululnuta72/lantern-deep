// Lantern Deep — game state and loop: smooth corridor movement, wisps that
// hunt through the maze, shards, chalk, guide-light, timer and move counter.
import { DEPTHS, DIRS, SHARDS_PER_DEPTH, WISP_PENALTY_SECONDS, GUIDE_COST_SECONDS, BOARD } from './config.js';
import { makeRng, pickFarCells } from './random.js';
import { generateMaze, bfsDistances, shortestPath, openNeighbors } from './maze.js';
import { drawGame, boardOrigin, formatTime } from './render.js';
import { ensureAudio, sfx } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const baseSeed = Number(params.get('seed')) || (Date.now() % 1000000000);

const s = {
  screen: 'title', depth: 0, depthDef: DEPTHS[0], maze: null,
  player: { x: 0, y: 0, px: 0, py: 0, dir: -1, moving: false },
  wisps: [], shards: [], shardsGot: 0, exit: { x: 0, y: 0 },
  explored: new Set(), chalk: new Set(), totalChalk: 0,
  elapsed: 0, moves: 0, time: 0, stamina: 1, paused: false,
  guidePath: [], guideUntil: -1, guideUses: 0, wispHits: 0,
  message: '', messageUntil: -1, flash: 0, invulnUntil: -1,
  best: Number(localStorage.getItem('lantern-deep-best')) || 0,
  keys: new Set(), queuedDir: -1,
};

function say(text, seconds = 2.6) { s.message = text; s.messageUntil = s.time + seconds; statusEl.textContent = text; }

export function startDepth(depth, seed) {
  s.depth = depth; s.depthDef = DEPTHS[depth];
  const rng = makeRng(seed + depth * 7919);
  s.maze = generateMaze(rng, s.depthDef.cols, s.depthDef.rows, s.depthDef.loops);
  const dist = bfsDistances(s.maze, 0, 0);
  // Exit: the farthest reachable corner region; shards spread far apart.
  let exit = { x: s.maze.cols - 1, y: s.maze.rows - 1 }, best = -1;
  for (const c of s.maze.cells) {
    const d = dist[c.y * s.maze.cols + c.x];
    if (d > best && c.x > s.maze.cols * 0.55 && c.y > s.maze.rows * 0.45) { best = d; exit = { x: c.x, y: c.y }; }
  }
  s.exit = exit;
  const spots = pickFarCells(rng, dist, s.maze.cols, s.maze.rows, 12, 5)
    .filter(c => !(c.x === exit.x && c.y === exit.y));
  s.shards = spots.slice(0, SHARDS_PER_DEPTH).map(c => ({ x: c.x, y: c.y, got: false }));
  s.shardsGot = 0;
  s.player = { x: 0, y: 0, px: 0, py: 0, dir: -1, moving: false };
  s.explored = new Set(); s.chalk = new Set();
  s.guidePath = []; s.stamina = 1; s.flash = 0; s.invulnUntil = -1;
  const wispSpots = spots.slice(SHARDS_PER_DEPTH, SHARDS_PER_DEPTH + s.depthDef.wisps);
  s.wisps = wispSpots.map((c, i) => ({
    x: c.x, y: c.y, px: c.x, py: c.y, tx: c.x, ty: c.y, wait: i * 0.7, phase: i * 1.7, rng: makeRng(seed + 31337 + i * 101),
  }));
  revealAround(0, 0);
}

function revealAround(x, y) {
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const cx = x + dx, cy = y + dy;
    if (cx >= 0 && cy >= 0 && cx < s.maze.cols && cy < s.maze.rows && Math.hypot(dx, dy) <= 3.2)
      s.explored.add(cy * s.maze.cols + cx);
  }
}

function startRun() {
  s.elapsed = 0; s.moves = 0; s.totalChalk = 0; s.wispHits = 0; s.guideUses = 0;
  startDepth(0, baseSeed + Math.floor(s.time * 10));
  s.screen = 'play';
  say('Find 3 sun shards — the EXIT gate is sealed!', 3.2);
}

const KEY_DIRS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };

addEventListener('keydown', e => {
  ensureAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Enter') {
    if (s.screen === 'title' || s.screen === 'win') startRun();
    else if (s.screen === 'depthclear') { startDepth(s.depth + 1, baseSeed + Math.floor(s.time * 10)); s.screen = 'play'; say('Deeper. Faster wisps. Same lantern.', 2.6); }
    return;
  }
  if (s.screen !== 'play') return;
  if (e.code === 'KeyP') { s.paused = !s.paused; return; }
  if (e.code === 'KeyR') { const keep = s.elapsed; startDepth(s.depth, baseSeed + Math.floor(s.time * 13)); s.elapsed = keep + 5; say('Depth restarted — +5s on the clock.', 2.4); return; }
  if (e.code === 'Space') { toggleChalk(); return; }
  const d = KEY_DIRS[e.code];
  if (d !== undefined) { s.keys.add(d); s.queuedDir = d; }
});
addEventListener('keyup', e => { const d = KEY_DIRS[e.code]; if (d !== undefined) s.keys.delete(d); });

function toggleChalk() {
  const k = s.player.y * s.maze.cols + s.player.x;
  if (s.chalk.has(k)) s.chalk.delete(k); else { s.chalk.add(k); s.totalChalk++; }
  sfx.chalk();
}

canvas.addEventListener('pointerdown', e => {
  ensureAudio();
  if (s.screen === 'title' || s.screen === 'win') { startRun(); return; }
  if (s.screen === 'depthclear') { startDepth(s.depth + 1, baseSeed + Math.floor(s.time * 10)); s.screen = 'play'; return; }
  if (s.screen !== 'play' || s.paused) return;
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const my = (e.clientY - rect.top) * (canvas.height / rect.height);
  const { x: ox, y: oy, cs } = boardOrigin(s.maze);
  const cx = Math.floor((mx - ox) / cs), cy = Math.floor((my - oy) / cs);
  if (cx < 0 || cy < 0 || cx >= s.maze.cols || cy >= s.maze.rows) return;
  // Guide-light: the true shortest path, priced in seconds.
  s.guidePath = shortestPath(s.maze, s.player.x, s.player.y, cx, cy);
  s.guideUntil = s.time + 4.5;
  s.elapsed += GUIDE_COST_SECONDS; s.guideUses++;
  sfx.guide();
  say(`Guide-light sent — +${GUIDE_COST_SECONDS}s. Follow the gold dots!`, 2.4);
});

function desiredDir() {
  if (s.queuedDir >= 0 && s.keys.has(s.queuedDir)) return s.queuedDir;
  for (const d of s.keys) return d;
  return -1;
}

function update(dt) {
  s.time += dt;
  s.flash = Math.max(0, s.flash - dt * 2.2);
  if (s.screen !== 'play' || s.paused) return;
  s.elapsed += dt;
  const sprinting = (s.keys.size >= 0) && (shiftDown()) && s.stamina > 0.02;
  s.stamina = Math.max(0, Math.min(1, s.stamina + (sprinting && s.player.moving ? -dt * 0.34 : dt * 0.22)));
  movePlayer(dt, sprinting);
  moveWisps(dt);
  checkPickups();
}
let shift = false;
addEventListener('keydown', e => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') shift = true; });
addEventListener('keyup', e => { if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') shift = false; });
function shiftDown() { return shift; }

function movePlayer(dt, sprinting) {
  const p = s.player;
  const speed = sprinting ? 7.4 : 4.6; // cells per second
  let remaining = speed * dt;
  p.moving = false;
  while (remaining > 0) {
    const atCenter = Math.abs(p.px - p.x) < 0.001 && Math.abs(p.py - p.y) < 0.001;
    if (atCenter) {
      const want = desiredDir();
      const cell = s.maze.at(p.x, p.y);
      if (want >= 0 && !cell.walls[want]) p.dir = want;
      else if (p.dir >= 0 && cell.walls[p.dir]) {
        // A dead end you can feel: one thud, not a machine-gun of bumps.
        if (want >= 0 && s.time > (s._bumpAt || 0) + 0.35) { s._bumpAt = s.time; sfx.bump(); }
        p.dir = -1;
      }
      if (p.dir < 0) break;
      // Commit to the next cell: that is one counted move.
      p.x += DIRS[p.dir].dx; p.y += DIRS[p.dir].dy;
      s.moves++; p.moving = true;
      sfx.step(sprinting);
      revealAround(p.x, p.y);
    }
    const dx = p.x - p.px, dy = p.y - p.py;
    const dist = Math.hypot(dx, dy);
    const step = Math.min(dist, remaining);
    if (dist > 0) { p.px += dx / dist * step; p.py += dy / dist * step; p.moving = true; }
    remaining -= step;
    if (step === 0) break;
  }
}

function moveWisps(dt) {
  for (const w of s.wisps) {
    if (w.wait > 0) { w.wait -= dt; continue; }
    const dx = w.tx - w.px, dy = w.ty - w.py, dist = Math.hypot(dx, dy);
    const step = s.depthDef.wispSpeed * dt * 2.1;
    if (dist <= step) {
      w.px = w.tx; w.py = w.ty; w.x = w.tx; w.y = w.ty;
      // Wisps drift toward the lantern when it is near, wander when it is far.
      const options = openNeighbors(s.maze, w.x, w.y);
      const near = Math.abs(w.x - s.player.x) + Math.abs(w.y - s.player.y) <= 6;
      let next;
      if (near && w.rng() < 0.72) {
        const path = shortestPath(s.maze, w.x, w.y, s.player.x, s.player.y);
        next = path.length > 1 ? path[1] : options[0];
      } else next = options[Math.floor(w.rng() * options.length)];
      if (next) { w.tx = next.x; w.ty = next.y; }
    } else { w.px += dx / dist * step; w.py += dy / dist * step; }
    if (s.time > s.invulnUntil && Math.hypot(w.px - s.player.px, w.py - s.player.py) < 0.55) {
      s.elapsed += WISP_PENALTY_SECONDS; s.wispHits++;
      s.flash = 1; s.invulnUntil = s.time + 2.5;
      sfx.wisp();
      say(`A wisp touched your lantern — +${WISP_PENALTY_SECONDS}s!`, 2.6);
      // The wisp recoils to a far corridor.
      const far = pickFarCells(w.rng, bfsDistances(s.maze, s.player.x, s.player.y), s.maze.cols, s.maze.rows, 1, 0)[0];
      if (far) { w.x = w.px = w.tx = far.x; w.y = w.py = w.ty = far.y; w.wait = 1.2; }
    }
  }
}

function checkPickups() {
  const p = s.player;
  if (Math.abs(p.px - p.x) > 0.2 || Math.abs(p.py - p.y) > 0.2) return;
  for (const sh of s.shards) {
    if (!sh.got && sh.x === p.x && sh.y === p.y) {
      sh.got = true; s.shardsGot++;
      sfx.shard(s.shardsGot);
      if (s.shardsGot >= SHARDS_PER_DEPTH) { sfx.unlock(); say('All shards gathered — the EXIT gate is UNSEALED!', 3.4); }
      else say(`Sun shard ${s.shardsGot} of ${SHARDS_PER_DEPTH} — the gate still sleeps.`, 2.6);
    }
  }
  if (p.x === s.exit.x && p.y === s.exit.y) {
    if (s.shardsGot < SHARDS_PER_DEPTH) {
      if (s.time > (s._sealedAt || 0) + 3) { s._sealedAt = s.time; sfx.bump(); say(`Sealed. Bring ${SHARDS_PER_DEPTH - s.shardsGot} more sun shard(s).`, 2.6); }
    } else if (s.depth >= DEPTHS.length - 1) {
      s.screen = 'win'; sfx.win();
      if (!s.best || s.elapsed < s.best) { s.best = s.elapsed; localStorage.setItem('lantern-deep-best', String(s.best)); }
      say(`Escaped in ${formatTime(s.elapsed)} with ${s.moves} moves!`, 5);
    } else {
      s.screen = 'depthclear'; sfx.gate();
    }
  }
}

startDepth(0, baseSeed);
if (shot) applyShot(s, shot, { startDepth, revealAround, say });
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt); else { s.time += dt; }
  drawGame(ctx, s);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
export { s as state };
