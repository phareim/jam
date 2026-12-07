/**
 * Beat machine engine (pure): curated genre grooves, live step-sequencer edits,
 * Euclidean rhythms, musically aware beat mutation ("SPICE"), automatic bar-4
 * turnarounds and bar-8 drum fills.
 *
 * Every output is standard drum bar notation (<hit>:<16 chars>), validated by
 * radio/engine/piece/notation.ts. Relative `.ts` imports so Node runs this
 * file natively with type stripping.
 */
import type { DrumHit, Groove, KitId } from '../radio/engine/types.ts'
import { formatDrumBar, parseDrumBar } from '../radio/engine/piece/notation.ts'
import { PIECE_PHRASE_BARS } from '../radio/engine/piece/types.ts'

export type StepChar = '.' | 'x' | 'X' | 'g' | '-'

export interface BeatLane {
  hit: DrumHit
  name: string
  short: string
  tone: 'pink' | 'cyan' | 'gold' | 'green' | 'violet'
}

/** The six core beat voices shown by default in the live step sequencer. */
export const CORE_LANES: readonly BeatLane[] = [
  { hit: 'k', name: 'KICK', short: 'KCK', tone: 'pink' },
  { hit: 's', name: 'SNARE', short: 'SNR', tone: 'cyan' },
  { hit: 'c', name: 'CLAP', short: 'CLP', tone: 'gold' },
  { hit: 'h', name: 'HAT', short: 'HAT', tone: 'green' },
  { hit: 'o', name: 'OPEN', short: 'OPN', tone: 'cyan' },
  { hit: 'p', name: 'PERC', short: 'PRC', tone: 'violet' },
]

/** Extra drum voices revealed when MORE lanes is toggled on. */
export const EXTRA_LANES: readonly BeatLane[] = [
  { hit: 'T', name: 'TOM H', short: 'TMH', tone: 'violet' },
  { hit: 'm', name: 'TOM M', short: 'TMM', tone: 'violet' },
  { hit: 't', name: 'TOM L', short: 'TML', tone: 'pink' },
  { hit: 'r', name: 'RIDE', short: 'RID', tone: 'green' },
  { hit: 'x', name: 'CRASH', short: 'CRS', tone: 'gold' },
  { hit: 'z', name: 'RISE', short: 'RIS', tone: 'gold' },
]

export interface BeatRecipe {
  id: string
  name: string
  tag: string
  kit: KitId
  bpm: number
  swing: number
  /** Main 1-bar groove. */
  bar: string
  /** Subtle bar-4 variation. */
  barB: string
  /** Bar-8 phrase turnaround fill. */
  fill: string
}

