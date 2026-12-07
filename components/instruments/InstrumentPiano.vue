<template>
  <div class="inst">
    <InstrumentHeader instrument="piano">
      <div class="pn__seg" role="radiogroup" aria-label="Piano mode">
        <button type="button" role="radio" class="px-btn px-btn--dim" :class="{ on: mode === 'smart' }" :aria-checked="mode === 'smart'" title="SCALE-LOCKED KEYS: NO WRONG NOTES" @click="setMode('smart')">SMART</button>
        <button type="button" role="radio" class="px-btn px-btn--dim" :class="{ on: mode === 'chords' }" :aria-checked="mode === 'chords'" title="ONE-FINGER VOICE-LED CHORD PADS" @click="setMode('chords')">CHORDS</button>
        <button type="button" role="radio" class="px-btn px-btn--dim" :class="{ on: mode === 'keys' }" :aria-checked="mode === 'keys'" title="CLASSIC CHROMATIC PIANO" @click="setMode('keys')">KEYS</button>
      </div>

      <template v-if="mode === 'chords'">
        <button type="button" class="px-btn px-btn--dim pn__btn" :class="{ on: sevenths }" :aria-pressed="sevenths" title="LUSH 7TH CHORDS" @click="sevenths = !sevenths">7TH</button>
        <div class="pn__seg" role="radiogroup" aria-label="Chord play style">
          <button
            v-for="cs in CHORD_STYLES"
            :key="cs.id"
            type="button"
            role="radio"
            class="px-btn px-btn--dim"
            :class="{ on: chordStyle === cs.id }"
            :aria-checked="chordStyle === cs.id"
            :title="cs.title"
            @click="chordStyle = cs.id"
          >{{ cs.label }}</button>
        </div>
      </template>

      <div v-else class="oct" role="group" aria-label="Octave">
        <button type="button" class="px-btn px-btn--dim oct__b" title="OCTAVE DOWN [Z]" aria-label="Octave down" :disabled="octave <= MIN_OCT" @click="shift(-1)">◀</button>
        <span class="oct__v">C{{ octave }}</span>
        <button type="button" class="px-btn px-btn--dim oct__b" title="OCTAVE UP [X]" aria-label="Octave up" :disabled="octave >= MAX_OCT" @click="shift(1)">▶</button>
      </div>
    </InstrumentHeader>

    <!-- ONE-FINGER CHORD PADS -->
    <div
      v-if="mode === 'chords'"
      class="inst-surface pn-chords"
      role="group"
      aria-label="One-finger chord pads"
      @pointerdown="cp.down"
      @pointerup="cp.up"
      @pointercancel="cp.up"
      @lostpointercapture="cp.up"
      @contextmenu.prevent
    >
      <div
        v-for="(c, i) in chordPads"
        :key="c.token"
        class="pn-ch"
        :class="{ now: c.chord.symbol === s.chord.value.symbol, down: activeChords.has(i) }"
        :data-idx="i"
      >
        <span class="pn-ch__deg"><PxText :text="c.chord.degree" /></span>
        <span class="pn-ch__sym"><PxText :text="c.chord.symbol" /></span>
        <span v-if="s.labels.value" class="inst-key pn-ch__key">{{ i + 1 }}</span>
      </div>
    </div>

    <!-- SCALE-LOCKED SMART KEYS (NO WRONG NOTES) -->
    <div
      v-else-if="mode === 'smart'"
      ref="surface"
      class="inst-surface pn-smart"
      :style="{ '--cols': smartCols.length }"
      role="group"
      aria-label="Smart scale piano keys"
      @pointerdown="sp.down"
      @pointermove="sp.move"
      @pointerup="sp.up"
      @pointercancel="sp.up"
      @lostpointercapture="sp.up"
      @contextmenu.prevent
    >
      <div
        v-for="(k, i) in smartCols"
        :key="k.midi"
        class="pn-sm"
        :class="{ tonic: k.isTonic, chord: k.isChord, down: isDown(k.midi) }"
      >
        <span v-if="s.labels.value && i < SMART_KEYS.length" class="inst-key pn-sm__code">{{ keyLabel(SMART_KEYS[i]!) }}</span>
        <span class="pn-sm__dot" />
        <span class="pn-sm__name"><PxText :text="k.name" /></span>
      </div>
    </div>

    <!-- CLASSIC CHROMATIC PIANO -->
    <div
      v-else
      ref="surface"
      class="inst-surface pn"
      role="group"
      aria-label="Piano keys"
      @pointerdown="p.down"
      @pointermove="p.move"
      @pointerup="p.up"
      @pointercancel="p.up"
      @lostpointercapture="p.up"
      @contextmenu.prevent
    >
      <div
        v-for="k in keys.whites"
        :key="k.midi"
        class="pn__w"
        :class="{ scale: s.scaleSet.value.has(k.midi % 12), chord: s.chordSet.value.has(k.midi % 12), down: isDown(k.midi) }"
        :style="{ left: `${k.left}%`, width: `${k.width}%` }"
      >
        <span v-if="s.labels.value && k.code" class="inst-key pn__code">{{ k.code }}</span>
        <span class="pn__mark" />
        <span v-if="k.midi % 12 === 0" class="pn__c">C{{ Math.floor(k.midi / 12) - 1 }}</span>
      </div>
      <div
        v-for="k in keys.blacks"
        :key="k.midi"
        class="pn__b"
        :class="{ scale: s.scaleSet.value.has(k.midi % 12), chord: s.chordSet.value.has(k.midi % 12), down: isDown(k.midi) }"
        :style="{ left: `${k.left}%`, width: `${k.width}%` }"
      >
        <span v-if="s.labels.value && k.code" class="inst-key pn__code">{{ k.code }}</span>
        <span class="pn__mark" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * PIANO, three approachable ways:
 *   SMART   Scale-locked big keys (two octaves of your mode — no wrong notes!),
 *           tonic marked gold, sounding chord lit cyan.
 *   CHORDS  Seven one-finger diatonic chord pads with smooth voice leading,
 *           optional 7ths, and PAD / STAB / ARP play styles!
 *   KEYS    Classic chromatic keyboard (8..15 white keys) with scale marks
 *           and chord glow.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { LiveNote } from '~/radio/engine/types.ts'
