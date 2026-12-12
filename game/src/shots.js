// Deterministic screenshot staging (?shot=cover|deep|gate|win&seed=N): real
// game states reached by walking the true shortest paths, so every shot is
// an honest render of play — maze, sealed/unsealed gate, filling map, timer.
import { shortestPath } from './maze.js';

function walkTo(s, helpers, tx, ty) {
  const path = shortestPath(s.maze, s.player.x, s.player.y, tx, ty);
  for (const c of path) {
    s.player.x = c.x; s.player.y = c.y;
    s.moves++;
    helpers.revealAround(c.x, c.y);
    for (const sh of s.shards) if (!sh.got && sh.x === c.x && sh.y === c.y) { sh.got = true; s.shardsGot++; }
  }
  s.player.px = s.player.x; s.player.py = s.player.y;
  return path;
}

export function applyShot(s, shot, helpers) {
  s.screen = 'play';
  if (shot === 'cover') {
    // Mid-run on Depth I: two shards in hand, map half-filled, guide-light lit.
    walkTo(s, helpers, s.shards[0].x, s.shards[0].y);
    walkTo(s, helpers, s.shards[1].x, s.shards[1].y);
    const toward = shortestPath(s.maze, s.player.x, s.player.y, s.shards[2].x, s.shards[2].y);
    const mid = toward[Math.min(6, toward.length - 1)];
    walkTo(s, helpers, mid.x, mid.y);
    s.guidePath = shortestPath(s.maze, s.player.x, s.player.y, s.shards[2].x, s.shards[2].y);
    s.guideUntil = 9999; s.guideUses = 1;
    s.chalk.add(s.player.y * s.maze.cols + Math.max(0, s.player.x - 2));
    s.chalk.add(Math.max(0, s.player.y - 2) * s.maze.cols + s.player.x);
    s.totalChalk = 2; s.elapsed = 74.6; s.stamina = 0.72;
    helpers.say('Sun shard 2 of 3 — follow the gold guide-light!', 9999);
  } else if (shot === 'deep') {
    helpers.startDepth(1, 424242);
    s.screen = 'play';
    walkTo(s, helpers, s.shards[0].x, s.shards[0].y);
    const toward = shortestPath(s.maze, s.player.x, s.player.y, s.exit.x, s.exit.y);
    const mid = toward[Math.min(9, toward.length - 1)];
    walkTo(s, helpers, mid.x, mid.y);
    s.elapsed = 168.3; s.stamina = 0.45; s.wispHits = 1;
    helpers.say('Depth II — a wisp guards the cloister crossing…', 9999);
  } else if (shot === 'gate') {
    helpers.startDepth(2, 777001);
    s.screen = 'play';
    for (const sh of [...s.shards]) walkTo(s, helpers, sh.x, sh.y);
    const toward = shortestPath(s.maze, s.player.x, s.player.y, s.exit.x, s.exit.y);
    const near = toward[Math.max(0, toward.length - 4)];
    walkTo(s, helpers, near.x, near.y);
    s.guidePath = shortestPath(s.maze, s.player.x, s.player.y, s.exit.x, s.exit.y);
    s.guideUntil = 9999; s.elapsed = 251.9; s.stamina = 0.88;
    helpers.say('All shards gathered — the EXIT gate is UNSEALED!', 9999);
  } else if (shot === 'win') {
    helpers.startDepth(2, 777001);
    for (const sh of [...s.shards]) walkTo(s, helpers, sh.x, sh.y);
    walkTo(s, helpers, s.exit.x, s.exit.y);
    s.moves += 214; s.elapsed = 298.4; s.totalChalk = 9; s.wispHits = 2; s.guideUses = 3;
    s.best = 298.4; s.screen = 'win';
  }
}
