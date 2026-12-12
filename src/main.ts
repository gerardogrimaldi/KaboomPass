import './style.css';
import {
  BOMBS,
  COLS,
  CELLS,
  LIVES,
  legalCells,
  newGame,
  playRound,
  type Game,
  type PlayerId,
  type Step,
} from './core/game.ts';
import { botBombs, botPick } from './core/bot.ts';
import { mulberry32 } from './core/rng.ts';
import { dict, detectLang, type Lang } from './ui/i18n.ts';
import { PLAYER_COLORS, PLAYER_DARK, SVG_DEFS, bombSvg, clashSvg, heartSvg, pawSvg } from './ui/art.ts';
import { buzz, isMuted, sfx, toggleMute } from './ui/sound.ts';

type Mode = 'pvp' | 'cpu';
type Screen =
  | { s: 'title' }
  | { s: 'howto' }
  | { s: 'names' }
  | { s: 'curtain'; player: PlayerId; then: 'setup' | 'pick' }
  | { s: 'setup'; player: PlayerId; sel: number[] }
  | { s: 'pick'; player: PlayerId; sel: number | null }
  | { s: 'thinking' }
  | { s: 'ready' }
  | { s: 'reveal'; stage: 'drop' | 'done' }
  | { s: 'over' };

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed'));
const rng = seed ? mulberry32(seed) : Math.random;

const S = {
  lang: detectLang() as Lang,
  mode: 'pvp' as Mode,
  names: [localStorage.getItem('kp.n0') || '', localStorage.getItem('kp.n1') || ''] as [string, string],
  bombs: [[], []] as [number[], number[]],
  game: null as Game | null,
  prev: null as Game | null,
  picks: [null, null] as [number | null, number | null],
  screen: { s: 'title' } as Screen,
  quitArmed: false,
};

const t = () => dict[S.lang];
const app = document.getElementById('app')!;
document.body.insertAdjacentHTML('afterbegin', SVG_DEFS);

