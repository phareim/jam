/**
 * Curated Vibe Starters & approachable Chord Progression Vibes (pure).
 *
 * Every starter builds a complete, immediately playable 3-track backing piece
 * (Drums + Kick-Locked Bass + Warm Chords) leaving the Melody spotlight open
 * for live playing or a one-tap HOOK!
 *
 * Relative `.ts` imports so Node runs this file natively with type stripping.
 */
import type { KitId, Mode, VoiceId } from '../radio/engine/types.ts'
import type { Piece, PieceNote, Track } from '../radio/engine/piece/types.ts'
import { PIECE_VERSION } from '../radio/engine/piece/types.ts'
import { phraseSpans } from '../radio/engine/piece/chords.ts'
import { phraseChords } from '../radio/engine/piece/library.ts'
import { voiceLead } from '../radio/engine/theory.ts'
import { formatNoteBar } from '../radio/engine/piece/notation.ts'
import { buildBeatPhrase, findRecipe } from './beats.ts'
import { generateBassTrack } from './bassline.ts'
import type { BassStyle } from './bassline.ts'
import { generateMelodyTrack } from './melody.ts'
import type { MelodyStyle } from './melody.ts'
import { newPieceId } from './edits.ts'

export interface StarterVibe {
  id: string
  name: string
  blurb: string
  accent: string
  tonic: number
  mode: Mode
  bpm: number
  swing: number
  chords: string
  chordBars: 1 | 2
  base: string
  beatRecipe: string
  kit: KitId
  bassStyle: BassStyle
  bassVoice: VoiceId
  padVoice: VoiceId
  padRhythm: 'pad' | 'stab' | 'pulse' | 'keys'
  melodyStyle: MelodyStyle
}

export const STARTER_VIBES: readonly StarterVibe[] = [
  {
    id: 'night-drive',
    name: 'NIGHT DRIVE',
    blurb: 'Synthwave · Am · 112',
    accent: '#ff2fa0',
    tonic: 9,
    mode: 'aeolian',
    bpm: 112,
    swing: 0,
    chords: '1 6 4 5',
    chordBars: 2,
    base: 'nightdrive',
    beatRecipe: 'synth',
    kit: 'kit.synthwave',
    bassStyle: 'drive',
    bassVoice: 'bass.pluck',
    padVoice: 'pad.strings',
    padRhythm: 'pad',
    melodyStyle: 'hook',
  },
  {
    id: 'lofi-chill',
    name: 'LO-FI CHILL',
    blurb: 'Dusty EP · Dm · 84',
    accent: '#2ff3ff',
    tonic: 2,
    mode: 'dorian',
    bpm: 84,
    swing: 0.3,
    chords: '17 47 27 57',
    chordBars: 2,
    base: 'neonrain',
    beatRecipe: 'lofi',
    kit: 'kit.brush',
    bassStyle: 'sub',
    bassVoice: 'bass.round',
    padVoice: 'lead.ep',
    padRhythm: 'keys',
    melodyStyle: 'dream',
  },
  {
    id: 'acid-groove',
    name: 'ACID GROOVE',
    blurb: 'House funk · Em · 122',
    accent: '#3fe0a0',
    tonic: 4,
    mode: 'dorian',
    bpm: 122,
    swing: 0.1,
    chords: '17 47 17 7',
    chordBars: 2,
    base: 'voyager',
    beatRecipe: 'house',
    kit: 'kit.synthwave',
    bassStyle: 'funk',
    bassVoice: 'bass.fm',
    padVoice: 'pad.warm',
    padRhythm: 'stab',
    melodyStyle: 'bounce',
  },
  {
    id: 'sunset-pop',
    name: 'SUNSET POP',
    blurb: 'Dream pop · C · 106',
    accent: '#ffd23f',
    tonic: 0,
    mode: 'ionian',
    bpm: 106,
    swing: 0.08,
    chords: '1 5 6 4',
    chordBars: 2,
    base: 'coast',
    beatRecipe: 'break',
    kit: 'kit.acoustic',
    bassStyle: 'octave',
    bassVoice: 'bass.finger',
    padVoice: 'keys.piano',
    padRhythm: 'keys',
    melodyStyle: 'hook',
  },
  {
    id: 'arcade-8bit',
    name: '8-BIT ARCADE',
    blurb: 'Chiptune · Gm · 128',
    accent: '#ff8a3d',
    tonic: 7,
    mode: 'aeolian',
    bpm: 128,
    swing: 0,
    chords: '1 6 3 7',
    chordBars: 2,
    base: 'coast',
    beatRecipe: 'arcade',
    kit: 'kit.chip',
    bassStyle: 'octave',
    bassVoice: 'chip.bass',
    padVoice: 'chip.pad',
    padRhythm: 'pulse',
    melodyStyle: 'bounce',
  },
  {
    id: 'tribal-pulse',
    name: 'TRIBAL PULSE',
    blurb: 'Afro · F#m · 108',
    accent: '#b967ff',
    tonic: 6,
    mode: 'dorian',
    bpm: 108,
    swing: 0.15,
    chords: '1 7 4 1',
    chordBars: 2,
    base: 'jungle',
    beatRecipe: 'afro',
    kit: 'kit.tribal',
    bassStyle: 'funk',
    bassVoice: 'bass.sub',
    padVoice: 'mallet.marimba',
    padRhythm: 'stab',
    melodyStyle: 'solo',
  },
]