import { diatonicChords } from '~/radio/engine/piece/chords.ts'
import { voiceLead } from '~/radio/engine/theory.ts'
import { OCTAVE_DOWN, OCTAVE_UP, PIANO_CODES, keyLabel, pianoOffset } from '~/utils/keymaps.ts'
import { melodyColumns } from '~/utils/melody.ts'
import { load, save } from '~/composables/storage'

const MIN_OCT = 1
const MAX_OCT = 6
const WHITE_PCS = [0, 2, 4, 5, 7, 9, 11]
const BLACK_AFTER = new Set([0, 2, 5, 7, 9])
const BLACK_H = 0.6
const BLACK_W = 0.62
const SMART_KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote'] as const

type PianoMode = 'smart' | 'chords' | 'keys'
type ChordStyle = 'pad' | 'stab' | 'arp'

const CHORD_STYLES: Array<{ id: ChordStyle; label: string; title: string }> = [
  { id: 'pad', label: 'PAD', title: 'HOLD A FULL VOICE-LED CHORD' },
  { id: 'stab', label: 'STAB', title: 'HOLD FOR RHYTHMIC CHORD STABS' },
  { id: 'arp', label: 'ARP', title: 'HOLD FOR A BROKEN CHORD ARPEGGIO' },
]

const jam = useJam()
const rec = useRecorder()
const s = useSounding()
const keysApi = useKeys()
const surface = ref<HTMLElement | null>(null)
const { w } = useSize(surface)

