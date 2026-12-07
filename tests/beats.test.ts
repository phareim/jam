// Beat machine engine tests (utils/beats.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseDrumBar } from '../radio/engine/piece/notation.ts'
import {
  BEAT_RECIPES, buildBeatPhrase, cycleDrumStep, euclideanRow, generateFillBar,
  getDrumStep, mutateBeat, setDrumStep, toggleDrumStep,
} from '../utils/beats.ts'

test('every beat recipe parses cleanly (main, barB, fill)', () => {
  for (const r of BEAT_RECIPES) {
    for (const [label, bar] of [['bar', r.bar], ['barB', r.barB], ['fill', r.fill]] as const) {
      const parsed = parseDrumBar(bar)
      assert.ok(!('error' in parsed), `${r.id}.${label}: ${'error' in parsed ? parsed.error : ''}`)
      assert.ok(Object.keys(parsed.groove).length >= 2, `${r.id}.${label} should have multiple hits`)
    }
  }
})

test('step toggle, set and cycle produce valid drum bars', () => {
  let b = ''
  b = toggleDrumStep(b, 'k', 0, 'X')
  assert.equal(getDrumStep(b, 'k', 0), 'X')
  b = toggleDrumStep(b, 'k', 8, 'x')
  assert.equal(getDrumStep(b, 'k', 8), 'x')
  b = toggleDrumStep(b, 'k', 0, 'X')
  assert.equal(getDrumStep(b, 'k', 0), '.')
  b = cycleDrumStep(b, 's', 4)
  assert.equal(getDrumStep(b, 's', 4), 'x')
  b = cycleDrumStep(b, 's', 4)
  assert.equal(getDrumStep(b, 's', 4), 'X')
  b = cycleDrumStep(b, 's', 4)
  assert.equal(getDrumStep(b, 's', 4), 'g')
  b = cycleDrumStep(b, 's', 4)
  assert.equal(getDrumStep(b, 's', 4), '.')
  const cleaned = setDrumStep(b, 'k', 8, '.')
  assert.equal(cleaned, '')
})

test('euclidean rhythms distribute pulses evenly', () => {
  assert.equal(euclideanRow(8, 3, 0, 'x', false), 'x..x..x.')
  assert.equal(euclideanRow(16, 4, 0, 'x', true), 'X...x...x...x...')
  assert.equal(euclideanRow(16, 0, 0), '................')
  assert.equal(euclideanRow(16, 5, 0, 'x', false).replace(/\./g, '').length, 5)
})

test('mutateBeat preserves musical pocket and always parses across 40 seeds', () => {
  const base = BEAT_RECIPES[0]!.bar
  for (let seed = 1; seed <= 40; seed++) {
    const m = mutateBeat(base, seed)
    const parsed = parseDrumBar(m)
    assert.ok(!('error' in parsed), `seed ${seed}: ${'error' in parsed ? parsed.error : ''}`)
    assert.ok(parsed.groove.k && parsed.groove.k[0] !== '.', `seed ${seed} kept kick on beat 1`)
    assert.ok(parsed.groove.s || parsed.groove.c, `seed ${seed} kept backbeat`)
  }
  // Empty input still seeds a valid beat!
  const fromEmpty = mutateBeat('', 7)
  const parsedEmpty = parseDrumBar(fromEmpty)
  assert.ok(!('error' in parsedEmpty) && !!parsedEmpty.groove.k)
})

test('buildBeatPhrase creates full phrase with bar-4 variation and bar-8 fill', () => {
  const base = BEAT_RECIPES[0]!.bar
  const bars = buildBeatPhrase(base, 2, { fill: true, vary: true, seed: 5 })
  assert.equal(bars.length, 16)
  for (const b of bars) {
    const p = parseDrumBar(b)
    assert.ok(!('error' in p))
  }
  assert.equal(bars[0], base)
  assert.notEqual(bars[3], base, 'bar 4 gets subtle variation')
  assert.notEqual(bars[7], base, 'bar 8 gets turnaround fill')
  assert.notEqual(bars[15], base, 'bar 16 gets turnaround fill')
  const fill = generateFillBar(base, 9)
  assert.ok(!('error' in parseDrumBar(fill)))
})
