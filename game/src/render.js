// Rendering: flooded stone corridors under lantern-light, the gate, shards,
// wisps, chalk marks, guide-light path, the filling map, and every HUD panel.
import { W, H, BOARD, PANEL, COLORS, SHARDS_PER_DEPTH } from './config.js';

export function cellSize(maze) {
  return Math.min(BOARD.w / maze.cols, BOARD.h / maze.rows);
}
export function boardOrigin(maze) {
  const cs = cellSize(maze);
  return { x: BOARD.x + (BOARD.w - cs * maze.cols) / 2, y: BOARD.y + (BOARD.h - cs * maze.rows) / 2, cs };
}
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60), t = Math.floor((seconds % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function hash(x, y) { let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635; n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) >>> 0) / 4294967296; }

export function drawGame(ctx, s) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a2436'); bg.addColorStop(0.55, '#071a29'); bg.addColorStop(1, '#04121e');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  drawHeader(ctx, s);
  drawMaze(ctx, s);
  drawPanel(ctx, s);
  if (s.screen === 'title') drawTitle(ctx, s);
  if (s.screen === 'depthclear') drawDepthClear(ctx, s);
  if (s.screen === 'win') drawWin(ctx, s);
  if (s.flash > 0) { ctx.fillStyle = `rgba(251,113,133,${s.flash * 0.28})`; ctx.fillRect(0, 0, W, H); }
}