const savedMode = load<string>('jam.piano.mode', 'smart')
const mode = ref<PianoMode>(savedMode === 'chords' || savedMode === 'keys' ? savedMode : 'smart')
function setMode(m: PianoMode): void {
  releaseAll()
  mode.value = m
  save('jam.piano.mode', m)
}

const sevenths = ref(false)
const chordStyle = ref<ChordStyle>('pad')
const octave = ref(Math.max(MIN_OCT, Math.min(MAX_OCT, Number(load<number>('jam.piano.octave', 3)) || 3)))
const base = computed(() => (octave.value + 1) * 12)
const whiteCount = computed(() => Math.max(8, Math.min(15, Math.floor((w.value || 400) / 56))))

// ---- SMART scale-locked keys ---------------------------------------------------------------

const smartCols = computed(() => {
  const all = melodyColumns(jam.key(), s.chord.value, 'scale', octave.value)
  const fit = Math.max(8, Math.min(15, Math.floor((w.value || 600) / 48)))
  return all.slice(0, fit)
})

// ---- CHORDS one-finger pads ----------------------------------------------------------------

const chordPads = computed(() => {
  const all = diatonicChords(jam.piece.value.tonic, jam.piece.value.mode)
  return sevenths.value ? all.slice(7, 14) : all.slice(0, 7)
})

const activeChords = reactive(new Map<number, { voicing: number[]; vel: number; notes: LiveNote[] }>())
let lastVoicing: number[] | null = null
const chordPulseNotes = new Set<LiveNote>()
const chordTimers = new Set<ReturnType<typeof setTimeout>>()

function triggerChordNotes(voicing: number[], vel: number, durMs?: number): LiveNote[] {
  const handles = voicing.map((midi, i) => rec.play('piano', { midi }, Math.max(0.3, vel * (i === 0 ? 1 : 0.88))))
  if (durMs) {
    for (const h of handles) chordPulseNotes.add(h)
    const tid = setTimeout(() => {
      chordTimers.delete(tid)
      for (const h of handles) { h.release(); chordPulseNotes.delete(h) }
    }, durMs)
    chordTimers.add(tid)
  }
  return handles
}

const chordClock = useGrooveClock((step, stepMs) => {
  if (chordStyle.value === 'pad' || !activeChords.size) return
  const entries = [...activeChords.values()]
  const active = entries[entries.length - 1]!
  if (chordStyle.value === 'stab') {
    if (![0, 6, 10, 12].includes(step)) return
    triggerChordNotes(active.voicing, active.vel * (step === 0 ? 1 : 0.82), Math.max(60, stepMs * 1.9))
  } else {
    // ARP: cascading chord tones on 8ths/16ths.
    if (step % 2 !== 0) return
    const v = active.voicing
    const seq = v.length >= 3 ? [...v, v[0]! + 12, ...v.slice(1).reverse()] : v
    const midi = seq[(step / 2) % seq.length]!
    const h = rec.play('piano', { midi }, active.vel * (step % 4 === 0 ? 0.95 : 0.76))
    chordPulseNotes.add(h)
    const tid = setTimeout(() => {
      chordTimers.delete(tid)
      h.release()
      chordPulseNotes.delete(h)
    }, Math.max(55, stepMs * 1.6))
    chordTimers.add(tid)
  }
})

function startChord(idx: number, vel: number): number {
  const pad = chordPads.value[idx]
  if (!pad) return -1
  const voicing = voiceLead(lastVoicing, pad.chord, 4, 52, 76)
  lastVoicing = voicing
  const notes = chordStyle.value === 'pad' ? triggerChordNotes(voicing, vel) : []
  activeChords.set(idx, { voicing, vel, notes })
  if (chordStyle.value !== 'pad') chordClock.start()
  return idx
}

function endChord(idx: number): void {
  const cur = activeChords.get(idx)
  if (!cur) return
  for (const n of cur.notes) n.release()
  activeChords.delete(idx)
  if (!activeChords.size) chordClock.stop()
}

