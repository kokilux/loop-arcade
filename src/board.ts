import type { Theme } from './data';
import { allEdges, edgeKey, hasLine, type Edge, type Game } from './logic';
import { colors, rarity } from './cosmetics';

export const CELL = 44;
export const PAD = 18;

export type Vertex = { r: number; c: number };
export const boardSize = (g: Game) => g.puzzle.size * CELL + PAD * 2;
export const vertexCoord = (n: number) => PAD + n * CELL;

export function boardPoint(g: Game, svg: SVGSVGElement, clientX: number, clientY: number) {
  const box = svg.getBoundingClientRect();
  if (box.width <= 0 || box.height <= 0) return null;
  const size = boardSize(g);
  return {
    x: ((clientX - box.left) * size) / box.width,
    y: ((clientY - box.top) * size) / box.height
  };
}

export function closestVertex(g: Game, p: { x: number; y: number }): Vertex {
  return {
    r: Math.max(0, Math.min(g.puzzle.size, Math.round((p.y - PAD) / CELL))),
    c: Math.max(0, Math.min(g.puzzle.size, Math.round((p.x - PAD) / CELL)))
  };
}

export function nearVertex(g: Game, p: { x: number; y: number }) {
  const v = closestVertex(g, p);
  return Math.hypot(p.x - vertexCoord(v.c), p.y - vertexCoord(v.r)) <= CELL * 0.4 ? v : null;
}

export function edgeBetween(a: Vertex, b: Vertex): Edge {
  return a.r === b.r
    ? { axis: 'h', r: a.r, c: Math.min(a.c, b.c) }
    : { axis: 'v', r: Math.min(a.r, b.r), c: a.c };
}

export function nextVertex(from: Vertex, to: Vertex): Vertex {
  const dr = to.r - from.r;
  const dc = to.c - from.c;
  return Math.abs(dc) >= Math.abs(dr)
    ? { r: from.r, c: from.c + Math.sign(dc) }
    : { r: from.r + Math.sign(dr), c: from.c };
}

export const movedEnough = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y) >= CELL * 0.3;

const xy = (e: Edge) =>
  e.axis === 'h'
    ? { x: (vertexCoord(e.c) + vertexCoord(e.c + 1)) / 2, y: vertexCoord(e.r) }
    : { x: vertexCoord(e.c), y: (vertexCoord(e.r) + vertexCoord(e.r + 1)) / 2 };

const segment = (e: Edge) =>
  e.axis === 'h'
    ? `M${vertexCoord(e.c)} ${vertexCoord(e.r)}H${vertexCoord(e.c + 1)}`
    : `M${vertexCoord(e.c)} ${vertexCoord(e.r)}V${vertexCoord(e.r + 1)}`;

export function nearestEdge(g: Game, svg: SVGSVGElement, clientX: number, clientY: number): Edge | null {
  const pt = boardPoint(g, svg, clientX, clientY);
  if (!pt) return null;
  let found: Edge | null = null;
  let best = Infinity;
  for (const e of allEdges(g.puzzle)) {
    const p = xy(e);
    const d = Math.hypot(pt.x - p.x, pt.y - p.y);
    if (d < best) {
      best = d;
      found = e;
    }
  }
  return best < CELL * 0.58 ? found : null;
}

