/**
 * Melody & live-groove engine (pure):
 *   1. Playable scale/pentatonic/chord columns for Touch (MELODY) and Smart Piano
 *      so hitting a sour note is virtually impossible.
 *   2. Real-time rhythmic melody steering (`grooveStepNote` for PULSE, ARP, RIFF)
 *      turning a single held/sliding finger into a tight, syncopated melody line.
 *   3. Instant catchy melody-track generator (`generateMelodyTrack`) and sculpter
 *      (`varyMelodyTrack`) using call-and-response phrasing, chord-tone gravity,
 *      breathing rests, and avoid-note filtering.
 *
 * Relative `.ts` imports so Node runs this file natively with type stripping.
 */
import type { Chord, Key, VoiceId } from '../radio/engine/types.ts'
import type { Piece, PieceNote, Track } from '../radio/engine/piece/types.ts'
import { PIECE_PHRASE_BARS } from '../radio/engine/piece/types.ts'
import { chordPcs, chordTonesIn, isAvoid, nearest, pcName, pentatonicPcs, scalePcs, scaleTonesIn } from '../radio/engine/theory.ts'
import { phraseSpans } from '../radio/engine/piece/chords.ts'
import { formatNoteBar, parseNoteBar } from '../radio/engine/piece/notation.ts'
import { uniqueTrackId } from './edits.ts'

export type ScaleLock = 'penta' | 'scale' | 'chord'
export type MelodyGroove = 'free' | 'pulse' | 'arp' | 'riff'
export type MelodyStyle = 'hook' | 'dream' | 'bounce' | 'arp' | 'solo'
export type MelodySculpt = 'vary' | 'simplify' | 'spice' | 'up' | 'down'

export interface MelodyStyleInfo {
  id: MelodyStyle
  name: string
  voice: VoiceId
  hint: string
}

export const MELODY_STYLES: readonly MelodyStyleInfo[] = [
  { id: 'hook', name: 'HOOK', voice: 'lead.glide', hint: 'Catchy syncopated synth hook' },
  { id: 'dream', name: 'DREAM', voice: 'lead.hollow', hint: 'Floating lyrical melody' },
  { id: 'bounce', name: 'BOUNCE', voice: 'lead.square', hint: 'Playful pentatonic riff' },
  { id: 'arp', name: 'ARP', voice: 'arp.pluck', hint: 'Hypnotic chord arpeggio' },
  { id: 'solo', name: 'SOLO', voice: 'lead.saw', hint: 'Expressive call & response' },
]

export interface PlayColumn {
  midi: number
  name: string
  isTonic: boolean
  isChord: boolean
  /** Scale degree label (1..7) or chord degree for quick orientation. */
  degree: string
}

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

/**
 * Playable pitch columns for the Melody surface and Smart Piano:
 *   - 'penta': 11 wide sweet-spot columns (~2 octaves of the mode's pentatonic)
 *   - 'scale': 15 columns (2 octaves + top tonic of the full scale)
 *   - 'chord': 10 columns of the currently sounding chord across ~2.5 octaves
 */
export function melodyColumns(key: Key, chord: Chord, lock: ScaleLock, octave: number): PlayColumn[] {
  const full = scalePcs(key)
  const chordSet = new Set(chordPcs(chord))
  const degreeOf = (pc: number) => {
    const idx = full.indexOf(pc)
    return idx >= 0 ? String(idx + 1) : ''
  }

  let pcs: number[]
  let count: number
  let anchorPc = key.tonic
  if (lock === 'penta') {
    pcs = pentatonicPcs(key)
    count = 11
  } else if (lock === 'chord') {
    pcs = [...new Set(chordPcs(chord))]
    // Order upward from the chord's root.
    const root = chord.root
    pcs.sort((a, b) => ((a - root + 12) % 12) - ((b - root + 12) % 12))
    anchorPc = root
    count = 10
  } else {
    pcs = full
    count = 15
  }

  const start = Math.max(24, Math.min(84, (octave + 1) * 12 + anchorPc))
  const steps = pcs.map(pc => (pc - anchorPc + 12) % 12).sort((a, b) => a - b)
  const out: PlayColumn[] = []
  for (let i = 0; i < count; i++) {
    const midi = start + Math.floor(i / steps.length) * 12 + steps[i % steps.length]!
    const pc = ((midi % 12) + 12) % 12
    out.push({
      midi,
      name: pcName(pc, key),
      isTonic: pc === key.tonic,
      isChord: chordSet.has(pc),
      degree: degreeOf(pc),
    })
  }
  return out
}

