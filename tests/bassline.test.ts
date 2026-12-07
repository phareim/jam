// Bassline engine tests (utils/bassline.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyPiece } from '../radio/engine/piece/library.ts'
import { validatePiece } from '../radio/engine/piece/validate.ts'
import { parseNoteBar } from '../radio/engine/piece/notation.ts'
import { parseToken } from '../radio/engine/theory.ts'
import {
  BASS_STYLES, bassGrooveStep, bassPadsForChord, extractKickSteps, generateBassTrack,
} from '../utils/bassline.ts'
import { BEAT_RECIPES, buildBeatPhrase } from '../utils/beats.ts'

test('bassPadsForChord returns 8 pads anchored in bass range with root first', () => {
  const key = { tonic: 9, mode: 'aeolian' as const }
  const chord = parseToken('1', key)!.chord
  const pads = bassPadsForChord(chord, key, 2)
  assert.equal(pads.length, 8)
  assert.equal(pads[0]!.role, 'ROOT')
  assert.equal(pads[0]!.midi % 12, chord.bass)
  for (const pad of pads) {
    assert.ok(pad.midi >= 24 && pad.midi <= 64, `${pad.role} midi ${pad.midi} in bass range`)
  }
})

test('bassGrooveStep produces tight rhythms for 8th, oct and funk', () => {
  for (const mode of ['8th', 'oct', 'funk'] as const) {
    let count = 0
    for (let s = 0; s < 16; s++) {
      const hit = bassGrooveStep(mode, s, 33, 0.85)
      if (hit) count++
    }
    assert.ok(count >= 6, `${mode} should trigger at least 6 hits per bar`)
  }
})

test('generateBassTrack validates for every style and locks to kick hits when drums exist', () => {
  const p = emptyPiece({ id: 'b-test', tonic: 9, mode: 'aeolian', bpm: 112 })
  const drumTrack = {
    id: 'drums',
    name: 'Beats',
    layer: 'drums' as const,
    kit: 'kit.synthwave' as const,
    instrument: 'drums' as const,
    enter: 0 as const,
    source: 'library' as const,
    bars: buildBeatPhrase(BEAT_RECIPES[0]!.bar, 1, { fill: false, vary: false }),
  }
  const withDrums = { ...p, tracks: [drumTrack] }
  const kicks = extractKickSteps(withDrums)
  assert.ok(kicks && kicks[0]!.includes(0) && kicks[0]!.includes(8))

  for (const style of BASS_STYLES) {
    const track = generateBassTrack(withDrums, { style: style.id, seed: 11, lockToKick: true })
    const v = validatePiece({ ...withDrums, tracks: [drumTrack, track] })
    assert.equal(v.ok, true, `style=${style.id}: ${v.errors.join('; ')}`)
    const bar0 = parseNoteBar(track.bars[0]!)
    assert.ok(!('error' in bar0) && bar0.notes.length >= 2)
    // Downbeat hits the chord root pitch class (A = 9).
    assert.equal(bar0.notes[0]!.midi % 12, 9)
  }
})