const cp = usePointers<number>({
  start(e) {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.pn-ch')
    if (!el) return null
    const idx = Number(el.dataset.idx)
    if (!Number.isFinite(idx)) return null
    return startChord(idx, 0.78)
  },
  end(idx) {
    if (idx >= 0) endChord(idx)
  },
})

// ---- CLASSIC CHROMATIC KEYS ----------------------------------------------------------------

interface Key { midi: number; left: number; width: number; code: string }
const keys = computed(() => {
  const n = whiteCount.value
  const ww = 100 / n
  const whites: Key[] = []
  const blacks: Key[] = []
  const codeOf = (midi: number) => {
    const off = midi - base.value
    return s.labels.value && off >= 0 && off < PIANO_CODES.length ? keyLabel(PIANO_CODES[off]!) : ''
  }
  for (let i = 0; i < n; i++) {
    const midi = base.value + Math.floor(i / 7) * 12 + WHITE_PCS[i % 7]!
    whites.push({ midi, left: i * ww, width: ww, code: codeOf(midi) })
    if (i < n - 1 && BLACK_AFTER.has(midi % 12)) blacks.push({ midi: midi + 1, left: (i + 1) * ww - (ww * BLACK_W) / 2, width: ww * BLACK_W, code: codeOf(midi + 1) })
  }
  return { whites, blacks }
})

function keyAt(x: number, y: number, rect: DOMRect): { midi: number; vel: number } | null {
  const n = whiteCount.value
  const ww = rect.width / n
  const fy = Math.max(0, Math.min(1, y / rect.height))
  if (fy < BLACK_H) {
    const b = Math.round(x / ww)
    if (b > 0 && b < n && Math.abs(x - b * ww) < (ww * BLACK_W) / 2) {
      const left = keys.value.whites[b - 1]!
      if (BLACK_AFTER.has(left.midi % 12)) return { midi: left.midi + 1, vel: 0.3 + 0.7 * (fy / BLACK_H) }
    }
  }
  const i = Math.max(0, Math.min(n - 1, Math.floor(x / ww)))
  return { midi: keys.value.whites[i]!.midi, vel: 0.3 + 0.7 * fy }
}

// ---- held single notes (SMART & KEYS) ------------------------------------------------------

const held = reactive(new Map<number, number>())
function isDown(midi: number): boolean { return (held.get(midi) ?? 0) > 0 }

interface Held { midi: number; note: LiveNote }
function start(midi: number, vel: number): Held {
  held.set(midi, (held.get(midi) ?? 0) + 1)
  return { midi, note: rec.play('piano', { midi }, vel) }
}
function end(h: Held): void {
  h.note.release()
  const c = (held.get(h.midi) ?? 1) - 1
  if (c > 0) held.set(h.midi, c)
  else held.delete(h.midi)
}

const p = usePointers<Held>({
  start(e, r) {
    const k = keyAt(e.clientX - r.left, e.clientY - r.top, r)
    return k ? start(k.midi, k.vel) : null
  },
  move(e, r, h) {
    const k = keyAt(e.clientX - r.left, e.clientY - r.top, r)
    if (!k || k.midi === h.midi) return
    const n = start(k.midi, k.vel)
    end(h)
    return n
  },
  end,
})

const sp = usePointers<Held>({
  start(e, r) {
    const n = smartCols.value.length
    const i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))
    const fy = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
    return start(smartCols.value[i]!.midi, 0.35 + 0.65 * fy)
  },
  move(e, r, h) {
    const n = smartCols.value.length
    const i = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))
    const midi = smartCols.value[i]!.midi
    if (midi === h.midi) return
    const fy = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))
    const next = start(midi, 0.35 + 0.65 * fy)
    end(h)
    return next
  },
  end,
})

const byCode = new Map<string, Held>()
const chordByCode = new Map<string, number>()

function shift(d: number): void {
  octave.value = Math.max(MIN_OCT, Math.min(MAX_OCT, octave.value + d))
  save('jam.piano.octave', octave.value)
}