/** Eight distinct, immediately musical grooves covering synthwave, house, hip-hop, lo-fi, breakbeat, afro, trap and 8-bit. */
export const BEAT_RECIPES: readonly BeatRecipe[] = [
  {
    id: 'synth',
    name: 'SYNTH',
    tag: '80s Drive',
    kit: 'kit.synthwave',
    bpm: 112,
    swing: 0,
    bar: 'k:X.......x....... s:....X.......X... c:....x.......x... h:x.x.x.x.x.x.x.x. o:..............x.',
    barB: 'k:X.......x.x..... s:....X.......X... c:....x.......x... h:x.x.x.x.x.x.x.x. o:..............x. p:......g.......g.',
    fill: 'k:X.......x....... s:....X.....x.x.xx T:........x....... m:..........x..... t:............x...',
  },
  {
    id: 'house',
    name: 'HOUSE',
    tag: '4-On-Floor',
    kit: 'kit.synthwave',
    bpm: 122,
    swing: 0.1,
    bar: 'k:X...x...X...x... c:....X.......X... h:x.g.x.g.x.g.x.g. o:..x...x...x...x.',
    barB: 'k:X...x...X...x... c:....X.......X... h:x.g.x.g.x.g.x.g. o:..x...x...x...x. p:......x...g...x.',
    fill: 'k:X...x...X....... c:....X.......X... s:..........x.x.xx o:..x...x.........',
  },
  {
    id: 'hiphop',
    name: 'BOOM BAP',
    tag: 'Head-Nod',
    kit: 'kit.soft',
    bpm: 92,
    swing: 0.28,
    bar: 'k:X......x..x..... s:....X..g....X.g. h:x.x.x.x.x.x.x.x. o:..............x.',
    barB: 'k:X.....x...x..g.. s:....X..g.g..X... h:x.x.x.x.x.x.x.x. o:..............x.',
    fill: 'k:X......x........ s:....X....gx.x.X. h:x.x.x.x.x.......',
  },
  {
    id: 'lofi',
    name: 'LO-FI',
    tag: 'Dusty Chill',
    kit: 'kit.brush',
    bpm: 82,
    swing: 0.32,
    bar: 'k:X.........x..... s:....x.......x..g h:x.g.x.g.x.g.x.g. r:x...x...x...x... p:......g.......g.',
    barB: 'k:X......g..x..... s:....x.......x..g h:x.g.x.g.x.g.x.g. r:x...x...x...x... p:......g...g...g.',
    fill: 'k:X.........x..... s:....x.....g.x.g. p:......x...x...x.',
  },
  {
    id: 'break',
    name: 'BREAK',
    tag: 'Funk Break',
    kit: 'kit.acoustic',
    bpm: 124,
    swing: 0.12,
    bar: 'k:X.........x..... s:....X..g.g..X..g h:x.x.x.x.x.x.x.x. o:..x.......x.....',
    barB: 'k:X...g.....x..x.. s:....X..g.g..X... h:x.x.x.x.x.x.x.x. o:..x.......x.....',
    fill: 'k:X.........x..... s:....X..gx.xxx.X. T:............x... m:.............x..',
  },
  {
    id: 'afro',
    name: 'AFRO',
    tag: 'Tresillo',
    kit: 'kit.tribal',
    bpm: 108,
    swing: 0.15,
    bar: 'k:X..x..x...x..... s:....x.......x... c:......x.......x. p:x.g.x.x.g.x.x.g. t:..........x..x..',
    barB: 'k:X..x..x...x..x.. s:....x.......x... c:......x.......x. p:x.g.x.x.g.x.x.g. m:......x.......x.',
    fill: 'k:X..x..x......... T:........x.x..... m:..........x.x... t:............x.xx',
  },
  {
    id: 'trap',
    name: 'TRAP',
    tag: 'Half-Time',
    kit: 'kit.heartbeat',
    bpm: 136,
    swing: 0,
    bar: 'k:X.....x...x..... s:........X....... c:........x....... h:x.x.x.xxx.x.xxxx o:......x.........',
    barB: 'k:X.....x...x...x. s:........X....... c:........x....... h:x.x.xxx.x.x.xxxx o:......x.........',
    fill: 'k:X.....x......... s:........X..x.xxx h:x.x.x.xx........',
  },
  {
    id: 'arcade',
    name: '8-BIT',
    tag: 'Chiptune',
    kit: 'kit.chip',
    bpm: 128,
    swing: 0,
    bar: 'k:X.....x.x....... s:....X.......X... h:x.x.x.x.x.x.x.x. p:..g...g...g...g.',
    barB: 'k:X.....x.x..x.... s:....X.......X... h:x.x.x.x.x.x.x.x. p:..g...g...g.x.g.',
    fill: 'k:X.....x......... s:....X...x.x.xxxx T:........x.x.....',
  },
]

export function findRecipe(id: string): BeatRecipe {
  return BEAT_RECIPES.find(r => r.id === id) ?? BEAT_RECIPES[0]!
}

// ---- deterministic tiny PRNG -------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(rng: () => number, xs: readonly T[]): T {
  return xs[Math.floor(rng() * xs.length)]!
}

// ---- step editing ------------------------------------------------------------------------

export function parseGrooveSafe(bar: string): Groove {
  if (!bar.trim()) return {}
  const r = parseDrumBar(bar)
  return 'error' in r ? {} : { ...r.groove }
}

const EMPTY_ROW = '.'.repeat(16)