// ---- live groove-gate / arpeggiator / riff steering --------------------------------------

export interface GrooveStepInput {
  mode: Exclude<MelodyGroove, 'free'>
  /** Musical 16th step within the bar (0..15). */
  step: number
  /** Current note under the player's finger. */
  baseMidi: number
  /** Finger's vertical velocity (0.25..1). */
  baseVel: number
  /** Allowed scale/pentatonic MIDI notes in a wide range (sorted ascending). */
  pool: number[]
  /** Pitch classes of the currently sounding chord. */
  chordSet: Set<number>
  /** Optional extra held MIDI notes (multi-finger arp!). */
  heldMidis?: number[]
}

export interface GrooveStepHit {
  midi: number
  vel: number
  /** Gate length in sixteenths (e.g. 0.85 for crisp pluck, 1.8 for dotted pulse). */
  gateSteps: number
}

// Syncopated melodic riff template: step -> [pool index offset, vel multiplier, gateSteps]
const RIFF_PATTERN: Record<number, [number, number, number]> = {
  0: [0, 1.0, 2.4],
  3: [1, 0.86, 2.2],
  6: [2, 0.92, 1.6],
  8: [0, 0.94, 2.4],
  11: [3, 0.88, 1.8],
  14: [1, 0.8, 1.6],
}

// Pulse template: groovy 8th/16th rhythm gate with human accents.
const PULSE_PATTERN: Record<number, [number, number]> = {
  0: [1.0, 1.6],
  2: [0.76, 1.4],
  4: [0.92, 1.6],
  6: [0.74, 1.1],
  7: [0.68, 0.9],
  8: [0.98, 1.6],
  10: [0.78, 1.4],
  12: [0.9, 1.6],
  14: [0.82, 1.5],
}

const ARP_OFFSETS = [0, 1, 2, 3, 2, 1, 4, 2]

/**
 * Decide what note (if any) fires on a given 16th-note step when a player holds
 * a finger on the Melody pad in PULSE, ARP, or RIFF mode.
 * Always stays strictly inside `pool` (or `heldMidis` when multi-finger arping).
 */
export function grooveStepNote(input: GrooveStepInput): GrooveStepHit | null {
  const s = ((Math.floor(input.step) % 16) + 16) % 16
  const vel = Math.max(0.25, Math.min(1, input.baseVel))
  const pool = input.pool.length ? input.pool : [input.baseMidi]

  if (input.mode === 'pulse') {
    const p = PULSE_PATTERN[s]
    if (!p) return null
    return { midi: input.baseMidi, vel: Math.min(1, vel * p[0]), gateSteps: p[1] }
  }

  if (input.mode === 'arp') {
    // 16th-note arp with musical rests on step 15 for phrasing breath.
    if (s === 15) return null
    const extra = input.heldMidis && input.heldMidis.length > 1
      ? [...new Set(input.heldMidis)].sort((a, b) => a - b)
      : null
    let midi: number
    if (extra) {
      // Bounce through the player's own held chord/notes!
      const seq = extra.length >= 3 ? [...extra, ...extra.slice(1, -1).reverse()] : extra
      midi = seq[s % seq.length]!
    } else {
      const idx = Math.max(0, pool.findIndex(m => m >= input.baseMidi))
      const off = ARP_OFFSETS[s % ARP_OFFSETS.length]!
      midi = pool[Math.min(pool.length - 1, idx + off)] ?? input.baseMidi
    }
    const accent = s % 4 === 0 ? 1.0 : s % 2 === 0 ? 0.84 : 0.72
    return { midi, vel: Math.min(1, vel * accent), gateSteps: 0.88 }
  }

  // RIFF mode: syncopated melodic phrase anchored on the player's finger.
  const cell = RIFF_PATTERN[s]
  if (!cell) return null
  const [rawOff, vMul, gate] = cell
  const idx = Math.max(0, pool.findIndex(m => m >= input.baseMidi))
  let targetIdx = Math.min(pool.length - 1, Math.max(0, idx + rawOff))
  let midi = pool[targetIdx] ?? input.baseMidi
  // On strong beats (0, 8), gently pull toward the nearest chord tone inside the pool if within 1 step.
  if ((s === 0 || s === 8) && !input.chordSet.has(midi % 12)) {
    const neighbors = [pool[targetIdx - 1], pool[targetIdx + 1]].filter((m): m is number => m !== undefined && input.chordSet.has(m % 12))
    if (neighbors.length) midi = nearest(neighbors, midi)
  }
  return { midi, vel: Math.min(1, vel * vMul), gateSteps: gate }
}