function keyDown(e: KeyboardEvent): boolean {
  if (mode.value === 'chords') {
    const dm = /^Digit([1-7])$/.exec(e.code)
    const idx = dm ? Number(dm[1]) - 1 : (SMART_KEYS as readonly string[]).slice(0, 7).indexOf(e.code)
    if (idx < 0 || idx >= chordPads.value.length) return false
    if (e.repeat || chordByCode.has(e.code)) return true
    chordByCode.set(e.code, startChord(idx, e.shiftKey ? 0.96 : 0.78))
    return true
  }
  if (e.code === OCTAVE_DOWN || e.code === OCTAVE_UP) {
    if (!e.repeat) shift(e.code === OCTAVE_UP ? 1 : -1)
    return true
  }
  if (mode.value === 'smart') {
    const idx = (SMART_KEYS as readonly string[]).indexOf(e.code)
    if (idx < 0 || idx >= smartCols.value.length) return false
    if (e.repeat || byCode.has(e.code)) return true
    byCode.set(e.code, start(smartCols.value[idx]!.midi, e.shiftKey ? 1 : 0.78))
    return true
  }
  const off = pianoOffset(e.code)
  if (off === null) return false
  if (e.repeat || byCode.has(e.code)) return true
  byCode.set(e.code, start(base.value + off, e.shiftKey ? 1 : 0.78))
  return true
}

function keyUp(e: KeyboardEvent): void {
  const chIdx = chordByCode.get(e.code)
  if (chIdx !== undefined) {
    chordByCode.delete(e.code)
    endChord(chIdx)
    return
  }
  const h = byCode.get(e.code)
  if (!h) return
  byCode.delete(e.code)
  end(h)
}

function releaseAll(): void {
  p.endAll()
  sp.endAll()
  cp.endAll()
  for (const h of byCode.values()) end(h)
  byCode.clear()
  for (const idx of [...activeChords.keys()]) endChord(idx)
  chordByCode.clear()
  chordClock.stop()
  for (const n of chordPulseNotes) n.release()
  chordPulseNotes.clear()
  for (const t of chordTimers) clearTimeout(t)
  chordTimers.clear()
}

let off = () => {}
onMounted(() => { off = keysApi.register({ id: 'piano', down: keyDown, up: keyUp, blur: releaseAll }) })
onBeforeUnmount(() => { off(); releaseAll() })
</script>

<style scoped>
.pn__seg { display: inline-flex; gap: 4px; }
.pn__seg .px-btn { padding: 0 8px; }
.pn__btn { padding: 0 10px; }
.oct { display: inline-flex; align-items: center; gap: 6px; }
.oct__b { width: var(--hit); padding: 0; }
.oct__v { min-width: 28px; text-align: center; color: var(--muted); }

/* ---- ONE-FINGER CHORD PADS ---- */
.pn-chords {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 6px;
  background: var(--bg-2);
}
.pn-ch {
  position: relative;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 6px;
  background: var(--bg-3);
  color: var(--ink);
  box-shadow: inset 0 0 0 2px var(--edge-dim), inset 0 -6px 0 0 color-mix(in srgb, var(--edge-dim) 45%, transparent);
}
.pn-ch.now {
  background: color-mix(in srgb, var(--cyan) 18%, var(--bg-3));
  box-shadow: inset 0 0 0 2px var(--cyan), inset 0 -6px 0 0 color-mix(in srgb, var(--cyan) 50%, transparent);
}
.pn-ch.down {
  background: var(--pink);
  color: var(--bg);
  box-shadow: inset 0 0 0 2px var(--pink), 0 0 16px color-mix(in srgb, var(--pink) 55%, transparent);
}
.pn-ch__deg { color: var(--subtle); text-transform: none; --pxt-shadow: none; }
.pn-ch.now .pn-ch__deg { color: var(--cyan); }
.pn-ch__sym { font-size: 20px; line-height: 20px; text-transform: none; }
.pn-ch.down .pn-ch__deg, .pn-ch.down .pn-ch__key { color: var(--bg); text-shadow: none; }
.pn-ch__key { position: absolute; top: 6px; left: 8px; }