function actor(t: Theme, x: number, y: number, variant = 0, angle = 0) {
  const { primary: a, secondary: b } = colors(t, variant);
  const shapes: Record<string, string> = {
    spark: `<path d="M-11 0L-3 -8L9 -5L13 0L9 5L-3 8Z" fill="${a}"/><path d="M-12 -10L-17 -14M-12 10L-17 14" stroke="${b}" stroke-width="2"/>`,
    lcd: `<rect x="-11" y="-9" width="22" height="18" rx="1" fill="${a}"/><path d="M-14 -6h3M11 6h3" stroke="${b}" stroke-width="3"/>`,
    ship: `<path d="M-14 -6L-3 -10L15 0L-3 10L-14 6L-9 0Z" fill="${a}"/><path d="M-14 -7L-20 -10L-17 0L-20 10L-14 7" fill="${b}"/>`,
    climber: `<rect x="-11" y="-9" width="20" height="18" rx="2" fill="${a}"/><path d="M8 -8L16 -11L16 -5M8 8L16 11L16 5" stroke="${b}" stroke-width="2" fill="none"/>`,
    relic: `<path d="M-10 -10H10L14 0L10 10H-10L-14 0Z" fill="${a}"/><path d="M-8 -5L-15 -9M-8 5L-15 9" stroke="${b}" stroke-width="2"/>`,
    racer: `<path d="M-14 -6L5 -9L16 0L5 9L-14 6Z" fill="${a}"/><circle cx="-8" cy="-9" r="3" fill="${b}"/><circle cx="-8" cy="9" r="3" fill="${b}"/>`,
    vector: `<path d="M-13 -9L15 0L-13 9L-5 0Z" fill="${t.background}" stroke="${a}" stroke-width="2.5"/>`,
    fighter: `<path d="M-11 -7L-2 -11L10 -8L16 -2L11 9H-8L-13 3Z" fill="${a}"/><path d="M-8 -8V5M-2 -10V5M4 -8V5" stroke="${b}" stroke-width="1.5"/>`,
    leaf: `<path d="M-14 0Q-2 -13 15 0Q-2 13 -14 0Z" fill="${a}"/><path d="M-11 0H10M-3 0L3 -6M0 0L5 5" stroke="${b}" stroke-width="1.2" fill="none"/>`,
    beat: `<circle r="11" fill="${a}"/><circle cx="-4" r="3" fill="${b}"/><path d="M9 -8h6v6" fill="none" stroke="${b}" stroke-width="2"/>`
  };
  const gear = [
    '<path d="M-20 -17L-4 -12L-11 -6L-5 -4L-21 5L-14 -5L-20 -7Z"/>',
    '<path d="M-1 -19A15 15 0 1 0 -1 19Q-28 0 -1 -19Z"/><circle cx="3" cy="-16" r="2"/>',
    '<path d="M-3 -10L-20 -19L-17 -10L-10 -6L-20 -6L-11 0L-20 6L-10 6L-17 10L-20 19L-3 10L-10 0Z"/>',
    '<path d="M-16 -12L-10 -18L-5 -12L0 -21L5 -12L10 -18L16 -12L9 -8H-9Z"/><path fill="white" d="M0 -18L3 -13L0 -10L-3 -13Z"/>'
  ];
  const accessory = variant >= 6 ? `<g fill="${b}" stroke="${a}" stroke-width="1.3">${gear[variant-6] || ''}</g>` :
    variant === 2
      ? `<path d="M-12 -12L-7 -18L-2 -12M6 -13l5 -5 3 6" fill="none" stroke="${b}" stroke-width="2"/>`
      : variant === 3
        ? `<circle cx="-14" cy="-14" r="3" fill="${b}"/><circle cx="13" cy="-14" r="2" fill="${a}"/>`
        : variant === 4
          ? `<path d="M-18 0Q-22 -12 -13 -19M-18 0Q-22 12 -13 19" fill="none" stroke="${b}" stroke-width="2"/>`
          : variant === 5
            ? `<path d="M-12 -15l5 4 7 -6 7 6 5 -4 -2 9h-20z" fill="${b}" stroke="${a}" stroke-width="1"/>`
            : '';
  const halo = rarity[variant] === 'UR'
    ? '<g class="prism-orbit"><circle r="18" fill="none" stroke="#93ffff" stroke-width="2" stroke-dasharray="19 9.27"/><path fill="#ff90dd" d="M-19 -5L-15 0L-19 5L-23 0ZM19 -5L23 0L19 5L15 0Z"/></g>'
    : rarity[variant] === 'SSR'
      ? '<path fill="#ffdb69" stroke="#fff6ce" d="M-18 -5L-16 -2L-12 0L-16 2L-18 6L-20 2L-23 0L-20 -2ZM12 -16L14 -12L18 -10L14 -8L12 -4L10 -8L6 -10L10 -12Z"/>'
      : '';
  return `<g class="board-actor" transform="translate(${x} ${y}) rotate(${angle})">${shapes[t.kind]}${accessory}${halo}<path d="M-3 -5L0 -9L3 -5L0 -1Z" fill="${b}"/><circle cx="6" cy="-3" r="1.9" fill="${t.background}"/><circle cx="6" cy="3" r="1.9" fill="${t.background}"/></g>`;
}

export function actorBadge(t: Theme, variant = 0) {
  return `<svg viewBox="-23 -22 46 44" aria-hidden="true">${actor(t, 0, 0, variant)}</svg>`;
}