export function getDrumStep(bar: string, hit: DrumHit, step: number): StepChar {
  if (step < 0 || step >= 16) return '.'
  const g = parseGrooveSafe(bar)
  return (g[hit]?.[step] as StepChar | undefined) ?? '.'
}

export function setDrumStep(bar: string, hit: DrumHit, step: number, ch: StepChar): string {
  if (step < 0 || step >= 16) return bar
  const g = parseGrooveSafe(bar)
  const row = (g[hit] ?? EMPTY_ROW).split('')
  row[step] = ch
  if (hit === 'z') {
    for (let s = 0; s < 16; s++) if (row[s] === '-' && (s === 0 || row[s - 1] === '.')) row[s] = '.'
  } else {
    for (let s = 0; s < 16; s++) if (row[s] === '-') row[s] = '.'
  }
  const str = row.join('')
  if (/[xXg]/.test(str)) g[hit] = str
  else delete g[hit]
  return formatDrumBar(g)
}

/** Toggle a step with a brush ('x' | 'X' | 'g'): off → brush, same → off, other → brush. */
export function toggleDrumStep(bar: string, hit: DrumHit, step: number, brush: 'x' | 'X' | 'g' = 'x'): string {
  const cur = getDrumStep(bar, hit, step)
  const next: StepChar = cur === '.' ? brush : cur === brush ? '.' : brush
  return setDrumStep(bar, hit, step, next)
}

const CYCLE_NEXT: Record<string, StepChar> = { '.': 'x', '-': 'x', x: 'X', X: 'g', g: '.' }
export function cycleDrumStep(bar: string, hit: DrumHit, step: number): string {
  const cur = getDrumStep(bar, hit, step)
  return setDrumStep(bar, hit, step, CYCLE_NEXT[cur] ?? 'x')
}

// ---- Euclidean rhythm generator (Bjorklund) ----------------------------------------------

/**
 * Distribute `pulses` hits as evenly as possible over `steps` steps (16 by default),
 * rotated right by `rotation`. E(3, 8) -> tresillo, E(5, 16) -> bossa/afro feel.
 */
export function euclideanRow(steps: number, pulses: number, rotation = 0, ch: 'x' | 'X' | 'g' = 'x', accentFirst = true): string {
  const n = Math.max(1, Math.min(16, Math.round(steps)))
  const k = Math.max(0, Math.min(n, Math.round(pulses)))
  if (k === 0) return '.'.repeat(n)
  if (k === n) return (accentFirst ? 'X' : ch) + ch.repeat(n - 1)
  // Bresenham / Bjorklund distribution: hit whenever floor((i * k) / n) increases.
  const bits: boolean[] = []
  let prev = -1
  for (let i = 0; i < n; i++) {
    const cur = Math.floor((i * k) / n)
    bits.push(cur !== prev)
    prev = cur
  }
  const rot = ((Math.round(rotation) % n) + n) % n
  const out: string[] = []
  for (let i = 0; i < n; i++) {
    const on = bits[(i - rot + n) % n]!
    out.push(on ? (i === 0 && accentFirst ? 'X' : ch) : '.')
  }
  return out.join('')
}

// ---- musical beat mutation ("SPICE") & automatic phrase fills ----------------------------

const HAT_GROOVES = [
  'x.x.x.x.x.x.x.x.',
  'x.g.x.g.x.g.x.g.',
  'X.g.x.g.X.g.x.g.',
  '..x...x...x...x.',
  'x.x.x.xxx.x.x.x.',
  'xgxgxgxgxgxgxgxg',
  'x.x.x.g.x.x.x.xx',
  'x..gx.x.x..gx.x.',
]

const SYNC_KICKS = [2, 3, 6, 7, 8, 10, 11, 14]
const GHOST_SNARES = [7, 9, 15, 1]
const OPEN_HAT_SPOTS = [2, 6, 10, 14]

/**
 * Create a cool, pocket-preserving variation of a drum bar. If the bar is empty,
 * seeds a punchy groove first so SPICE always delivers a head-nodding beat.
 */