@media (max-width: 640px) {
  .pn-chords { grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: repeat(2, minmax(0, 1fr)); }
}

/* ---- SMART SCALE KEYS ---- */
.pn-smart {
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  gap: 3px;
  background: var(--bg);
}
.pn-sm {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  padding-bottom: 10px;
  background: #22163f;
  color: var(--muted);
  box-shadow: inset 0 -6px 0 0 #3a2d5e;
  pointer-events: none;
}
.pn-sm.chord { background: #143949; color: var(--cyan); box-shadow: inset 0 -6px 0 0 var(--cyan); }
.pn-sm.tonic { box-shadow: inset 0 -6px 0 0 var(--gold); }
.pn-sm.chord.tonic { box-shadow: inset 0 -6px 0 0 var(--cyan), inset 0 3px 0 0 var(--gold); }
.pn-sm.down { background: var(--pink); color: var(--bg); box-shadow: inset 0 -2px 0 0 #b3006a; }
.pn-sm__dot { width: 6px; height: 6px; background: transparent; }
.pn-sm.tonic .pn-sm__dot { background: var(--gold); }
.pn-sm.chord .pn-sm__dot { background: var(--cyan); }
.pn-sm.down .pn-sm__dot { background: var(--bg); }
.pn-sm__name { text-transform: none; font-size: 16px; line-height: 16px; }
.pn-sm__code { position: absolute; top: 8px; }
.pn-sm.down .pn-sm__code { color: var(--bg); text-shadow: none; }

/* ---- CLASSIC CHROMATIC PIANO ---- */
.pn { background: var(--bg); container-type: size; }
.pn__w, .pn__b {
  position: absolute;
  top: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  padding-bottom: 8px;
  pointer-events: none;
}
.pn__w {
  bottom: 0;
  background: #d9cfee;
  box-shadow: inset -2px 0 0 0 #8f80b3, inset 0 -6px 0 0 #b4a6d6;
}
.pn__b {
  height: 60%;
  z-index: 2;
  background: #20163a;
  box-shadow: inset 2px 0 0 0 #3a2d5e, inset -2px 0 0 0 #0b0616, inset 0 -6px 0 0 #3a2d5e;
}
.pn__w.chord { background: #c3eef7; box-shadow: inset -2px 0 0 0 #8f80b3, inset 0 -6px 0 0 var(--cyan); }
.pn__b.chord { background: #1a5d70; box-shadow: inset 2px 0 0 0 var(--cyan), inset -2px 0 0 0 #0b0616, inset 0 -6px 0 0 var(--cyan); }
.pn__w.down, .pn__w.down.chord { background: var(--pink); box-shadow: inset -2px 0 0 0 #8f80b3, inset 0 -2px 0 0 #b3006a; }
.pn__b.down, .pn__b.down.chord { background: var(--pink); box-shadow: inset 0 -2px 0 0 #b3006a; }

.pn__mark { width: 6px; height: 6px; background: transparent; }
.pn__w.scale .pn__mark { background: #8f80b3; }
.pn__b.scale .pn__mark { background: #6a5a96; }
.pn__w.chord .pn__mark { background: #0b6f80; }
.pn__b.chord .pn__mark { background: var(--cyan); }
.down .pn__mark { background: var(--bg) !important; }

.pn__c { color: #6a5a96; font-size: 16px; line-height: 16px; }
.pn__w.down .pn__c { color: var(--bg); }
.pn__code { position: absolute; top: 6px; }
.pn__w .pn__code { top: calc(60% + 6px); color: #6a5a96; text-shadow: none; }
.pn__w.down .pn__code, .pn__b.down .pn__code { color: var(--bg); }

@container (max-height: 120px) {
  .pn__c { display: none; }
  .pn__w, .pn__b { padding-bottom: 4px; }
  .pn__w .pn__code { top: auto; bottom: 12px; }
}
</style>
