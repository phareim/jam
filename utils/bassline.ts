/**
 * Chord-following & kick-locked bassline engine (pure):
 *   - 8 approachable chord-smart Bass Pads (ROOT, 5TH, OCT, 3RD, 7TH, LOW 5, 2ND, WALK)
 *   - Live hold-to-groove bass rhythm steering (FREE, 8TH, OCT, FUNK)
 *   - One-tap bassline track generator (`generateBassTrack`) that follows the piece's
 *     harmony AND automatically locks its rhythmic accents to the drum track's kicks!
 *
 * Relative `.ts` imports so Node runs this file natively with type stripping.
 */
import type { Chord, Key, VoiceId } from '../radio/engine/types.ts'
import type { Piece, PieceNote, Track } from '../radio/engine/piece/types.ts'
import { chordTonesIn, nearest, pcName, scalePcs, scaleTonesIn } from '../radio/engine/theory.ts'
import { phraseSpans } from '../radio/engine/piece/chords.ts'
import { formatNoteBar, parseDrumBar } from '../radio/engine/piece/notation.ts'
import { uniqueTrackId } from './edits.ts'

export type BassStyle = 'drive' | 'octave' | 'funk' | 'sub' | 'walk'
export type BassGrooveMode = 'free' | '8th' | 'oct' | 'funk'

export interface BassStyleInfo {
  id: BassStyle
  name: string
  voice: VoiceId
}

export const BASS_STYLES: readonly BassStyleInfo[] = [
  { id: 'drive', name: 'DRIVE', voice: 'bass.pluck' },
  { id: 'octave', name: 'OCTAVE', voice: 'bass.saw' },
  { id: 'funk', name: 'FUNK', voice: 'bass.fm' },
  { id: 'sub', name: 'SUB', voice: 'bass.sub' },
  { id: 'walk', name: 'WALK', voice: 'bass.finger' },
]