// ---- catchy melody generator (call-and-response over the piece's chords) -----------------

type Cell = Array<[number, number]>

const STYLE_CELLS: Record<Exclude<MelodyStyle, 'arp'>, { a: Cell[]; b: Cell[]; cadence: Cell[] }> = {
  hook: {
    a: [
      [[0, 3], [3, 3], [6, 2], [8, 4]],
      [[0, 2], [2, 2], [4, 4], [10, 2], [12, 4]],
      [[2, 2], [4, 3], [7, 3], [10, 4]],
      [[0, 4], [6, 2], [8, 3], [11, 3]],
    ],
    b: [
      [[0, 3], [3, 3], [6, 6]],
      [[2, 2], [4, 2], [6, 2], [8, 6]],
      [[0, 4], [4, 2], [6, 6]],
    ],
    cadence: [
      [[0, 3], [3, 3], [6, 8]],
      [[0, 4], [4, 8]],
      [[0, 2], [2, 2], [4, 10]],
    ],
  },
  dream: {
    a: [
      [[0, 6], [6, 4], [10, 6]],
      [[0, 8], [8, 4], [12, 4]],
      [[2, 6], [8, 6]],
      [[0, 10], [10, 2], [12, 4]],
    ],
    b: [
      [[0, 8], [8, 8]],
      [[0, 6], [6, 10]],
      [[4, 4], [8, 8]],
    ],
    cadence: [
      [[0, 12]],
      [[0, 6], [6, 8]],
    ],
  },
  bounce: {
    a: [
      [[0, 2], [3, 1], [4, 2], [6, 2], [10, 2], [12, 2]],
      [[0, 2], [2, 2], [6, 2], [8, 2], [11, 2], [14, 2]],
      [[0, 1.5], [2, 2], [4, 2], [7, 2], [10, 2], [12, 3]],
    ],
    b: [
      [[0, 2], [2, 2], [4, 4], [10, 2], [12, 2]],
      [[2, 2], [4, 2], [6, 4], [12, 4]],
    ],
    cadence: [
      [[0, 2], [3, 2], [6, 2], [8, 6]],
      [[0, 2], [2, 2], [4, 8]],
    ],
  },
  solo: {
    a: [
      [[0, 2], [2, 1], [3, 3], [6, 2], [8, 6]],
      [[2, 2], [4, 2], [6, 1], [7, 3], [10, 4]],
      [[0, 3], [3, 1], [4, 2], [8, 6]],
    ],
    b: [
      [[4, 2], [6, 2], [8, 6]],
      [[0, 2], [4, 4], [8, 6]],
    ],
    cadence: [
      [[0, 2], [2, 2], [4, 2], [6, 8]],
      [[0, 4], [4, 10]],
    ],
  },
}

