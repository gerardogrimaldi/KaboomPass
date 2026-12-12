// The machine player. It plays fair: it never looks at the other player's bombs.
// Every free cell is equally likely to hide a bomb, so a random legal pick is as good as any.
import { BOMBS, CELLS, legalCells, type Game, type PlayerId } from './game.ts';
import { shuffle } from './rng.ts';

export function botBombs(rng: () => number): number[] {
  const cells = shuffle(Array.from({ length: CELLS }, (_, i) => i), rng);
  return cells.slice(0, BOMBS);
}

export function botPick(g: Game, p: PlayerId, rng: () => number): number {
  const legal = legalCells(g, p);
  return legal[Math.floor(rng() * legal.length)];
}