export interface BassPad {
  id: string
  role: string
  midi: number
  name: string
  accent: 'root' | 'chord' | 'walk'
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

/** Place a pitch class cleanly inside [lo, hi] (bass register ~E1..G3). */
function rootMidiIn(pc: number, lo = 33, hi = 46): number {
  let m = lo + ((pc - lo) % 12 + 12) % 12
  while (m > hi) m -= 12
  while (m < lo) m += 12
  return m
}

/**
 * Eight smart bass pads anchored to the active chord so every tap sits cleanly
 * in the harmonic pocket: ROOT, LOW 5, 3RD, 5TH, 7TH, OCT, 2ND, APPROACH.
 */
export function bassPadsForChord(chord: Chord, key: Key, octave = 2): BassPad[] {
  const lo = Math.max(24, Math.min(48, (octave + 1) * 12 - 3))
  const root = rootMidiIn(chord.bass, lo, lo + 11)
  const scale = scaleTonesIn(scalePcs(key), 24, 64)
  const thirdOff = chord.tones.includes(4) ? 4 : chord.tones.includes(3) ? 3 : chord.tones.includes(5) ? 5 : 2
  const fifthOff = chord.tones.includes(7) ? 7 : chord.tones.includes(6) ? 6 : 7
  const sevOff = chord.tones.includes(11) ? 11 : chord.tones.includes(10) ? 10 : 10
  const second = scale.find(m => m > root && m <= root + 3) ?? root + 2
  const below = [...scale].reverse().find(m => m < root) ?? root - 2
  const lowFifth = root - 5 >= 24 ? root - 5 : root + fifthOff

  const make = (id: string, role: string, midi: number, accent: BassPad['accent']): BassPad => ({
    id,
    role,
    midi,
    name: `${pcName(midi % 12, key)}${Math.floor(midi / 12) - 1}`,
    accent,
  })

  return [
    make('root', 'ROOT', root, 'root'),
    make('fifth', '5TH', root + fifthOff, 'chord'),
    make('oct', 'OCT', root + 12, 'root'),
    make('third', '3RD', root + thirdOff, 'chord'),
    make('low5', 'LOW 5', lowFifth, 'chord'),
    make('sev', '7TH', root + sevOff, 'walk'),
    make('sec', '2ND', second, 'walk'),
    make('walk', 'WALK', below, 'walk'),
  ]
}

/** Live hold-to-groove step decision for Bass GROOVE mode. */
export function bassGrooveStep(
  mode: Exclude<BassGrooveMode, 'free'>,
  step: number,
  baseMidi: number,
  baseVel: number,
): { midi: number; vel: number; gateSteps: number } | null {
  const s = ((Math.floor(step) % 16) + 16) % 16
  const vel = Math.max(0.3, Math.min(1, baseVel))
  if (mode === '8th') {
    if (s % 2 !== 0) return null
    const octJump = s === 6 || s === 14
    return { midi: octJump ? baseMidi + 12 : baseMidi, vel: s % 4 === 0 ? vel : vel * 0.82, gateSteps: 1.4 }
  }
  if (mode === 'oct') {
    if (s % 2 !== 0) return null
    const hi = s % 4 === 2
    return { midi: hi ? baseMidi + 12 : baseMidi, vel: hi ? vel * 0.85 : vel, gateSteps: 1.3 }
  }
  // FUNK: syncopated pocket with octave pop & ghost pickup.
  const map: Record<number, [number, number, number]> = {
    0: [0, 1.0, 2.2],
    3: [0, 0.8, 1.5],
    6: [12, 0.86, 1.4],
    8: [0, 0.94, 1.8],
    10: [7, 0.82, 1.5],
    14: [12, 0.88, 1.5],
  }
  const hit = map[s]
  if (!hit) return null
  return { midi: baseMidi + hit[0], vel: Math.min(1, vel * hit[1]), gateSteps: hit[2] }
}

/** Read kick-drum step indices per bar from the first active drum track (if any). */
export function extractKickSteps(piece: Piece): number[][] | null {
  const drums = piece.tracks.find(t => t.kit && !t.mute && t.bars.some(b => b.trim()))
  if (!drums) return null
  return drums.bars.map((bar) => {
    const r = parseDrumBar(bar)
    if ('error' in r || !r.groove.k) return []
    const steps: number[] = []
    for (let s = 0; s < 16; s++) {
      const ch = r.groove.k[s]
      if (ch === 'X' || ch === 'x') steps.push(s)
    }
    return steps
  })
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
 * Generate a chord-following (and optionally kick-locked) bassline track across the loop.
 */
export function generateBassTrack(
  piece: Piece,
  opts: { style?: BassStyle; seed?: number; voice?: VoiceId; lockToKick?: boolean; name?: string } = {},
): Track {
  const style: BassStyle = opts.style ?? 'drive'
  const info = BASS_STYLES.find(s => s.id === style) ?? BASS_STYLES[0]!
  const rng = mulberry32(opts.seed ?? Math.floor(Math.random() * 1e9))
  const key: Key = { tonic: piece.tonic, mode: piece.mode }
  const spans = phraseSpans(piece)
  const flats = preferFlatsFor(piece)
  const scale = scaleTonesIn(scalePcs(key), 28, 56)
  const kicks = opts.lockToKick !== false ? extractKickSteps(piece) : null

  const bars: string[] = []
  for (let b = 0; b < spans.length; b++) {
    const barSpans = spans[b]!
    const nextChord = spans[(b + 1) % spans.length]![0]!.chord
    const nextRoot = rootMidiIn(nextChord.bass)
    const kickBar = kicks?.[b] ?? []
    const notes: PieceNote[] = []

    const chordAt = (s: number) => chordForStep(barSpans, s)
    const rootAt = (s: number) => rootMidiIn(chordAt(s).bass)
    const approachTo = (target: number) => {
      const candidates = scale.filter(m => Math.abs(m - target) >= 1 && Math.abs(m - target) <= 3)
      return candidates.length ? nearest(candidates, target - 1) : target - 2
    }

    if (style === 'drive') {
      for (let s = 0; s < 16; s += 2) {
        const r = rootAt(s)
        let midi = r
        if (s === 6 || s === 14) midi = rng() < 0.65 ? r + 12 : r + 7
        else if (s === 14 && nextRoot !== r) midi = approachTo(nextRoot)
        notes.push({ step: s, midi, len: 1.7, vel: s % 4 === 0 ? 0.88 : 0.72 })
      }
    } else if (style === 'octave') {
      for (let s = 0; s < 16; s += 2) {
        const r = rootAt(s)
        const hi = s % 4 === 2
        const midi = s === 14 && nextRoot !== r && rng() < 0.5 ? approachTo(nextRoot) : (hi ? r + 12 : r)
        notes.push({ step: s, midi, len: 1.5, vel: hi ? 0.76 : 0.88 })
      }
    } else if (style === 'sub') {
      // Deep warm bass locked to kick openings or bar halves.
      const anchors = kickBar.length ? [0, ...kickBar.filter(s => s >= 6 && s <= 12).slice(0, 1)] : [0, 10]
      for (let i = 0; i < anchors.length; i++) {
        const s = anchors[i]!
        const nextS = anchors[i + 1] ?? 16
        const r = rootAt(s)
        const midi = i === 1 && nextRoot !== r && rng() < 0.4 ? approachTo(nextRoot) : r
        notes.push({ step: s, midi, len: Math.max(2, nextS - s - 0.25), vel: i === 0 ? 0.86 : 0.74 })
      }
    } else if (style === 'walk') {
      const steps = [0, 4, 8, 12]
      for (let i = 0; i < steps.length; i++) {
        const s = steps[i]!
        const ch = chordAt(s)
        const r = rootAt(s)
        const ctones = chordTonesIn(ch, r, r + 12)
        let midi = r
        if (i === 1) midi = ctones[1] ?? r + 4
        else if (i === 2) midi = ctones[2] ?? r + 7
        else if (i === 3) midi = nextRoot !== r ? approachTo(nextRoot) : (ctones[ctones.length - 1] ?? r + 7)
        notes.push({ step: s, midi, len: 3.6, vel: i === 0 ? 0.88 : 0.76 })
      }
    } else {
      // FUNK: lock hits directly to the kick drum + add octave pop & pickup!
      const spots = new Set<number>(kickBar.length ? kickBar : [0, 6, 10])
      spots.add(0)
      const pop = rng() < 0.5 ? 6 : 14
      spots.add(pop)
      if (nextRoot !== rootAt(12)) spots.add(14)
      const sorted = [...spots].sort((a, b) => a - b)
      for (let i = 0; i < sorted.length; i++) {
        const s = sorted[i]!
        const nextS = sorted[i + 1] ?? 16
        const r = rootAt(s)
        let midi = r
        if (s === 14 && nextRoot !== r) midi = approachTo(nextRoot)
        else if (s === pop && s !== 0) midi = rng() < 0.6 ? r + 12 : r + 7
        const len = Math.min(3, Math.max(1, nextS - s - 0.2))
        notes.push({ step: s, midi, len, vel: s === 0 ? 0.9 : (kickBar.includes(s) ? 0.84 : 0.72) })
      }
    }

    bars.push(formatNoteBar(notes, flats))
  }

  return {
    id: uniqueTrackId(piece, opts.name ?? `bass-${style}`),
    name: opts.name ?? `Bass ${info.name[0]}${info.name.slice(1).toLowerCase()}`,
    layer: 'bass',
    voice: opts.voice ?? info.voice,
    instrument: 'bass',
    enter: Math.min(1, piece.intensity) as Track['enter'],
    source: 'grown',
    bars,
  }
}
