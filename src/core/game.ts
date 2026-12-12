// Kaboom Pass rules. Pure logic, no DOM, so the sim and the bot can play it headless.
//
// - 6x4 board (drawn 4 wide x 6 tall for portrait phones).
// - Each player hides 3 bombs in secret. You can never step on your own bombs.
// - Every round both players pick a cell in secret; then both picks are revealed together:
//     safe cell            -> +1 point, the cell is marked with your color
//     opponent's bomb      -> KABOOM, you lose 1 of your 3 lives
//     both picked the same -> clash, nobody scores, the cell is burnt
// - The game ends when someone runs out of lives (they lose), or when only bombs are left
//   on the board (most points wins, then most lives, then whoever blew up later, else a draw).

export const COLS = 4;
export const ROWS = 6;
export const CELLS = COLS * ROWS;
export const BOMBS = 3;
export const LIVES = 3;

export type PlayerId = 0 | 1;

export type Cell =
  | { kind: 'free' }
  | { kind: 'safe'; by: PlayerId }
  | { kind: 'boom'; by: PlayerId; owner: PlayerId }
  | { kind: 'clash' };

export interface Player {
  bombs: number[];
  lives: number;
  points: number;
  /** Round of this player's first explosion (0 = never), used as a tiebreak. */
  firstBoom: number;
}

export type Outcome = 'safe' | 'boom' | 'clash';

export interface Step {
  player: PlayerId;
  cell: number;
  outcome: Outcome;
}

export interface Game {
  cells: Cell[];
  players: [Player, Player];
  /** Round about to be played (1-based). */
  round: number;
  over: boolean;
  winner: PlayerId | 'draw' | null;
  endReason: 'lives' | 'board' | null;
  /** Steps of the round just played. */
  last: [Step, Step] | null;
}

export const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);

export function validBombs(b: number[]): boolean {
  return (
    b.length === BOMBS &&
    new Set(b).size === BOMBS &&
    b.every((c) => Number.isInteger(c) && c >= 0 && c < CELLS)
  );
}

export function newGame(bombs: [number[], number[]]): Game {
  if (!validBombs(bombs[0]) || !validBombs(bombs[1])) throw new Error('invalid bombs');
  return {
    cells: Array.from({ length: CELLS }, () => ({ kind: 'free' }) as Cell),
    players: [
      { bombs: [...bombs[0]], lives: LIVES, points: 0, firstBoom: 0 },
      { bombs: [...bombs[1]], lives: LIVES, points: 0, firstBoom: 0 },
    ],
    round: 1,
    over: false,
    winner: null,
    endReason: null,
    last: null,
  };
}

/** Cells a player may step on: free and not one of their own bombs. */
export function legalCells(g: Game, p: PlayerId): number[] {
  const own = g.players[p].bombs;
  const out: number[] = [];
  g.cells.forEach((c, i) => {
    if (c.kind === 'free' && !own.includes(i)) out.push(i);
  });
  return out;
}

/** Free cells without anybody's bomb. Safe cells are legal for both players. */
export function safeCellsLeft(g: Game): number {
  const all = [...g.players[0].bombs, ...g.players[1].bombs];
  return g.cells.filter((c, i) => c.kind === 'free' && !all.includes(i)).length;
}

/** Bombs a player still has hidden on the board (not exploded yet). */
export function bombsLeft(g: Game, p: PlayerId): number {
  return g.players[p].bombs.filter((b) => g.cells[b].kind === 'free').length;
}

export function playRound(g: Game, picks: [number, number]): Game {
  if (g.over) throw new Error('game over');
  for (const p of [0, 1] as PlayerId[]) {
    if (!legalCells(g, p).includes(picks[p])) throw new Error(`illegal pick for player ${p}`);
  }
  const next: Game = structuredClone(g);
  let steps: [Step, Step];

  if (picks[0] === picks[1]) {
    // Neither can pick their own bomb, so a shared cell is never a bomb.
    next.cells[picks[0]] = { kind: 'clash' };
    steps = [
      { player: 0, cell: picks[0], outcome: 'clash' },
      { player: 1, cell: picks[1], outcome: 'clash' },
    ];
  } else {
    steps = ([0, 1] as PlayerId[]).map((p): Step => {
      const cell = picks[p];
      const opp = other(p);
      if (next.players[opp].bombs.includes(cell)) {
        next.players[p].lives--;
        if (!next.players[p].firstBoom) next.players[p].firstBoom = g.round;
        next.cells[cell] = { kind: 'boom', by: p, owner: opp };
        return { player: p, cell, outcome: 'boom' };
      }
      next.players[p].points++;
      next.cells[cell] = { kind: 'safe', by: p };
      return { player: p, cell, outcome: 'safe' };
    }) as [Step, Step];
  }

  next.last = steps;
  next.round++;

  const [a, b] = next.players;
  if (a.lives <= 0 || b.lives <= 0) {
    next.over = true;
    next.endReason = 'lives';
    if (a.lives <= 0 && b.lives <= 0) next.winner = byScore(next);
    else next.winner = a.lives <= 0 ? 1 : 0;
  } else if (safeCellsLeft(next) === 0) {
    next.over = true;
    next.endReason = 'board';
    next.winner = byScore(next);
  }
  return next;
}

function byScore(g: Game): PlayerId | 'draw' {
  const [a, b] = g.players;
  if (a.points !== b.points) return a.points > b.points ? 0 : 1;
  if (a.lives !== b.lives) return a.lives > b.lives ? 0 : 1;
  // Still tied: whoever blew up first loses (never = round infinity).
  const fa = a.firstBoom || Infinity;
  const fb = b.firstBoom || Infinity;
  if (fa !== fb) return fa > fb ? 0 : 1;
  return 'draw';
}
