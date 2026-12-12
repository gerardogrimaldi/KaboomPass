// Headless check: plays many bot-vs-bot games and prints how games end.
// Run: npm run sim            (10000 games)
//      npm run sim -- 50000
import { newGame, playRound, type Game } from '../src/core/game.ts';
import { botBombs, botPick } from '../src/core/bot.ts';
import { mulberry32 } from '../src/core/rng.ts';

declare const process: { argv: string[] };
const count = Number(process.argv[2] ?? 10000);
const stats = { p0: 0, p1: 0, draw: 0, lives: 0, board: 0, rounds: 0, maxRounds: 0, booms: 0, clashes: 0 };

for (let i = 0; i < count; i++) {
  const rng = mulberry32(i + 1);
  let g: Game = newGame([botBombs(rng), botBombs(rng)]);
  while (!g.over) {
    g = playRound(g, [botPick(g, 0, rng), botPick(g, 1, rng)]);
    for (const s of g.last!) {
      if (s.outcome === 'boom') stats.booms++;
      if (s.outcome === 'clash') stats.clashes += 0.5;
    }
  }
  const rounds = g.round - 1;
  stats.rounds += rounds;
  stats.maxRounds = Math.max(stats.maxRounds, rounds);
  stats[g.endReason!]++;
  stats[g.winner === 'draw' ? 'draw' : g.winner === 0 ? 'p0' : 'p1']++;
}

const pct = (n: number) => `${((100 * n) / count).toFixed(1)}%`;
console.log(`${count} games`);
console.log(`wins  P1 ${pct(stats.p0)}  P2 ${pct(stats.p1)}  draw ${pct(stats.draw)}`);
console.log(`end   out of lives ${pct(stats.lives)}  only bombs left ${pct(stats.board)}`);
console.log(`rounds avg ${(stats.rounds / count).toFixed(1)}  max ${stats.maxRounds}`);
console.log(`per game  booms ${(stats.booms / count).toFixed(2)}  clashes ${(stats.clashes / count).toFixed(2)}`);