export function mutateBeat(bar: string, seed = 1): string {
  const rng = mulberry32(seed)
  const g = parseGrooveSafe(bar)

  const hasKick = !!g.k && /[xXg]/.test(g.k)
  const hasSnare = (!!g.s && /[xXg]/.test(g.s)) || (!!g.c && /[xXg]/.test(g.c))

  if (!hasKick && !hasSnare) {
    // Empty bar -> start from a solid recipe and spice it once.
    const recipe = pick(rng, BEAT_RECIPES)
    return mutateBeat(recipe.bar, seed + 7919)
  }

  // 1. Kick pocket: keep beat 1 if present (or anchor on 0), tastefully shift syncopated kicks.
  const kRow = (g.k ?? EMPTY_ROW).split('')
  if (kRow[0] === '.') kRow[0] = 'X'
  // Keep 2..4 total kicks for groove clarity.
  const isFourOnFloor = kRow[0] !== '.' && kRow[4] !== '.' && kRow[8] !== '.' && kRow[12] !== '.'
  if (!isFourOnFloor) {
    // Clear existing non-anchor kicks gently and lay 1..3 groovy syncopated kicks.
    for (let s = 1; s < 16; s++) {
      if (s === 4 || s === 12) continue
      if (kRow[s] !== '.' && rng() < 0.55) kRow[s] = '.'
    }
    const want = 1 + Math.floor(rng() * 3)
    for (let i = 0; i < want; i++) {
      const spot = pick(rng, SYNC_KICKS)
      // Don't step directly onto a loud snare on 4 or 12.
      if ((g.s?.[spot] === 'X' || g.s?.[spot] === 'x') && (spot === 4 || spot === 12)) continue
      kRow[spot] = rng() < 0.25 ? 'g' : 'x'
    }
  } else if (rng() < 0.4) {
    // Four-on-floor: add a subtle ghost push at 14 or 15.
    kRow[pick(rng, [14, 15])] = 'g'
  }
  g.k = kRow.join('')

  // 2. Snare / Clap: preserve backbeat, add tasteful ghost snare or clap layer.
  if (g.s) {
    const sRow = g.s.split('')
    // Refresh ghost notes without touching strong backbeat hits (4, 8, 12).
    for (const pos of GHOST_SNARES) {
      if (sRow[pos] === 'g') sRow[pos] = '.'
    }
    if (rng() < 0.72) {
      const ghostCount = rng() < 0.45 ? 2 : 1
      for (let i = 0; i < ghostCount; i++) {
        const pos = pick(rng, GHOST_SNARES)
        if (sRow[pos] === '.') sRow[pos] = 'g'
      }
    }
    g.s = sRow.join('')
  }
  if (rng() < 0.45) {
    // Toggle/layer crisp clap on backbeat or offbeat.
    const cRow = (g.c ?? EMPTY_ROW).split('')
    if (g.s && (g.s[4] !== '.' || g.s[12] !== '.')) {
      cRow[4] = rng() < 0.65 ? 'x' : '.'
      cRow[12] = rng() < 0.8 ? 'x' : '.'
    } else if (g.s && g.s[8] !== '.') {
      cRow[8] = 'x'
    } else {
      cRow[4] = 'x'
      cRow[12] = 'x'
    }
    const cStr = cRow.join('')
    if (/[xXg]/.test(cStr)) g.c = cStr
    else delete g.c
  }

  // 3. Hi-hat groove & open hat lift.
  if (rng() < 0.65 || !g.h) {
    g.h = pick(rng, HAT_GROOVES)
  }
  if (rng() < 0.6) {
    const oRow = EMPTY_ROW.split('')
    const openCount = rng() < 0.4 ? 2 : 1
    for (let i = 0; i < openCount; i++) oRow[pick(rng, OPEN_HAT_SPOTS)] = 'x'
    g.o = oRow.join('')
  } else {
    delete g.o
  }

  // 4. Percussion sparkle via Euclidean rhythm.
  if (rng() < 0.55) {
    const pulses = pick(rng, [3, 4, 5])
    const rot = pick(rng, [1, 2, 3, 5])
    g.p = euclideanRow(16, pulses, rot, 'g', false)
    // Lift one perc hit to 'x' for groove contour.
    const pRow = g.p.split('')
    const hits = pRow.map((c, i) => (c !== '.' ? i : -1)).filter(i => i >= 0)
    if (hits.length) pRow[pick(rng, hits)] = 'x'
    g.p = pRow.join('')
  } else {
    delete g.p
  }

  return formatDrumBar(g)
}