/** Build a singable arch contour of scale-step offsets with gap-fill after leaps. */
function makeArchContour(n: number, rng: () => number, leapChance: number): number[] {
  const out = [0]
  let dir = rng() < 0.65 ? 1 : -1
  let pos = 0
  for (let i = 1; i < n; i++) {
    const prev = out[i - 1]!
    let move: number
    if (Math.abs(prev) >= 3) {
      // Gap fill: recover smoothly in the opposite direction after a leap.
      move = -Math.sign(prev) * (rng() < 0.75 ? 1 : 2)
    } else if (rng() < leapChance) {
      move = dir * pick(rng, [2, 3])
    } else {
      move = dir * (rng() < 0.78 ? 1 : 0)
    }
    if (i === Math.floor(n * 0.55)) dir = -dir
    if (pos + move > 5) move = -Math.abs(move || 1)
    if (pos + move < -4) move = Math.abs(move || 1)
    pos += move
    out.push(move)
  }
  return out
}

function preferFlatsFor(piece: Piece): boolean {
  return [1, 3, 5, 8, 10].includes(piece.tonic)
    || (['aeolian', 'phrygian', 'dorian'].includes(piece.mode) && [0, 2, 5, 7].includes(piece.tonic))
}

function chordForStep(spans: Array<{ from: number; len: number; chord: Chord }>, step: number): Chord {
  let c = spans[0]!.chord
  for (const s of spans) if (s.from <= step) c = s.chord
  return c
}

/**
 * Generate a complete, musical melody track over `piece`'s chords.
 * Uses 8-bar call-and-response structure (Statement -> Answer -> Lift -> Resolution)
 * with chord-tone landing on strong beats and zero harsh avoid-note clashes.
 */