function name(p: PlayerId): string {
  if (S.mode === 'cpu') return p === 0 ? S.names[0] || t().p1 : t().cpu;
  return S.names[p].trim() || (p === 0 ? t().p1 : t().p2);
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const nm = (p: PlayerId) => `<b style="color:${PLAYER_COLORS[p]}">${esc(name(p))}</b>`;

function go(screen: Screen) {
  S.screen = screen;
  S.quitArmed = false;
  render();
}

// ---------- flow ----------

function startGame(mode: Mode) {
  S.mode = mode;
  S.bombs = [[], []];
  S.game = S.prev = null;
  if (mode === 'pvp') go({ s: 'curtain', player: 0, then: 'setup' });
  else go({ s: 'setup', player: 0, sel: [] });
}

function finishSetup(p: PlayerId, sel: number[]) {
  S.bombs[p] = [...sel];
  if (S.mode === 'pvp' && p === 0) return go({ s: 'curtain', player: 1, then: 'setup' });
  if (S.mode === 'cpu') S.bombs[1] = botBombs(rng);
  S.game = newGame(S.bombs);
  beginRound();
}

function beginRound() {
  S.picks = [null, null];
  if (S.mode === 'pvp') go({ s: 'curtain', player: 0, then: 'pick' });
  else go({ s: 'pick', player: 0, sel: null });
}

function confirmPick(p: PlayerId, cell: number) {
  S.picks[p] = cell;
  if (S.mode === 'pvp') {
    if (p === 0) go({ s: 'curtain', player: 1, then: 'pick' });
    else go({ s: 'ready' });
    return;
  }
  go({ s: 'thinking' });
  setTimeout(() => {
    if (S.screen.s !== 'thinking') return; // player quit meanwhile
    S.picks[1] = botPick(S.game!, 1, rng);
    reveal();
  }, 700 + rng() * 600);
}

function reveal() {
  S.prev = S.game;
  S.game = playRound(S.prev!, S.picks as [number, number]);
  sfx.whoosh();
  go({ s: 'reveal', stage: 'drop' });
  setTimeout(() => {
    if (S.screen.s !== 'reveal') return; // player quit meanwhile
    go({ s: 'reveal', stage: 'done' });
    const steps = S.game!.last!;
    if (steps.some((x) => x.outcome === 'boom')) {
      sfx.boom();
      buzz([80, 40, 160]);
    } else if (steps[0].outcome === 'clash') {
      sfx.clash();
      buzz(60);
    } else sfx.safe();
  }, 950);
}

// ---------- views ----------

interface BoardOpts {
  game: Game | null;
  /** Bombs to draw on free cells: none, one player's, or everyone's (game over). */
  bombs: 'none' | PlayerId | 'all';
  /** Cells that react to taps. */
  tappable?: Set<number>;
  /** Highlighted cells and the color to use. */
  selected?: number[];
  selColor?: PlayerId;
  /** Setup: selected cells show a bomb. */
  setup?: boolean;
  /** Reveal: picks that are about to land. */
  pending?: [number, number];
  /** Cells that just resolved (play their animation). */
  fresh?: Step[];
}

function cellInner(i: number, o: BoardOpts): { cls: string; html: string } {
  const g = o.game;
  const c = g?.cells[i];
  const fresh = o.fresh?.find((s) => s.cell === i);
  if (c && c.kind === 'safe')
    return { cls: `used ${fresh ? 'pop' : ''}`, html: pawSvg(PLAYER_COLORS[c.by]) };
  if (c && c.kind === 'boom')
    return {
      cls: `used crater ${fresh ? 'explode' : ''}`,
      html: bombSvg(PLAYER_COLORS[c.owner], PLAYER_DARK[c.owner], true) + `<span class="by" style="background:${PLAYER_COLORS[c.by]}"></span>`,
    };
  if (c && c.kind === 'clash') return { cls: `used ${fresh ? 'shake' : ''}`, html: clashSvg() };

  if (o.pending) {
    const [a, b] = o.pending;
    if (a === i && b === i) return { cls: 'pending both', html: `<span class="token t0"></span><span class="token t1"></span>` };
    if (a === i) return { cls: 'pending', html: `<span class="token t0"></span>` };
    if (b === i) return { cls: 'pending', html: `<span class="token t1"></span>` };
  }
  const owners: PlayerId[] = [];
  if (g && o.bombs !== 'none') {
    for (const p of [0, 1] as PlayerId[]) {
      if ((o.bombs === 'all' || o.bombs === p) && g.players[p].bombs.includes(i)) owners.push(p);
    }
  }
  const selected = o.selected?.includes(i);
  if (o.setup && selected) {
    const p = o.selColor!;
    return { cls: 'mine placed', html: bombSvg(PLAYER_COLORS[p], PLAYER_DARK[p]) };
  }
  if (owners.length) {
    const html = owners.map((p) => bombSvg(PLAYER_COLORS[p], PLAYER_DARK[p])).join('');
    return { cls: `mine ${owners.length === 2 ? 'double' : ''} ${o.bombs === 'all' ? 'shown' : 'locked'}`, html };
  }
  if (selected) return { cls: 'chosen', html: `<div class="ghost">${pawSvg(PLAYER_COLORS[o.selColor!])}</div>` };
  return { cls: '', html: '' };
}

function boardView(o: BoardOpts): string {
  let html = `<div class="board" style="--cols:${COLS}">`;
  for (let i = 0; i < CELLS; i++) {
    const { cls, html: inner } = cellInner(i, o);
    const tap = o.tappable?.has(i);
    const sel = o.selColor !== undefined ? `--sel:${PLAYER_COLORS[o.selColor]}` : '';
    html += `<button class="cell ${cls} ${tap ? 'tap' : ''}" style="${sel}" ${tap ? `data-act="cell" data-arg="${i}"` : 'tabindex="-1"'} aria-label="${i + 1}">${inner}</button>`;
  }
  return html + '</div>';
}

function scoreboard(g: Game, round: number): string {
  const chip = (p: PlayerId) => {
    const pl = g.players[p];
    const hearts = Array.from({ length: LIVES }, (_, k) => heartSvg(k < pl.lives)).join('');
    return `<div class="chip p${p}">
      <div class="chip-name">${esc(name(p))}</div>
      <div class="chip-row"><span class="hearts">${hearts}</span><span class="pts">★ ${pl.points}</span></div>
    </div>`;
  };
  return `<div class="scoreboard">${chip(0)}<div class="round">${t().round(round)}</div>${chip(1)}</div>`;
}

const quitBtn = () =>
  `<button class="quit ${S.quitArmed ? 'armed' : ''}" data-act="quit">${S.quitArmed ? (S.lang === 'es' ? '¿Salir?' : 'Quit?') : '✕'}</button>`;

function topbar(): string {
  return `<div class="topbar">
    <button class="pill" data-act="lang">${S.lang === 'es' ? 'EN' : 'ES'}</button>
    <button class="pill" data-act="mute">${isMuted() ? '🔇' : '🔊'}</button>
  </div>`;
}

function view(): string {
  const sc = S.screen;
  const T = t();
  switch (sc.s) {
    case 'title':
      return `<div class="screen title">
        ${topbar()}
        <div class="logo-wrap">
          <div class="logo-bombs">
            <span class="lb l">${bombSvg(PLAYER_COLORS[0], PLAYER_DARK[0])}</span>
            <span class="lb r">${bombSvg(PLAYER_COLORS[1], PLAYER_DARK[1])}</span>
          </div>
          <h1 class="logo"><span>KABOOM</span><span>PASS</span></h1>
          <p class="tagline">${T.tagline}</p>
        </div>
        <div class="menu">
          <button class="big b0" data-act="pvp"><span>${T.twoPlayers}</span><small>${T.twoPlayersSub}</small></button>
          <button class="big b1" data-act="cpu"><span>${T.vsCpu}</span><small>${T.vsCpuSub}</small></button>
          <button class="link" data-act="howto">${T.howTo}</button>
        </div>
      </div>`;

    case 'howto':
      return `<div class="screen howto">
        <h2>${T.howTo}</h2>
        <ol>${T.rules.map((r) => `<li>${r}</li>`).join('')}</ol>
        <button class="big" data-act="menu">${T.back}</button>
      </div>`;

    case 'names':
      return `<div class="screen names">
        <h2>${T.namesTitle}</h2>
        <label class="name-in p0"><input data-name="0" maxlength="12" placeholder="${T.p1}" value="${esc(S.names[0])}"></label>
        <label class="name-in p1"><input data-name="1" maxlength="12" placeholder="${T.p2}" value="${esc(S.names[1])}"></label>
        <button class="big b0" data-act="start-pvp">${T.play}</button>
        <button class="link" data-act="menu">${T.back}</button>
      </div>`;

    case 'curtain': {
      const p = sc.player;
      const o: PlayerId = p === 0 ? 1 : 0;
      return `<div class="screen curtain c${p}">
        ${quitBtn()}
        <div class="curtain-ico">📱</div>
        <h2>${T.curtainTitle(esc(name(p)))}</h2>
        <p class="look">${T.curtainLook(esc(name(o)))}</p>
        <button class="big light" data-act="uncover">${T.curtainBtn(esc(name(p)))}</button>
      </div>`;
    }

    case 'setup': {
      const p = sc.player;
      const free = new Set(Array.from({ length: CELLS }, (_, i) => i));
      const done = sc.sel.length === BOMBS;
      return `<div class="screen play">
        ${quitBtn()}
        <h2 class="prompt">${T.setupTitle(nm(p))}</h2>
        <p class="hint">${T.setupHint}</p>
        ${boardView({ game: null, bombs: 'none', tappable: free, selected: sc.sel, selColor: p, setup: true })}
        <div class="actions">
          <div class="count">${T.setupCount(sc.sel.length)}</div>
          <button class="big b${p}" data-act="setup-done" ${done ? '' : 'disabled'}>${T.done}</button>
        </div>
      </div>`;
    }

    case 'pick': {
      const p = sc.player;
      const g = S.game!;
      return `<div class="screen play">
        ${quitBtn()}
        ${scoreboard(g, g.round)}
        <h2 class="prompt">${T.pickTitle(nm(p))}</h2>
        <p class="hint">${T.pickHint}</p>
        ${boardView({ game: g, bombs: p, tappable: new Set(legalCells(g, p)), selected: sc.sel === null ? [] : [sc.sel], selColor: p })}
        <div class="actions">
          <button class="big b${p}" data-act="step" ${sc.sel === null ? 'disabled' : ''}>${sc.sel === null ? T.chooseCell : T.step}</button>
        </div>
      </div>`;
    }

    case 'thinking': {
      const g = S.game!;
      return `<div class="screen play">
        ${quitBtn()}
        ${scoreboard(g, g.round)}
        <h2 class="prompt thinking">${T.thinking}</h2>
        <p class="hint">&nbsp;</p>
        ${boardView({ game: g, bombs: 'none' })}
        <div class="actions"><div class="dots"><i></i><i></i><i></i></div></div>
      </div>`;
    }

    case 'ready': {
      const g = S.game!;
      return `<div class="screen play">
        ${quitBtn()}
        ${scoreboard(g, g.round)}
        <h2 class="prompt">${T.readyTitle}</h2>
        <p class="hint">${T.readyHint}</p>
        ${boardView({ game: g, bombs: 'none' })}
        <div class="actions"><button class="big gold pulse" data-act="reveal">${T.reveal}</button></div>
      </div>`;
    }

    case 'reveal': {
      const drop = sc.stage === 'drop';
      const g = drop ? S.prev! : S.game!;
      const steps = S.game!.last!;
      const line = (s: Step) => {
        const txt = s.outcome === 'safe' ? T.safe : s.outcome === 'boom' ? T.boom : T.clash;
        return `<div class="result r-${s.outcome}">${nm(s.player)} <span>${txt}</span></div>`;
      };
      const results = drop
        ? `<div class="results"><div class="result">&nbsp;</div><div class="result">&nbsp;</div></div>`
        : steps[0].outcome === 'clash'
          ? `<div class="results"><div class="result r-clash"><span>${T.clash}</span></div><div class="result">&nbsp;</div></div>`
          : `<div class="results">${line(steps[0])}${line(steps[1])}</div>`;
      const over = S.game!.over;
      return `<div class="screen play">
        ${quitBtn()}
        ${scoreboard(g, S.prev!.round)}
        ${results}
        ${boardView({ game: g, bombs: 'none', pending: drop ? (S.picks as [number, number]) : undefined, fresh: drop ? undefined : steps })}
        <div class="actions">${
          drop ? '' : `<button class="big ${over ? 'gold' : 'light'}" data-act="${over ? 'to-over' : 'next'}">${over ? T.seeResult : T.next}</button>`
        }</div>
      </div>`;
    }

    case 'over': {
      const g = S.game!;
      const w = g.winner!;
      const head = w === 'draw' ? T.draw : T.win(esc(name(w)));
      let reason = '';
      if (g.endReason === 'lives') {
        const dead = ([0, 1] as PlayerId[]).filter((p) => g.players[p].lives <= 0);
        reason = dead.length === 1 ? T.reasonLives(esc(name(dead[0]))) : '';
      } else reason = T.reasonBoard;
      const [a, b] = g.players;
      if (w !== 'draw' && a.points === b.points && a.lives === b.lives) reason += ' ' + T.reasonTie;
      return `<div class="screen play over ${w === 'draw' ? '' : `w${w}`}">
        ${scoreboard(g, g.round - 1)}
        <h2 class="winner">${head}</h2>
        <p class="hint">${reason}</p>
        ${boardView({ game: g, bombs: 'all' })}
        <div class="actions row">
          <button class="big light" data-act="menu">${T.menu}</button>
          <button class="big gold" data-act="rematch">${T.rematch}</button>
        </div>
      </div>`;
    }
  }
}

function render() {
  document.documentElement.lang = S.lang;
  if (S.screen.s === 'curtain') document.body.dataset.curtain = String(S.screen.player);
  else delete document.body.dataset.curtain;
  app.innerHTML = view();
  afterRender();
}

/** Particles for explosions and confetti for a win. */
function afterRender() {
  const sc = S.screen;
  if (sc.s === 'reveal' && sc.stage === 'done') {
    app.querySelectorAll<HTMLElement>('.cell.explode').forEach((cell) => burst(cell, ['#ffd166', '#ff8c42', '#ff5e5b', '#fff6d6'], 22, 90));
    app.querySelectorAll<HTMLElement>('.cell.pop').forEach((cell) => burst(cell, ['#fff', '#ffe9a8'], 8, 40));
    if (app.querySelector('.cell.explode')) app.querySelector('.board')?.classList.add('quake');
  }
  if (sc.s === 'over' && S.game!.winner !== 'draw') {
    const p = S.game!.winner as PlayerId;
    const h = app.querySelector<HTMLElement>('.winner');
    if (h) burst(h, [PLAYER_COLORS[p], '#ffd166', '#fff', '#7ee0b5'], 40, 160);
  }
}

function burst(el: HTMLElement, colors: string[], n: number, dist: number) {
  for (let k = 0; k < n; k++) {
    const d = document.createElement('i');
    d.className = 'particle';
    const ang = rng() * Math.PI * 2;
    const r = dist * (0.5 + rng() * 0.7);
    d.style.setProperty('--dx', `${Math.cos(ang) * r}px`);
    d.style.setProperty('--dy', `${Math.sin(ang) * r}px`);
    d.style.setProperty('--s', `${4 + rng() * 8}px`);
    d.style.background = colors[k % colors.length];
    d.style.animationDelay = `${rng() * 60}ms`;
    el.appendChild(d);
    setTimeout(() => d.remove(), 1000);
  }
}

// ---------- input ----------

app.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.name) {
    const i = Number(el.dataset.name);
    S.names[i] = el.value;
    localStorage.setItem(`kp.n${i}`, el.value);
  }
});