export interface ChordVibe {
  id: string
  name: string
  mood: string
  chords: string
  barsPerChord: 1 | 2
}

/** Eight immediately musical chord progressions selectable with one tap in Harmony. */
export const CHORD_VIBES: readonly ChordVibe[] = [
  { id: 'neon', name: 'NEON', mood: 'Synthwave', chords: '1 6 4 5', barsPerChord: 2 },
  { id: 'epic', name: 'EPIC', mood: 'Anthem', chords: '1 5 6 4', barsPerChord: 2 },
  { id: 'dreamy', name: 'DREAMY', mood: 'Lush 7ths', chords: '47 5 67 1', barsPerChord: 2 },
  { id: 'lofi', name: 'LO-FI', mood: 'Jazzy', chords: '27 57 17 67', barsPerChord: 2 },
  { id: 'dark', name: 'DARK', mood: 'Dramatic', chords: '1 7 6 5M', barsPerChord: 2 },
  { id: 'uplift', name: 'UPLIFT', mood: 'Soaring', chords: '6 4 1 5', barsPerChord: 2 },
  { id: 'funky', name: 'FUNKY', mood: 'Two-chord', chords: '17 47 17 57', barsPerChord: 2 },
  { id: 'cinema', name: 'CINEMA', mood: 'Wide', chords: '1 3 6 4', barsPerChord: 2 },
]

function preferFlatsFor(piece: Piece): boolean {
  return [1, 3, 5, 8, 10].includes(piece.tonic)
    || (['aeolian', 'phrygian', 'dorian'].includes(piece.mode) && [0, 2, 5, 7].includes(piece.tonic))
}

/** Build a voice-led chords/pad track tailored to a starter vibe. */
function buildChordTrack(piece: Piece, voice: VoiceId, rhythm: StarterVibe['padRhythm']): Track {
  const spans = phraseSpans(piece)
  const flats = preferFlatsFor(piece)
  let prev: number[] | null = null
  const bars: string[] = []

  for (const barSpans of spans) {
    const chord = barSpans[0]!.chord
    const voicing = voiceLead(prev, chord, 4, 52, 74)
    prev = voicing
    const notes: PieceNote[] = []
    if (rhythm === 'pad') {
      for (const m of voicing) notes.push({ step: 0, midi: m, len: 16, vel: 0.62 })
    } else if (rhythm === 'keys') {
      for (const m of voicing) notes.push({ step: 0, midi: m, len: 6, vel: 0.66 })
      for (const m of voicing) notes.push({ step: 6, midi: m, len: 4, vel: 0.52 })
      for (const m of voicing) notes.push({ step: 10, midi: m, len: 6, vel: 0.58 })
    } else if (rhythm === 'stab') {
      for (const s of [0, 6, 12]) {
        for (const m of voicing) notes.push({ step: s, midi: m, len: 2, vel: s === 0 ? 0.68 : 0.56 })
      }
    } else {
      // pulse: warm eighth-note chord pulse
      for (const s of [0, 4, 8, 12]) {
        for (const m of voicing) notes.push({ step: s, midi: m, len: 3.5, vel: s === 0 ? 0.64 : 0.54 })
      }
    }
    bars.push(formatNoteBar(notes, flats))
  }

  return {
    id: 'chords',
    name: 'Chords',
    layer: 'pad',
    voice,
    instrument: 'piano',
    enter: 0,
    gain: 0.85,
    source: 'grown',
    bars,
  }
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
}