export function generateMelodyTrack(
  piece: Piece,
  opts: { style?: MelodyStyle; seed?: number; voice?: VoiceId; octave?: number; name?: string } = {},
): Track {
  const style: MelodyStyle = opts.style ?? 'hook'
  const info = MELODY_STYLES.find(s => s.id === style) ?? MELODY_STYLES[0]!
  const seed = opts.seed ?? Math.floor(Math.random() * 1e9)
  const rng = mulberry32(seed)
  const key: Key = { tonic: piece.tonic, mode: piece.mode }
  const spans = phraseSpans(piece)
  const flats = preferFlatsFor(piece)
  const lo = (opts.octave ? (opts.octave + 1) * 12 : 60)
  const hi = Math.min(92, lo + 24)

  // Pentatonic core keeps melodies effortlessly catchy; full scale available for smooth passing steps.
  const penta = scaleTonesIn(pentatonicPcs(key), lo, hi)
  const full = scaleTonesIn(scalePcs(key), lo, hi)
  const pool = style === 'dream' || style === 'solo' ? full : penta

  const bars: string[] = []

  if (style === 'arp') {
    const patternKind = pick(rng, ['up', 'updown', 'sync'] as const)
    for (let b = 0; b < spans.length; b++) {
      const barSpans = spans[b]!
      const notes: PieceNote[] = []
      const pb = b % PIECE_PHRASE_BARS
      const steps = patternKind === 'sync'
        ? [0, 2, 3, 6, 8, 10, 11, 14]
        : [0, 2, 4, 6, 8, 10, 12, 14]
      const stride = patternKind === 'sync' ? 1.5 : 1.7
      for (let i = 0; i < steps.length; i++) {
        const s = steps[i]!
        // Breathe slightly at the end of bar 8.
        if (pb === 7 && s >= 12) continue
        const ch = chordForStep(barSpans, s)
        const ctones = chordTonesIn(ch, lo, Math.min(hi, lo + 19))
        if (!ctones.length) continue
        let idx: number
        if (patternKind === 'updown') {
          const cycle = ctones.length > 2 ? [...ctones, ...ctones.slice(1, -1).reverse()] : ctones
          idx = i % cycle.length
          const midi = cycle[idx]!
          notes.push({ step: s, midi, len: stride, vel: s % 4 === 0 ? 0.82 : 0.65 })
          continue
        }
        idx = (i + (pb >= 4 ? 1 : 0)) % ctones.length
        const midi = ctones[idx]!
        notes.push({ step: s, midi, len: stride, vel: s % 4 === 0 ? 0.84 : 0.66 })
      }
      bars.push(formatNoteBar(notes, flats))
    }
  } else {
    const bank = STYLE_CELLS[style]
    const cellA = pick(rng, bank.a)
    const cellB = pick(rng, bank.b)
    const cellCad = pick(rng, bank.cadence)
    const leapChance = style === 'bounce' ? 0.42 : style === 'dream' ? 0.2 : 0.3
    const contA = makeArchContour(cellA.length, rng, leapChance)
    const contB = makeArchContour(cellB.length, rng, leapChance * 0.8)
    const contCad = makeArchContour(cellCad.length, rng, 0.15)

    // Pick a comfortable starting anchor near the middle of the register on a chord tone.
    const centre = Math.round((lo + hi) / 2)
    let prevMidi = nearest(chordTonesIn(spans[0]![0]!.chord, lo, hi), centre)

    const realizeCell = (
      barSpans: Array<{ from: number; len: number; chord: Chord }>,
      cell: Cell,
      contour: number[],
      liftSteps: number,
      resolveLast: boolean,
    ): PieceNote[] => {
      const notes: PieceNote[] = []
      const firstChord = barSpans[0]!.chord
      const ctones0 = chordTonesIn(firstChord, lo, hi)
      const anchor = nearest(ctones0.length ? ctones0 : pool, prevMidi + liftSteps * 2)
      let poolIdx = Math.max(0, pool.indexOf(nearest(pool, anchor)))

      for (let i = 0; i < cell.length; i++) {
        const [step, len] = cell[i]!
        const ch = chordForStep(barSpans, step)
        const ctones = chordTonesIn(ch, lo, hi)
        if (i > 0) {
          poolIdx = Math.max(0, Math.min(pool.length - 1, poolIdx + (contour[i] ?? 0)))
        }
        let midi = pool[poolIdx] ?? anchor
        const isStrong = step === 0 || step === 8 || (resolveLast && i === cell.length - 1)
        if (isStrong && ctones.length) {
          // Snap strong beats & cadences cleanly onto chord tones.
          midi = nearest(ctones, midi)
          poolIdx = Math.max(0, pool.indexOf(nearest(pool, midi)))
        } else if (isAvoid(midi % 12, ch) && ctones.length) {
          // Never land on a harsh semitone clash against the active chord.
          midi = nearest(ctones, midi)
        }
        const vel = i === 0 ? 0.84 : (resolveLast && i === cell.length - 1 ? 0.78 : (step % 4 === 0 ? 0.8 : 0.68))
        notes.push({ step, midi, len: Math.min(len, 16 - step), vel })
        prevMidi = midi
      }
      return notes
    }

    for (let b = 0; b < spans.length; b++) {
      const pb = b % PIECE_PHRASE_BARS
      const barSpans = spans[b]!
      let notes: PieceNote[]
      if (pb === 0 || pb === 2) {
        // Statement (bar 1) & sequence over new chord (bar 3).
        notes = realizeCell(barSpans, cellA, contA, pb === 2 ? 1 : 0, false)
      } else if (pb === 1) {
        // Gentle answer in bar 2.
        notes = realizeCell(barSpans, cellB, contB, 0, false)
      } else if (pb === 3) {
        // Bar 4 half-cadence: breathing room before second half!
        notes = realizeCell(barSpans, cellCad, contCad, 0, true)
      } else if (pb === 4 || pb === 5) {
        // Bar 5–6 lift: emotional high point, slightly higher register!
        const liftCell = pb === 4 ? cellA : cellB
        const liftCont = pb === 4 ? contA : contB
        notes = realizeCell(barSpans, liftCell, liftCont, 2, false)
      } else if (pb === 6) {
        // Bar 7 leads smoothly back home.
        notes = realizeCell(barSpans, cellA, contA.map(v => -Math.sign(v) * Math.min(1, Math.abs(v))), 0, false)
      } else {
        // Bar 8 resolution on a chord tone + open tail for clean looping.
        notes = realizeCell(barSpans, cellCad, contCad, -1, true)
      }
      bars.push(formatNoteBar(notes, flats))
    }
  }

  return {
    id: uniqueTrackId(piece, opts.name ?? `melody-${style}`),
    name: opts.name ?? `Melody ${info.name[0]}${info.name.slice(1).toLowerCase()}`,
    layer: style === 'arp' ? 'arp' : 'lead',
    voice: opts.voice ?? info.voice,
    instrument: 'touch',
    enter: Math.min(2, piece.intensity) as Track['enter'],
    source: 'grown',
    bars,
  }
}

