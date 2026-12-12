// Inline SVG art, drawn in code.
export const PLAYER_COLORS = ['#ff6b81', '#4d9dff'] as const;
export const PLAYER_DARK = ['#c2385a', '#2563c9'] as const;

/** Cute round bomb with a lit fuse. `sleepy` = closed eyes (exploded bombs). */
export function bombSvg(color: string, dark: string, sleepy = false): string {
  const eyes = sleepy
    ? `<path d="M37 58 q4 4 8 0 M55 58 q4 4 8 0" stroke="#1d1a2e" stroke-width="3" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="41" cy="58" rx="4" ry="5.5" fill="#1d1a2e"/><ellipse cx="59" cy="58" rx="4" ry="5.5" fill="#1d1a2e"/>
       <circle cx="42.5" cy="56" r="1.6" fill="#fff"/><circle cx="60.5" cy="56" r="1.6" fill="#fff"/>`;
  return `<svg viewBox="0 0 100 100" class="bomb">
    <path d="M62 26 q8 -14 20 -10" stroke="#7a5a3a" stroke-width="4" fill="none" stroke-linecap="round"/>
    ${sleepy ? '' : `<g class="spark"><circle cx="83" cy="15" r="6" fill="#ffd166"/><circle cx="83" cy="15" r="3" fill="#fff6d6"/></g>`}
    <rect x="50" y="22" width="16" height="12" rx="3" transform="rotate(30 58 28)" fill="${dark}"/>
    <circle cx="50" cy="60" r="30" fill="${color}"/>
    <circle cx="50" cy="60" r="30" fill="url(#shade)"/>
    <ellipse cx="38" cy="44" rx="9" ry="6" fill="#fff" opacity=".55" transform="rotate(-30 38 44)"/>
    ${eyes}
    <ellipse cx="33" cy="67" rx="5" ry="3" fill="#ff9fb4" opacity=".7"/>
    <ellipse cx="67" cy="67" rx="5" ry="3" fill="#ff9fb4" opacity=".7"/>
    <path d="M45 68 q5 5 10 0" stroke="#1d1a2e" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  </svg>`;
}

/** Paw print: a safe step. */
export function pawSvg(color: string): string {
  return `<svg viewBox="0 0 100 100" class="paw">
    <ellipse cx="50" cy="62" rx="20" ry="17" fill="${color}"/>
    <ellipse cx="26" cy="40" rx="8" ry="10" fill="${color}" transform="rotate(-20 26 40)"/>
    <ellipse cx="42" cy="27" rx="8" ry="10" fill="${color}" transform="rotate(-6 42 27)"/>
    <ellipse cx="58" cy="27" rx="8" ry="10" fill="${color}" transform="rotate(6 58 27)"/>
    <ellipse cx="74" cy="40" rx="8" ry="10" fill="${color}" transform="rotate(20 74 40)"/>
  </svg>`;
}

/** Crossed sparks: both players picked the same cell. */
export function clashSvg(): string {
  return `<svg viewBox="0 0 100 100" class="clash-ico">
    <path d="M50 12 L58 40 L88 38 L63 55 L74 86 L50 66 L26 86 L37 55 L12 38 L42 40 Z"
      fill="#ffd166" stroke="#f08a24" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="50" cy="50" r="9" fill="#fff6d6"/>
  </svg>`;
}

export function heartSvg(full: boolean): string {
  return `<svg viewBox="0 0 24 24" class="heart ${full ? 'full' : 'empty'}">
    <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.1 1.7-1.9 3.2-3.1 5.3-3.1 3.7 0 5.8 3.8 4.3 7.3C19.5 16.4 12 21 12 21z"/>
  </svg>`;
}

/** Shared gradient used by bombs. Inserted once into the page. */
export const SVG_DEFS = `<svg width="0" height="0" style="position:absolute">
  <defs><radialGradient id="shade" cx="35%" cy="30%" r="75%">
    <stop offset="0%" stop-color="#fff" stop-opacity=".25"/>
    <stop offset="60%" stop-color="#000" stop-opacity="0"/>
    <stop offset="100%" stop-color="#000" stop-opacity=".35"/>
  </radialGradient></defs></svg>`;
