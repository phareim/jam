// Melody and live-groove engine tests (utils/melody.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyPiece } from '../radio/engine/piece/library.ts'
import { validatePiece } from '../radio/engine/piece/validate.ts'
import { parseNoteBar } from '../radio/engine/piece/notation.ts'
import { MODE_IDS } from '../radio/engine/catalog.ts'
import { chordPcs, parseToken, scalePcs } from '../radio/engine/theory.ts'
import {
  MELODY_STYLES, generateMelodyTrack, grooveStepNote, melodyColumns, varyMelodyBars,
} from '../utils/melody.ts'

test('melodyColumns builds penta, scale, and chord columns strictly within their pitch sets', () => {
  const key = { tonic: 9, mode: 'aeolian' as const }
  const chord = parseToken('1', key)!.chord
  const penta = melodyColumns(key, chord, 'penta', 4)
  assert.equal(penta.length, 11)
  const scaleSet = new Set(scalePcs(key))
  for (const c of penta) assert.ok(scaleSet.has(c.midi % 12))

  const full = melodyColumns(key, chord, 'scale', 4)
  assert.equal(full.length, 15)
  for (const c of full) assert.ok(scaleSet.has(c.midi % 12))

  const chCols = melodyColumns(key, chord, 'chord', 4)
  assert.equal(chCols.length, 10)
  const cSet = new Set(chordPcs(chord))
  for (const c of chCols) assert.ok(cSet.has(c.midi % 12))
})

test('grooveStepNote stays strictly inside the scale pool across pulse, arp and riff', () => {
  const key = { tonic: 2, mode: 'dorian' as const }
  const chord = parseToken('17', key)!.chord
  const cols = melodyColumns(key, chord, 'penta', 4)
  const pool = cols.map(c => c.midi)
  const poolSet = new Set(pool)
  const chordSet = new Set(chordPcs(chord))

  for (const mode of ['pulse', 'arp', 'riff'] as const) {
    let hits = 0
    for (let s = 0; s < 16; s++) {
      const h = grooveStepNote({ mode, step: s, baseMidi: pool[2]!, baseVel: 0.8, pool, chordSet })
      if (!h) continue
      hits++
      assert.ok(poolSet.has(h.midi), `${mode} step ${s} midi ${h.midi} should be in pool`)
      assert.ok(h.vel >= 0.2 && h.vel <= 1)
      assert.ok(h.gateSteps > 0)
    }
    assert.ok(hits >= 4, `${mode} should produce a groove with at least 4 notes per bar`)
  }
})

test('generateMelodyTrack produces valid, in-scale melody tracks for every style and mode', () => {
  for (const mode of MODE_IDS) {
    const p = emptyPiece({ id: `m-${mode}`, tonic: 4, mode, bpm: 110 })
    const scaleSet = new Set(scalePcs({ tonic: 4, mode }))
    for (const style of MELODY_STYLES) {
      const track = generateMelodyTrack(p, { style: style.id, seed: 123 })
      const v = validatePiece({ ...p, tracks: [track] })
      assert.equal(v.ok, true, `${mode}/${style.id}: ${v.errors.join('; ')}`)
      let totalNotes = 0
      for (const b of track.bars) {
        const parsed = parseNoteBar(b)
        assert.ok(!('error' in parsed))
        for (const n of parsed.notes) {
          totalNotes++
          assert.ok(scaleSet.has(n.midi % 12), `${mode}/${style.id} note ${n.midi} should stay in scale`)
        }
      }
      assert.ok(totalNotes >= 8, `${mode}/${style.id} should have real melodic content`)
    }
  }
})

test('varyMelodyBars supports vary, simplify, spice, up and down cleanly', () => {
  const p = emptyPiece({ id: 'm-vary', tonic: 9, mode: 'aeolian', bpm: 112 })
  const track = generateMelodyTrack(p, { style: 'hook', seed: 7 })
  for (const kind of ['vary', 'simplify', 'spice', 'up', 'down'] as const) {
    const nextBars = varyMelodyBars(p, track.bars, kind, 42)
    const v = validatePiece({ ...p, tracks: [{ ...track, bars: nextBars }] })
    assert.equal(v.ok, true, `kind=${kind}: ${v.errors.join('; ')}`)
  }
})