function drawHeader(ctx, s) {
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 34px Georgia, serif';
  ctx.fillText('LANTERN DEEP', 36, 40);
  ctx.fillStyle = COLORS.dim; ctx.font = '15px Georgia, serif';
  ctx.fillText(s.depthDef.name + '  ·  gather 3 sun shards to unseal the exit gate', 38, 68);
  // Timer + move counter, always on screen: the run is timed and counted.
  const stats = [
    ['TIME', formatTime(s.elapsed)], ['MOVES', String(s.moves)],
    ['SHARDS', `${s.shardsGot} / ${SHARDS_PER_DEPTH}`], ['DEPTH', `${s.depth + 1} / 3`],
  ];
  let x = 640;
  for (const [label, value] of stats) {
    ctx.fillStyle = 'rgba(13,42,58,0.92)'; roundRect(ctx, x, 14, 138, 58, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(45,212,191,0.35)'; ctx.stroke();
    ctx.fillStyle = COLORS.faint; ctx.font = '700 11px Verdana, sans-serif'; ctx.fillText(label, x + 14, 30);
    ctx.fillStyle = label === 'SHARDS' && s.shardsGot >= SHARDS_PER_DEPTH ? COLORS.gold : COLORS.ink;
    ctx.font = '700 25px Verdana, sans-serif'; ctx.fillText(value, x + 14, 54);
    x += 150;
  }
}

function drawMaze(ctx, s) {
  const { maze } = s, { x: ox, y: oy, cs } = boardOrigin(maze);
  ctx.fillStyle = '#06202f'; roundRect(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.w + 16, BOARD.h + 16, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(45,212,191,0.3)'; ctx.lineWidth = 2; ctx.stroke();
  const px = ox + (s.player.px + 0.5) * cs, py = oy + (s.player.py + 0.5) * cs;
  // Floors: explored stone glows, unseen corridors stay drowned and dark.
  for (const c of maze.cells) {
    const seen = s.explored.has(c.y * maze.cols + c.x);
    const d = Math.hypot(c.x - s.player.px, c.y - s.player.py);
    const lit = Math.max(0, 1 - d / 4.2);
    ctx.fillStyle = seen ? mix('#12394a', '#276b72', lit * 0.85) : '#0a2536';
    ctx.fillRect(ox + c.x * cs, oy + c.y * cs, cs + 1, cs + 1);
    if (seen && hash(c.x, c.y) > 0.72) { // puddle glints
      ctx.fillStyle = 'rgba(125,211,252,0.20)';
      ctx.beginPath(); ctx.ellipse(ox + (c.x + 0.3 + hash(c.y, c.x) * 0.4) * cs, oy + (c.y + 0.62) * cs, cs * 0.2, cs * 0.07, 0, 0, 7); ctx.fill();
    }
    if (s.chalk.has(c.y * maze.cols + c.x)) drawChalk(ctx, ox + (c.x + 0.5) * cs, oy + (c.y + 0.5) * cs, cs);
  }
  drawGuide(ctx, s, ox, oy, cs);
  drawGate(ctx, s, ox, oy, cs);
  for (const sh of s.shards) if (!sh.got) drawShard(ctx, ox + (sh.x + 0.5) * cs, oy + (sh.y + 0.5) * cs, cs, s.time);
  // Walls as raised hedge-stone: thick, capped, brighter where the lantern reaches.
  ctx.lineCap = 'round';
  for (const c of maze.cells) {
    const seen = s.explored.has(c.y * maze.cols + c.x);
    const d = Math.hypot(c.x - s.player.px, c.y - s.player.py);
    const lit = Math.max(0, 1 - d / 4.5);
    for (let dir = 0; dir < 4; dir++) {
      if (!c.walls[dir]) continue;
      if ((dir === 2 && c.y < maze.rows - 1) || (dir === 1 && c.x < maze.cols - 1)) continue; // draw each shared wall once
      const x0 = ox + c.x * cs, y0 = oy + c.y * cs;
      const [ax, ay, bx, by] = dir === 0 ? [x0, y0, x0 + cs, y0] : dir === 1 ? [x0 + cs, y0, x0 + cs, y0 + cs]
        : dir === 2 ? [x0, y0 + cs, x0 + cs, y0 + cs] : [x0, y0, x0, y0 + cs];
      ctx.strokeStyle = seen ? mix('#173f4d', '#2b7f7a', 0.25 + lit * 0.75) : '#122f42';
      ctx.lineWidth = Math.max(5, cs * 0.22);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = seen ? `rgba(167,243,208,${0.10 + lit * 0.4})` : 'rgba(94,140,160,0.12)';
      ctx.lineWidth = Math.max(1.5, cs * 0.06);
      ctx.beginPath(); ctx.moveTo(ax, ay - cs * 0.05); ctx.lineTo(bx, by - cs * 0.05); ctx.stroke();
    }
  }
  for (const w of s.wisps) drawWisp(ctx, ox + (w.px + 0.5) * cs, oy + (w.py + 0.5) * cs, cs, s.time + w.phase);
  drawKeeper(ctx, px, py, cs, s);
  // Lantern glow over everything.
  const glow = ctx.createRadialGradient(px, py, cs * 0.4, px, py, cs * 4.6);
  glow.addColorStop(0, 'rgba(255,207,107,0.34)'); glow.addColorStop(0.55, 'rgba(255,170,80,0.12)'); glow.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = glow; ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
  if (s.message && s.time < s.messageUntil) {
    ctx.font = '700 21px Georgia, serif'; ctx.textAlign = 'center';
    const tw = ctx.measureText(s.message).width + 44;
    ctx.fillStyle = 'rgba(4,20,30,0.88)'; roundRect(ctx, BOARD.x + (BOARD.w - tw) / 2, BOARD.y + BOARD.h - 58, tw, 42, 12); ctx.fill();
    ctx.strokeStyle = COLORS.goldDeep; ctx.stroke();
    ctx.fillStyle = COLORS.gold; ctx.fillText(s.message, BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h - 36);
    ctx.textAlign = 'left';
  }
}

function mix(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}
function drawChalk(ctx, x, y, cs) {
  ctx.strokeStyle = 'rgba(240,249,255,0.85)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
  const r = cs * 0.2;
  ctx.beginPath();
  ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r);
  ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke();
}
function drawGuide(ctx, s, ox, oy, cs) {
  if (!s.guidePath.length || s.time > s.guideUntil) return;
  ctx.fillStyle = COLORS.gold;
  s.guidePath.forEach((c, i) => {
    const pulse = 0.55 + 0.45 * Math.sin(s.time * 6 - i * 0.7);
    ctx.globalAlpha = 0.35 + pulse * 0.6;
    ctx.beginPath(); ctx.arc(ox + (c.x + 0.5) * cs, oy + (c.y + 0.5) * cs, cs * 0.11, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
}
function drawGate(ctx, s, ox, oy, cs) {
  const x = ox + s.exit.x * cs, y = oy + s.exit.y * cs, open = s.shardsGot >= SHARDS_PER_DEPTH;
  const pulse = 0.7 + 0.3 * Math.sin(s.time * 3.2);
  const g = ctx.createRadialGradient(x + cs / 2, y + cs / 2, 2, x + cs / 2, y + cs / 2, cs * 1.5);
  g.addColorStop(0, open ? `rgba(255,207,107,${0.75 * pulse})` : 'rgba(251,113,133,0.4)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(x - cs, y - cs, cs * 3, cs * 3);
  ctx.fillStyle = open ? '#f7b733' : '#7f3a4d';
  roundRect(ctx, x + cs * 0.14, y + cs * 0.08, cs * 0.72, cs * 0.86, cs * 0.3); ctx.fill();
  ctx.fillStyle = open ? '#fff3c4' : '#3d2436';
  roundRect(ctx, x + cs * 0.27, y + cs * 0.2, cs * 0.46, cs * 0.74, cs * 0.2); ctx.fill();
  ctx.fillStyle = open ? COLORS.goldDeep : COLORS.danger;
  ctx.font = `700 ${Math.max(11, cs * 0.34)}px Verdana, sans-serif`; ctx.textAlign = 'center';
  ctx.fillText(open ? 'EXIT' : 'SEALED', x + cs / 2, y - cs * 0.16);
  ctx.textAlign = 'left';
}
function drawShard(ctx, x, y, cs, time) {
  const bob = Math.sin(time * 3 + x) * cs * 0.06, r = cs * 0.3;
  const g = ctx.createRadialGradient(x, y + bob, 1, x, y + bob, cs * 0.85);
  g.addColorStop(0, 'rgba(255,207,107,0.8)'); g.addColorStop(1, 'rgba(255,207,107,0)');
  ctx.fillStyle = g; ctx.fillRect(x - cs, y - cs, cs * 2, cs * 2);
  ctx.fillStyle = '#ffe08a'; ctx.strokeStyle = COLORS.goldDeep; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + bob - r); ctx.lineTo(x + r * 0.62, y + bob); ctx.lineTo(x, y + bob + r); ctx.lineTo(x - r * 0.62, y + bob);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.arc(x, y + bob, r * 0.24, 0, 7); ctx.fill();
}
function drawWisp(ctx, x, y, cs, time) {
  const bob = Math.sin(time * 4.5) * cs * 0.08, r = cs * 0.3;
  const g = ctx.createRadialGradient(x, y + bob, 1, x, y + bob, cs * 0.95);
  g.addColorStop(0, 'rgba(196,181,253,0.85)'); g.addColorStop(1, 'rgba(139,92,246,0)');
  ctx.fillStyle = g; ctx.fillRect(x - cs, y - cs, cs * 2, cs * 2);
  ctx.fillStyle = '#ddd6fe';
  ctx.beginPath(); ctx.arc(x, y + bob, r, Math.PI, 0);
  ctx.quadraticCurveTo(x + r, y + bob + r * 1.3, x + r * 0.45, y + bob + r * 0.9);
  ctx.quadraticCurveTo(x, y + bob + r * 1.45, x - r * 0.45, y + bob + r * 0.9);
  ctx.quadraticCurveTo(x - r, y + bob + r * 1.3, x - r, y + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#312e81';
  ctx.beginPath(); ctx.arc(x - r * 0.36, y + bob - r * 0.1, r * 0.15, 0, 7); ctx.arc(x + r * 0.36, y + bob - r * 0.1, r * 0.15, 0, 7); ctx.fill();
}
function drawKeeper(ctx, x, y, cs, s) {
  const bob = s.player.moving ? Math.abs(Math.sin(s.time * 11)) * cs * 0.06 : Math.sin(s.time * 2.2) * cs * 0.02;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + cs * 0.34, cs * 0.3, cs * 0.11, 0, 0, 7); ctx.fill();
  // Cloak
  ctx.fillStyle = '#0f766e'; ctx.strokeStyle = '#5eead4'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - cs * 0.42 - bob);
  ctx.quadraticCurveTo(x + cs * 0.36, y - cs * 0.1 - bob, x + cs * 0.3, y + cs * 0.36);
  ctx.quadraticCurveTo(x, y + cs * 0.24, x - cs * 0.3, y + cs * 0.36);
  ctx.quadraticCurveTo(x - cs * 0.36, y - cs * 0.1 - bob, x, y - cs * 0.42 - bob);
  ctx.fill(); ctx.stroke();
  // Hood + face
  ctx.fillStyle = '#134e4a'; ctx.beginPath(); ctx.arc(x, y - cs * 0.3 - bob, cs * 0.24, 0, 7); ctx.fill();
  ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(x, y - cs * 0.27 - bob, cs * 0.15, 0, 7); ctx.fill();
  ctx.fillStyle = '#422006';
  ctx.beginPath(); ctx.arc(x - cs * 0.055, y - cs * 0.28 - bob, cs * 0.022, 0, 7); ctx.arc(x + cs * 0.055, y - cs * 0.28 - bob, cs * 0.022, 0, 7); ctx.fill();
  // Lantern in hand
  const lx = x + cs * 0.4, ly = y + cs * 0.02 - bob;
  ctx.strokeStyle = COLORS.goldDeep; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x + cs * 0.18, y - cs * 0.05 - bob); ctx.lineTo(lx, ly - cs * 0.16); ctx.stroke();
  ctx.fillStyle = '#ffdf8e'; roundRect(ctx, lx - cs * 0.11, ly - cs * 0.14, cs * 0.22, cs * 0.3, 4); ctx.fill();
  ctx.strokeStyle = '#92400e'; ctx.stroke();
  ctx.fillStyle = '#fff7d6'; ctx.beginPath(); ctx.arc(lx, ly, cs * 0.055, 0, 7); ctx.fill();
}

function drawPanel(ctx, s) {
  ctx.fillStyle = 'rgba(13,42,58,0.94)'; roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(45,212,191,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = COLORS.gold; ctx.font = '700 17px Georgia, serif';
  ctx.fillText('MAP — FILLS AS YOU GO', PANEL.x + 20, PANEL.y + 30);
  drawMinimap(ctx, s);
  const pct = Math.round(100 * s.explored.size / (s.maze.cols * s.maze.rows));
  ctx.fillStyle = COLORS.dim; ctx.font = '14px Verdana, sans-serif';
  ctx.fillText(`Explored ${pct}%  ·  chalk marks ${s.chalk.size}`, PANEL.x + 20, PANEL.y + 268);
  // Objective + tools
  ctx.fillStyle = COLORS.ink; ctx.font = '700 15px Verdana, sans-serif';
  ctx.fillText(s.shardsGot >= SHARDS_PER_DEPTH ? '▶ Gate unsealed — run for EXIT!' : `▶ Find ${SHARDS_PER_DEPTH - s.shardsGot} more sun shard${s.shardsGot === 2 ? '' : 's'}`, PANEL.x + 20, PANEL.y + 300);
  ctx.fillStyle = COLORS.dim; ctx.font = '13.5px Verdana, sans-serif';
  const lines = [
    'WASD / arrows — move (hold to flow)',
    'Shift — sprint (stamina below)',
    'Space — chalk this corridor ✕',
    'Click a corridor — guide-light',
    `   shows the way (+${3}s on the clock)`,
    'Wisp touch — +8s, lantern flares',
    'R — restart depth   P — pause',
  ];
  lines.forEach((l, i) => ctx.fillText(l, PANEL.x + 20, PANEL.y + 330 + i * 24));
  // Stamina
  ctx.fillStyle = COLORS.faint; ctx.font = '700 11px Verdana, sans-serif';
  ctx.fillText('SPRINT STAMINA', PANEL.x + 20, PANEL.y + 516);
  ctx.fillStyle = '#0a2536'; roundRect(ctx, PANEL.x + 20, PANEL.y + 528, PANEL.w - 40, 14, 7); ctx.fill();
  ctx.fillStyle = s.stamina > 0.25 ? COLORS.teal : COLORS.ember;
  if (s.stamina > 0.01) { roundRect(ctx, PANEL.x + 20, PANEL.y + 528, (PANEL.w - 40) * s.stamina, 14, 7); ctx.fill(); }
  ctx.fillStyle = COLORS.dim; ctx.font = '13px Verdana, sans-serif';
  ctx.fillText(s.best ? `Best full run: ${formatTime(s.best)}` : 'No full run yet — set the mark.', PANEL.x + 20, PANEL.y + 566);
  if (s.paused) {
    ctx.fillStyle = COLORS.gold; ctx.font = '700 20px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P', PANEL.x + PANEL.w / 2, PANEL.y + 250); ctx.textAlign = 'left';
  }
}

function drawMinimap(ctx, s) {
  const { maze } = s;
  const mw = PANEL.w - 40, mh = 196;
  const cs = Math.min(mw / maze.cols, mh / maze.rows);
  const ox = PANEL.x + 20 + (mw - cs * maze.cols) / 2, oy = PANEL.y + 48 + (mh - cs * maze.rows) / 2;
  ctx.fillStyle = '#071c2a'; roundRect(ctx, PANEL.x + 14, PANEL.y + 42, PANEL.w - 28, mh + 12, 10); ctx.fill();
  for (const c of maze.cells) {
    if (!s.explored.has(c.y * maze.cols + c.x)) continue;
    ctx.fillStyle = '#1d5c63';
    ctx.fillRect(ox + c.x * cs, oy + c.y * cs, cs + 0.5, cs + 0.5);
    ctx.strokeStyle = '#7dd3c8'; ctx.lineWidth = 1;
    for (let d = 0; d < 4; d++) {
      if (!c.walls[d]) continue;
      const x0 = ox + c.x * cs, y0 = oy + c.y * cs;
      ctx.beginPath();
      if (d === 0) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cs, y0); }
      if (d === 1) { ctx.moveTo(x0 + cs, y0); ctx.lineTo(x0 + cs, y0 + cs); }
      if (d === 2) { ctx.moveTo(x0, y0 + cs); ctx.lineTo(x0 + cs, y0 + cs); }
      if (d === 3) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cs); }
      ctx.stroke();
    }
    if (s.chalk.has(c.y * maze.cols + c.x)) {
      ctx.fillStyle = '#f0f9ff'; ctx.beginPath(); ctx.arc(ox + (c.x + 0.5) * cs, oy + (c.y + 0.5) * cs, Math.max(1.6, cs * 0.18), 0, 7); ctx.fill();
    }
  }
  for (const sh of s.shards) if (!sh.got && s.explored.has(sh.y * maze.cols + sh.x)) {
    ctx.fillStyle = COLORS.gold; ctx.beginPath(); ctx.arc(ox + (sh.x + 0.5) * cs, oy + (sh.y + 0.5) * cs, Math.max(2.4, cs * 0.3), 0, 7); ctx.fill();
  }
  // Exit beacon always glimmers on the map: the way out is worth finding.
  const ex = ox + (s.exit.x + 0.5) * cs, ey = oy + (s.exit.y + 0.5) * cs;
  ctx.strokeStyle = s.shardsGot >= SHARDS_PER_DEPTH ? COLORS.gold : COLORS.danger; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(4, cs * 0.55) + Math.sin(s.time * 4) * 1.6, 0, 7); ctx.stroke();
  ctx.fillStyle = s.shardsGot >= SHARDS_PER_DEPTH ? COLORS.gold : COLORS.danger;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(2.2, cs * 0.26), 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = COLORS.goldDeep; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ox + (s.player.px + 0.5) * cs, oy + (s.player.py + 0.5) * cs, Math.max(3, cs * 0.38), 0, 7); ctx.fill(); ctx.stroke();
}