/**
 * Create a complete, valid, immediately playable Piece for a Starter Vibe.
 */
export function buildStarterPiece(
  vibeId: string,
  opts: { id?: string; seed?: number; includeMelody?: boolean } = {},
): Piece {
  const vibe = STARTER_VIBES.find(v => v.id === vibeId) ?? STARTER_VIBES[0]!
  const seed = opts.seed ?? 42
  const key = { tonic: vibe.tonic, mode: vibe.mode }
  const chordsText = phraseChords(vibe.chords, vibe.chordBars, key, vibe.chordBars)

  const piece: Piece = {
    v: PIECE_VERSION,
    id: opts.id ?? newPieceId(),
    name: titleCase(vibe.name),
    tonic: vibe.tonic,
    mode: vibe.mode,
    bpm: vibe.bpm,
    swing: vibe.swing,
    phrases: 1,
    chords: [chordsText],
    chordBars: vibe.chordBars,
    tracks: [],
    intensity: 2,
    base: vibe.base,
  }

  const recipe = findRecipe(vibe.beatRecipe)
  const drumTrack: Track = {
    id: 'drums',
    name: 'Beats',
    layer: 'drums',
    kit: vibe.kit,
    instrument: 'drums',
    enter: 0,
    source: 'library',
    bars: buildBeatPhrase(recipe.bar, 1, { fill: true, vary: true, varyBar: recipe.barB, fillBar: recipe.fill, seed }),
  }
  piece.tracks.push(drumTrack)

  const bassTrack = generateBassTrack(piece, {
    style: vibe.bassStyle,
    voice: vibe.bassVoice,
    lockToKick: true,
    seed: seed + 17,
    name: 'Bass',
  })
  bassTrack.enter = 0
  piece.tracks.push(bassTrack)

  const chordTrack = buildChordTrack(piece, vibe.padVoice, vibe.padRhythm)
  piece.tracks.push(chordTrack)

  if (opts.includeMelody) {
    const mel = generateMelodyTrack(piece, { style: vibe.melodyStyle, seed: seed + 91, name: 'Melody' })
    mel.enter = 0
    piece.tracks.push(mel)
  }

  return piece
}

/**
 * Roll a fresh, guaranteed-good musical starter ("SURPRISE ME"): mixes a vibe,
 * a compatible key, a fresh chord progression, a spiced groove, kick-locked bass,
 * and warm chords (plus an optional catchy melody hook!).
 */
export function buildRandomStarter(seed = Math.floor(Math.random() * 1e9), includeMelody = true): Piece {
  const s = (seed >>> 0) || 1
  const vibe = STARTER_VIBES[s % STARTER_VIBES.length]!
  const tonics = [0, 2, 4, 5, 7, 9, 10]
  const tonic = tonics[(s >>> 3) % tonics.length]!
  const prog = CHORD_VIBES[(s >>> 6) % CHORD_VIBES.length]!
  const key = { tonic, mode: vibe.mode }
  const chordsText = phraseChords(prog.chords, prog.barsPerChord, key, 2)

  const basePiece = buildStarterPiece(vibe.id, { seed: s, includeMelody: false })
  const piece: Piece = {
    ...basePiece,
    name: `${prog.name[0]}${prog.name.slice(1).toLowerCase()} ${vibe.name[0]}${vibe.name.slice(1).toLowerCase()}`,
    tonic,
    chords: [chordsText],
    chordBars: 2,
    tracks: [basePiece.tracks[0]!],
  }

  const bassTrack = generateBassTrack(piece, {
    style: vibe.bassStyle,
    voice: vibe.bassVoice,
    lockToKick: true,
    seed: s + 31,
    name: 'Bass',
  })
  bassTrack.enter = 0
  piece.tracks.push(bassTrack)
  piece.tracks.push(buildChordTrack(piece, vibe.padVoice, vibe.padRhythm))

  if (includeMelody) {
    const mel = generateMelodyTrack(piece, { style: vibe.melodyStyle, seed: s + 73, name: 'Melody' })
    mel.enter = 0
    piece.tracks.push(mel)
  }

  return piece
}