function marker(t: Theme, e: Edge, auto: boolean, variant: number) {
  const { x, y } = xy(e);
  const { primary: color, secondary: sub } = colors(t, variant);
  let art = '';
  switch (t.kind) {
    case 'lcd':
      art = `<path d="M-8 -8h3v3h3v3h4v4h3v3h3v3M8 -8H5v3H2v3h-4v4h-3v3h-3v3" stroke="${color}" stroke-width="2" fill="none"/>`;
      break;
    case 'ship':
      art = `<circle r="10" stroke="${sub}" stroke-width="1" fill="none"/><path d="M-6 -6L6 6M6 -6L-6 6" stroke="${color}" stroke-width="2.5"/>`;
      break;
    case 'climber':
      art = `<path d="M-7 -8L7 8M7 -8L-7 8" stroke="${color}" stroke-width="3"/><circle r="2" fill="${sub}"/>`;
      break;
    case 'relic':
      art = `<path d="M0 -10L10 0L0 10L-10 0Z" fill="none" stroke="${sub}"/><path d="M-5 -5L5 5M5 -5L-5 5" stroke="${color}" stroke-width="2.5"/>`;
      break;
    case 'vector':
      art = `<path d="M-9 -9L9 9M9 -9L-9 9" stroke="${color}" stroke-width="1.2"/><circle cx="-9" cy="-9" r="1" fill="${sub}"/><circle cx="9" cy="9" r="1" fill="${sub}"/>`;
      break;
    case 'fighter':
      art = `<path d="M-8 -8L8 8" stroke="${color}" stroke-width="3"/><path d="M8 -8L-8 8" stroke="${sub}" stroke-width="3"/>`;
      break;
    case 'leaf':
      art = `<path d="M-8 -8Q-2 -9 0 0Q-7 -1 -8 -8ZM8 -8Q2 -9 0 0Q7 -1 8 -8ZM-8 8Q-2 9 0 0Q-7 1 -8 8ZM8 8Q2 9 0 0Q7 1 8 8Z" fill="${color}"/>`;
      break;
    case 'beat':
      art = `<path d="M-7 -7L7 7M7 -7L-7 7" stroke="${color}" stroke-width="2.7"/><circle r="2" fill="${sub}"/>`;
      break;
    default:
      art = `<path d="M-7 -7L7 7M7 -7L-7 7" stroke="${color}" stroke-width="2.6" stroke-linecap="round"/><circle cx="-9" cy="-9" r="1.5" fill="${sub}"/><circle cx="9" cy="-9" r="1.5" fill="${sub}"/>`;
  }
  return `<g class="mark ${auto ? 'auto' : 'manual'}" transform="translate(${x} ${y})">${art}</g>`;
}

function traceMotif(t: Theme, e: Edge, variant: number) {
  const { x, y } = xy(e);
  const accent = variant === 5 ? '#884900' : colors(t, variant).secondary;
  if (variant === 3) {
    return `<g transform="translate(${x} ${y})"><circle r="6" stroke="${accent}" stroke-width="1.5" fill="none"/><circle cx="5" cy="-4" r="2" fill="${accent}"/></g>`;
  }
  if (variant === 4) {
    return `<g transform="translate(${x} ${y})"><path d="M-7 2Q-3 -5 0 2T7 2" stroke="${accent}" stroke-width="1.7" fill="none"/><circle r="1.4" fill="#fff"/></g>`;
  }
  if (variant === 5) {
    return `<g transform="translate(${x} ${y})"><path d="M0 -7L2 -2L7 0L2 2L0 7L-2 2L-7 0L-2 -2Z" fill="${accent}"/></g>`;
  }
  if (variant >= 6) {
    const glyph = [
      'M1 -7L-5 1H-1L-2 7L5 -1H1Z',
      'M3 -6A7 7 0 1 0 3 6Q-5 0 3 -6Z',
      'M-7 0L-3 -4L1 0L-3 4ZM1 0L4 -3L7 0L4 3Z',
      'M0 -7L6 0L0 7L-6 0ZM0 -3L-2 0L0 3L2 0Z'
    ][variant - 6];
    return `<path transform="translate(${x} ${y})" d="${glyph}" fill-rule="evenodd" fill="${accent}" stroke="#fff" stroke-width=".6"/>`;
  }
  let motif = '';
  switch (t.kind) {
    case 'lcd':
      motif = `<rect x="-2" y="-2" width="4" height="4" fill="${accent}"/>`;
      break;
    case 'climber':
      motif = `<circle r="2.5" fill="${accent}"/>`;
      break;
    case 'relic':
      motif = `<path d="M0 -4L3 0L0 4L-3 0Z" fill="${accent}"/>`;
      break;
    case 'leaf':
      motif = `<path d="M0 0Q1 -6 6 -5Q5 1 0 0Z" fill="${accent}"/>`;
      break;
    case 'racer':
      motif = `<path d="M-3 -3L2 0L-3 3" stroke="${accent}" fill="none" stroke-width="1.5"/>`;
      break;
    case 'beat':
      motif = `<path d="M-3 -3V3M0 -5V5M3 -3V3" stroke="${accent}" stroke-width="1"/>`;
      break;
    default:
      motif = `<circle r="2" fill="${accent}"/>`;
  }
  return `<g transform="translate(${x} ${y})">${motif}</g>`;
}