function overlay(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(3,14,22,0.72)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(10,36,51,0.97)'; roundRect(ctx, 290, 150, 700, 420, 22); ctx.fill();
  ctx.strokeStyle = COLORS.goldDeep; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold; ctx.font = '700 52px Georgia, serif';
  ctx.fillText(title, W / 2, 232);
  ctx.fillStyle = COLORS.ink; ctx.font = '20px Georgia, serif';
  lines.forEach((l, i) => ctx.fillText(l, W / 2, 292 + i * 34));
  ctx.fillStyle = COLORS.teal; ctx.font = '700 21px Verdana, sans-serif';
  ctx.fillText(footer, W / 2, 516);
  ctx.textAlign = 'left';
}
function drawTitle(ctx, s) {
  overlay(ctx, 'LANTERN DEEP', [
    'Three flooded mazes. One lantern. A clock that never stops.',
    'Gather 3 sun shards on each depth to unseal the EXIT gate.',
    'Your map fills in as you walk — chalk ✕ the dead ends,',
    'click any corridor for a guide-light (+3s), sprint past wisps',
    'or pay +8s when one touches you. Wrong turns cost real time.',
    '',
    `Depth I: ${s.depthDef.cols}×${s.depthDef.rows} corridors, ${s.depthDef.wisps} wisps waiting.`,
  ], 'Press ENTER or click to light the lantern');
}
function drawDepthClear(ctx, s) {
  overlay(ctx, 'GATE REACHED!', [
    `${s.depthDef.name} — cleared.`,
    '',
    `Time so far: ${formatTime(s.elapsed)}`,
    `Moves so far: ${s.moves}`,
    `Map explored: ${Math.round(100 * s.explored.size / (s.maze.cols * s.maze.rows))}%`,
    '',
    'The water rises. The next maze is bigger,',
    'and its wisps are faster.',
  ], 'Press ENTER for the next depth');
}
function drawWin(ctx, s) {
  const rank = s.elapsed < 240 ? 'Lantern Saint' : s.elapsed < 360 ? 'Tide Runner' : s.elapsed < 540 ? 'Gate Keeper' : 'Damp but Victorious';
  overlay(ctx, 'YOU ESCAPED THE DEEP!', [
    `All three depths cleared — rank: ${rank}`,
    '',
    `Final time: ${formatTime(s.elapsed)}`,
    `Total moves: ${s.moves}   ·   Chalk marks: ${s.totalChalk}`,
    `Wisp touches: ${s.wispHits}   ·   Guide-lights: ${s.guideUses}`,
    s.best && s.elapsed <= s.best ? '★ New best run! ★' : (s.best ? `Best run: ${formatTime(s.best)}` : ''),
    '',
    'Every maze is freshly flooded on the next run.',
  ], 'Press ENTER to run it again, faster');
}