app.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!el || (el as HTMLButtonElement).disabled) return;
  const act = el.dataset.act!;
  const sc = S.screen;
  switch (act) {
    case 'lang':
      S.lang = S.lang === 'es' ? 'en' : 'es';
      localStorage.setItem('kp.lang', S.lang);
      return render();
    case 'mute':
      toggleMute();
      return render();
    case 'howto':
      sfx.tap();
      return go({ s: 'howto' });
    case 'menu':
      sfx.tap();
      return go({ s: 'title' });
    case 'pvp':
      sfx.tap();
      return go({ s: 'names' });
    case 'start-pvp':
      sfx.tap();
      return startGame('pvp');
    case 'cpu':
      sfx.tap();
      return startGame('cpu');
    case 'rematch':
      sfx.tap();
      return startGame(S.mode);
    case 'quit':
      if (!S.quitArmed) {
        S.quitArmed = true;
        render();
        setTimeout(() => {
          if (S.quitArmed) {
            S.quitArmed = false;
            render();
          }
        }, 2500);
        return;
      }
      return go({ s: 'title' });
    case 'uncover':
      if (sc.s !== 'curtain') return;
      sfx.whoosh();
      return go(sc.then === 'setup' ? { s: 'setup', player: sc.player, sel: [] } : { s: 'pick', player: sc.player, sel: null });
    case 'cell': {
      const i = Number(el.dataset.arg);
      if (sc.s === 'setup') {
        const sel = sc.sel.includes(i) ? sc.sel.filter((x) => x !== i) : sc.sel.length < BOMBS ? [...sc.sel, i] : sc.sel;
        if (sel !== sc.sel) sfx.place();
        buzz(15);
        return go({ ...sc, sel });
      }
      if (sc.s === 'pick') {
        sfx.tap();
        buzz(10);
        return go({ ...sc, sel: sc.sel === i ? null : i });
      }
      return;
    }
    case 'setup-done':
      if (sc.s !== 'setup') return;
      sfx.tap();
      return finishSetup(sc.player, sc.sel);
    case 'step':
      if (sc.s !== 'pick' || sc.sel === null) return;
      sfx.tap();
      return confirmPick(sc.player, sc.sel);
    case 'reveal':
      return reveal();
    case 'next':
      sfx.tap();
      return beginRound();
    case 'to-over':
      sfx.win();
      return go({ s: 'over' });
  }
});

render();