export function boardMarkup(
  g: Game,
  t: Theme,
  variant = 0,
  hint?: Edge | null,
  head?: Vertex | null,
  wrong?: Edge | null
) {
  const size = boardSize(g);
  const n = g.puzzle.size;
  const color = colors(t, variant).primary;
  let html = `<rect x="0" y="0" width="${size}" height="${size}" fill="${t.board}"/>`;
  for (let i = 0; i <= n; i++) {
    html += `<path d="M${vertexCoord(i)} ${vertexCoord(0)}V${vertexCoord(n)}M${vertexCoord(0)} ${vertexCoord(i)}H${vertexCoord(n)}" stroke="${t.grid}" stroke-width="1" opacity=".75"/>`;
  }
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const clue = g.puzzle.clues[r][c];
      if (clue < 0) continue;
      const done =
        [
          { axis: 'h', r, c },
          { axis: 'h', r: r + 1, c },
          { axis: 'v', r, c },
          { axis: 'v', r, c: c + 1 }
        ].filter(e => hasLine(g, e as Edge)).length === clue;
      html += `<text x="${vertexCoord(c) + CELL / 2}" y="${vertexCoord(r) + CELL / 2 + 7}" text-anchor="middle" class="clue ${done ? 'done' : ''}" font-size="${n >= 9 ? 20 : 22}">${clue}</text>`;
    }
  }
  for (const e of allEdges(g.puzzle)) {
    if (g.auto.has(edgeKey(e))) html += marker(t, e, true, variant);
    if (g.manual.has(edgeKey(e))) html += marker(t, e, false, variant);
  }
  const rank = rarity[variant];
  const premium = rank === 'UR' || rank === 'SSR';
  const trail = rank === 'UR' ? 'url(#prism-trail)' : rank === 'SSR' ? '#ffcd56' : color;
  if (rank === 'UR') {
    html += `<defs><linearGradient id="prism-trail" gradientUnits="userSpaceOnUse" x2="72" y2="72" spreadMethod="reflect"><stop stop-color="#ff86ce"/><stop offset=".36" stop-color="#ffe98f"/><stop offset=".7" stop-color="#77fff6"/><stop offset="1" stop-color="#b99aff"/></linearGradient></defs>`;
  }
  for (const e of allEdges(g.puzzle)) {
    if (hasLine(g, e)) {
      html += `<path d="${segment(e)}" stroke="${color}" stroke-width="17" opacity=".16" stroke-linecap="round"/><path d="${segment(e)}" stroke="${t.background}" stroke-width="11" stroke-linecap="round"/><path d="${segment(e)}" stroke="${trail}" stroke-width="8" stroke-linecap="round"/>`;
      if (premium) html += `<path class="trail-light" d="${segment(e)}" stroke="#fff" stroke-width="2" stroke-dasharray="${rank === 'UR' ? '7 15' : '2 20'}" stroke-linecap="round"/>`;
      html += `${traceMotif(t, e, variant)}`;
    }
  }
  if (wrong) {
    html += `<path d="${segment(wrong)}" stroke="#ff445c" stroke-width="15" stroke-linecap="round" class="wrong-edge-glow"/><path d="${segment(wrong)}" stroke="#fff" stroke-width="5" stroke-linecap="round" class="wrong-edge-core"/>`;
  }
  if (hint) {
    html += `<path d="${segment(hint)}" stroke="#fff2a4" stroke-width="11" stroke-linecap="round" opacity=".8" class="hint-glow"/>`;
  }
  for (let r = 0; r <= n; r++) {
    for (let c = 0; c <= n; c++) {
      html += `<circle cx="${vertexCoord(c)}" cy="${vertexCoord(r)}" r="2.3" fill="${t.secondary}"/>`;
    }
  }
  const endpoint = (v: Vertex) => {
    const neighbors: Vertex[] = [
      { r: v.r, c: v.c - 1 },
      { r: v.r, c: v.c + 1 },
      { r: v.r - 1, c: v.c },
      { r: v.r + 1, c: v.c }
    ].filter(u => u.r >= 0 && u.c >= 0 && u.r <= n && u.c <= n && hasLine(g, edgeBetween(v, u)));
    if (neighbors.length !== 1) return null;
    const u = neighbors[0];
    return { v, angle: (Math.atan2(v.r - u.r, v.c - u.c) * 180) / Math.PI };
  };
  const e = g.lastEdge;
  const candidates: Vertex[] = head ? [head] : [];
  if (e) candidates.push({ r: e.r + (e.axis === 'v' ? 1 : 0), c: e.c + (e.axis === 'h' ? 1 : 0) }, { r: e.r, c: e.c });
  const tip = candidates.map(endpoint).find(Boolean);
  if (tip) html += actor(t, vertexCoord(tip.v.c), vertexCoord(tip.v.r), variant, tip.angle);
  return html;
}