/**
 * Sculpt an existing melody track's bars in-place (returns new bar strings):
 *   - 'vary': subtle melodic & rhythmic variation snapped to scale/chords
 *   - 'simplify': thins quick notes & lengthens strong notes for a cleaner hook
 *   - 'spice': adds tasteful in-scale passing tones / syncopated echoes
 *   - 'up' / 'down': transposes cleanly by an octave inside playable range
 */
export function varyMelodyBars(piece: Piece, bars: string[], kind: MelodySculpt, seed = 1): string[] {
  const rng = mulberry32(seed)
  const key: Key = { tonic: piece.tonic, mode: piece.mode }
  const spans = phraseSpans(piece)
  const flats = preferFlatsFor(piece)
  const scale = scaleTonesIn(scalePcs(key), 36, 96)

  return bars.map((bar, b) => {
    if (!bar.trim()) return ''
    const parsed = parseNoteBar(bar)
    if ('error' in parsed || !parsed.notes.length) return bar
    const list = parsed.notes.map(n => ({ ...n }))
    const barSpans = spans[b % spans.length]!

    if (kind === 'up' || kind === 'down') {
      const delta = kind === 'up' ? 12 : -12
      const shifted = list.map(n => {
        const m = n.midi + delta
        return { ...n, midi: m >= 36 && m <= 96 ? m : n.midi }
      })
      return formatNoteBar(shifted, flats)
    }

    if (kind === 'simplify') {
      // Keep notes on stronger beats or longer notes, and stretch them to fill breathing room.
      const kept = list.filter((n, i) => i === 0 || n.len >= 2 || n.step % 4 === 0 || i % 2 === 0)
      for (let i = 0; i < kept.length; i++) {
        const nextStep = kept[i + 1]?.step ?? 16
        kept[i]!.len = Math.min(Math.max(kept[i]!.len, 2), Math.max(1, nextStep - kept[i]!.step))
      }
      return formatNoteBar(kept, flats)
    }

    if (kind === 'spice') {
      const out: PieceNote[] = []
      for (let i = 0; i < list.length; i++) {
        const n = list[i]!
        // Split a long note (len >= 4) with a tasteful scale-step passing tone toward the next note.
        if (n.len >= 4 && i < list.length - 1 && rng() < 0.65) {
          const next = list[i + 1]!
          const cut = n.len >= 6 ? n.len - 2 : n.len / 2
          out.push({ ...n, len: cut })
          const curIdx = scale.indexOf(nearest(scale, n.midi))
          const stepDir = next.midi > n.midi ? 1 : next.midi < n.midi ? -1 : pick(rng, [-1, 1])
          const passMidi = scale[Math.max(0, Math.min(scale.length - 1, curIdx + stepDir))] ?? n.midi
          out.push({ step: n.step + cut, midi: passMidi, len: n.len - cut, vel: Math.max(0.45, n.vel * 0.85) })
        } else {
          out.push(n)
        }
      }
      return formatNoteBar(out, flats)
    }

    // 'vary': gently nudge ~40% of non-downbeat notes by ±1 scale step, keeping chord tones on strong beats.
    const varied = list.map((n, i) => {
      if (i === 0 && rng() < 0.6) return n
      if (rng() > 0.45) return n
      const ch = chordForStep(barSpans, n.step)
      const ctones = chordTonesIn(ch, 48, 90)
      const idx = scale.indexOf(nearest(scale, n.midi))
      const dir = pick(rng, [-1, 1, 2, -2])
      let midi = scale[Math.max(0, Math.min(scale.length - 1, idx + dir))] ?? n.midi
      if ((n.step === 0 || n.step === 8 || isAvoid(midi % 12, ch)) && ctones.length) {
        midi = nearest(ctones, midi)
      }
      return { ...n, midi }
    })
    return formatNoteBar(varied, flats)
  })
}