/** Subtle bar-4 turnaround variation (keeps 90% of the groove, adds a little ear candy at the bar end). */
export function generateVariationBar(baseBar: string, seed = 1): string {
  if (!baseBar.trim()) return ''
  const rng = mulberry32(seed + 101)
  const g = parseGrooveSafe(baseBar)
  const kRow = (g.k ?? EMPTY_ROW).split('')
  const oRow = (g.o ?? EMPTY_ROW).split('')
  // Add a push kick at 10 or 14, or open hat lift at 14.
  const push = rng() < 0.5 ? 10 : 14
  if (kRow[push] === '.') kRow[push] = 'x'
  if (oRow[14] === '.') oRow[14] = 'x'
  g.k = kRow.join('')
  g.o = oRow.join('')
  if (g.s) {
    const sRow = g.s.split('')
    if (sRow[15] === '.') sRow[15] = 'g'
    g.s = sRow.join('')
  }
  return formatDrumBar(g)
}

/** Musical bar-8 fill matching the base groove: pocket in the first half, turnaround roll in the second. */
export function generateFillBar(baseBar: string, seed = 1): string {
  if (!baseBar.trim()) return ''
  const rng = mulberry32(seed + 307)
  const g = parseGrooveSafe(baseBar)
  const keepHalf = (row: string | undefined) => (row ? row.slice(0, 8) + '........' : undefined)

  const out: Groove = {}
  if (g.k) out.k = keepHalf(g.k)
  if (g.h) out.h = keepHalf(g.h)
  if (g.r) out.r = keepHalf(g.r)

  const style = Math.floor(rng() * 3)
  const sHead = (g.s ?? EMPTY_ROW).slice(0, 8)
  if (style === 0) {
    // Classic snare + tom descend.
    out.s = sHead + '..x...xx'
    out.T = '........x.......'
    out.m = '..........x.....'
    out.t = '............x...'
  } else if (style === 1) {
    // Crisp syncopated snare roll build.
    out.s = sHead + '.gx.xxX.'
    out.c = '............x.X.'
  } else {
    // Punchy tom-tom cascade with kick pickup.
    out.s = sHead + '....x...'
    out.T = '........x.x.....'
    out.m = '..........x.x...'
    out.t = '............x.xx'
  }
  return formatDrumBar(out)
}

/**
 * Expand a 1-bar groove across `phrases` eight-bar phrases, with optional subtle bar-4
 * turnaround (`vary`) and bar-8 drum fill (`fill`).
 */
export function buildBeatPhrase(
  baseBar: string,
  phrases: number,
  opts: { fill?: boolean; vary?: boolean; fillBar?: string; varyBar?: string; seed?: number } = {},
): string[] {
  const total = Math.max(1, Math.min(4, Math.round(phrases))) * PIECE_PHRASE_BARS
  if (!baseBar.trim()) return Array.from({ length: total }, () => '')
  const seed = opts.seed ?? 1
  const varyBar = opts.vary !== false ? (opts.varyBar ?? generateVariationBar(baseBar, seed)) : baseBar
  const fillBar = opts.fill !== false ? (opts.fillBar ?? generateFillBar(baseBar, seed)) : baseBar
  const out: string[] = []
  for (let b = 0; b < total; b++) {
    const pb = b % PIECE_PHRASE_BARS
    if (pb === 7 && opts.fill !== false) out.push(fillBar)
    else if (pb === 3 && opts.vary !== false) out.push(varyBar)
    else if (b > 0 && pb === 0 && opts.fill !== false) {
      // Gentle crash on phrase 2+ downbeat.
      const g = parseGrooveSafe(baseBar)
      const xRow = (g.x ?? EMPTY_ROW).split('')
      xRow[0] = 'x'
      g.x = xRow.join('')
      out.push(formatDrumBar(g))
    } else {
      out.push(baseBar)
    }
  }
  return out
}
