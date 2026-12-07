// Starter vibes & chord vibes tests (utils/starters.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validatePiece } from '../radio/engine/piece/validate.ts'
import { phraseChords } from '../radio/engine/piece/library.ts'
import { parseProgression } from '../radio/engine/theory.ts'
import { CHORD_VIBES, STARTER_VIBES, buildRandomStarter, buildStarterPiece } from '../utils/starters.ts'

test('every starter vibe builds a valid 3-track backing piece (and 4-track with melody)', () => {
  for (const vibe of STARTER_VIBES) {
    const p = buildStarterPiece(vibe.id, { seed: 42 })
    const v = validatePiece(p)
    assert.equal(v.ok, true, `${vibe.id}: ${v.errors.join('; ')}`)
    assert.equal(p.tracks.length, 3)
    assert.ok(p.tracks.some(t => t.kit), `${vibe.id} has drums`)
    assert.ok(p.tracks.some(t => t.layer === 'bass'), `${vibe.id} has bass`)
    assert.ok(p.tracks.some(t => t.layer === 'pad'), `${vibe.id} has chords`)
    for (const t of p.tracks) assert.ok(t.bars.every(b => b.trim().length > 0), `${vibe.id} ${t.id} fills all bars`)

    const withMel = buildStarterPiece(vibe.id, { seed: 42, includeMelody: true })
    assert.equal(validatePiece(withMel).ok, true)
    assert.equal(withMel.tracks.length, 4)
  }
})

test('buildRandomStarter produces valid pieces across 20 seeds', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const p = buildRandomStarter(seed * 997)
    const v = validatePiece(p)
    assert.equal(v.ok, true, `seed ${seed}: ${v.errors.join('; ')}`)
    assert.equal(p.tracks.length, 4)
  }
})

test('every CHORD_VIBE formats cleanly to 8 bars in major and minor modes', () => {
  for (const cv of CHORD_VIBES) {
    for (const mode of ['ionian', 'aeolian', 'dorian'] as const) {
      const key = { tonic: 9, mode }
      for (const bpc of [1, 2] as const) {
        const text = phraseChords(cv.chords, cv.barsPerChord, key, bpc)
        const parsed = parseProgression(text, key, bpc)
        assert.ok(!('error' in parsed), `${cv.id}/${mode}/${bpc}`)
        assert.equal(parsed.bars, 8)
      }
    }
  }
})
