<template>
  <div class="inst">
    <InstrumentHeader instrument="touch">
      <div class="tc__seg tc__seg--wide" role="radiogroup" aria-label="Note lock">
        <button
          v-for="l in LOCKS"
          :key="l.id"
          type="button"
          role="radio"
          class="px-btn px-btn--dim"
          :class="{ on: lock === l.id }"
          :aria-checked="lock === l.id"
          :title="l.title"
          @click="setLock(l.id)"
        >{{ l.label }}</button>
      </div>
      <button type="button" class="px-btn px-btn--dim on tc__cycle" :title="currentLock.title" @click="cycleLock">{{ currentLock.label }}</button>

      <div class="tc__seg tc__seg--wide" role="radiogroup" aria-label="Melody groove mode">
        <button
          v-for="g in GROOVES"
          :key="g.id"
          type="button"
          role="radio"
          class="px-btn px-btn--dim"
          :class="{ on: groove === g.id }"
          :aria-checked="groove === g.id"
          :title="g.title"
          @click="setGroove(g.id)"
        >{{ g.label }}</button>
      </div>
      <button type="button" class="px-btn px-btn--dim tc__cycle" :class="{ on: groove !== 'free' }" :title="currentGroove.title" @click="cycleGroove">{{ currentGroove.label }}</button>

      <button type="button" class="px-btn px-btn--gold tc__spark" title="COMPOSE A CATCHY MELODY LINE OVER YOUR CHORDS" @click="sparkHook()">★ HOOK</button>

      <PxPop label="SCULPT" tone="gold" :width="256" title="MELODY STYLE AND VARIATIONS">
        <template #default="{ close }">
          <div class="tc__pop">
            <p class="tc__sec">STYLE</p>
            <div class="tc__styles">
              <button
                v-for="st in MELODY_STYLES"
                :key="st.id"
                type="button"
                class="px-btn px-btn--dim tc__st"
                :class="{ on: style === st.id }"
                :title="st.hint"
                @click="pickStyle(st.id); close()"
              >{{ st.name }}</button>
            </div>
            <p class="tc__sec">SCULPT MELODY</p>
            <div class="tc__sculpts">
              <button type="button" class="px-btn px-btn--gold" :disabled="!melodyTrack" @click="sculpt('vary')">VARY</button>
              <button type="button" class="px-btn px-btn--dim" :disabled="!melodyTrack" @click="sculpt('simplify')">SIMPLIFY</button>
              <button type="button" class="px-btn px-btn--dim" :disabled="!melodyTrack" @click="sculpt('spice')">SPICE</button>
              <button type="button" class="px-btn px-btn--dim" :disabled="!melodyTrack" @click="sculpt('up')">OCT +</button>
              <button type="button" class="px-btn px-btn--dim" :disabled="!melodyTrack" @click="sculpt('down')">OCT -</button>
            </div>
          </div>
        </template>
      </PxPop>

      <div class="oct" role="group" aria-label="Octave">
        <button type="button" class="px-btn px-btn--dim oct__b" title="OCTAVE DOWN [Z]" aria-label="Octave down" :disabled="octave <= 2" @click="setOctave(octave - 1)">◀</button>
        <span class="oct__v"><PxText :text="`${tonicName}${octave}`" /></span>
        <button type="button" class="px-btn px-btn--dim oct__b" title="OCTAVE UP [X]" aria-label="Octave up" :disabled="octave >= 6" @click="setOctave(octave + 1)">▶</button>
      </div>
    </InstrumentHeader>

    <div
      class="inst-surface tc"
      :style="{ '--cols': columns.length }"
      role="group"
      aria-label="Melody surface: across for pitch, up for louder"
      @pointerdown="p.down"
      @pointermove="p.move"
      @pointerup="p.up"
      @pointercancel="p.up"
      @lostpointercapture="p.up"
      @contextmenu.prevent
    >
      <div
        v-for="(c, i) in columns"
        :key="`${lock}-${i}`"
        class="tc__col"
        :class="{
          chord: c.isChord,
          tonic: c.isTonic,
          down: downCols.has(i),
          pulse: pulseMidis.has(c.midi),
        }"
      >
        <span v-if="s.labels.value && i < TOUCH_CODES.length" class="inst-key tc__key">{{ keyLabel(TOUCH_CODES[i]!) }}</span>
        <span v-if="c.isTonic" class="tc__pip" aria-hidden="true" />
        <span class="tc__name"><PxText :text="c.name" /></span>
      </div>
      <span v-for="f in [...fingers.values()]" :key="f.id" class="tc__finger" :style="{ left: `${f.x}px`, top: `${f.y}px` }" />
      <span class="tc__chord" aria-hidden="true"><PxText :text="s.chord.value.symbol" /></span>
      <span class="tc__axis">{{ grooveHint }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * MELODY (Touch): an approachable neon melody instrument where bad notes are
 * virtually impossible:
 *   - PENTA (default): 11 wide sweet-spot columns — every note sounds great!
 *   - SCALE: full 7-note mode across two octaves (chord tones lit cyan).
 *   - CHORD: dynamically tracks the sounding chord for instant arpeggios!
 *   - Groove Engine: FREE (silky glide), PULSE (beat-locked rhythm gate),
 *     ARP (chord/multi-finger arpeggiator), RIFF (syncopated melody generator
 *     steered live by your finger!).
 *   - ★ HOOK & SCULPT: compose a catchy, chord-aware call-and-response melody
 *     in one tap, then VARY / SIMPLIFY / SPICE / OCT± it effortlessly.
 * Keys: A S D F G H J K L play columns 1..9, Z / X shift octave.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { LiveNote } from '~/radio/engine/types.ts'
import type { Track } from '~/radio/engine/piece/types.ts'
import { pcName } from '~/radio/engine/theory.ts'
import { OCTAVE_DOWN, OCTAVE_UP, TOUCH_CODES, keyLabel, touchDegree } from '~/utils/keymaps.ts'
import {
  MELODY_STYLES, generateMelodyTrack, grooveStepNote, melodyColumns, varyMelodyBars,
} from '~/utils/melody.ts'
import type { MelodyGroove, MelodySculpt, MelodyStyle, ScaleLock } from '~/utils/melody.ts'
import * as E from '~/utils/edits.ts'
import { load, save } from '~/composables/storage'

const LOCKS: Array<{ id: ScaleLock; label: string; title: string }> = [
  { id: 'penta', label: 'SWEET', title: 'PENTATONIC SWEET SPOT: NO WRONG NOTES' },
  { id: 'scale', label: 'SCALE', title: 'FULL 7-NOTE SCALE' },
  { id: 'chord', label: 'CHORD', title: 'CHORD TONES ONLY (FOLLOWS EVERY CHORD)' },
]

const GROOVES: Array<{ id: MelodyGroove; label: string; title: string }> = [
  { id: 'free', label: 'GLIDE', title: 'SMOOTH FREE GLIDE' },
  { id: 'pulse', label: 'PULSE', title: 'HOLD FOR RHYTHMIC BEAT-SYNCED PULSES' },
  { id: 'arp', label: 'ARP', title: 'HOLD ONE OR MORE FINGERS FOR A MELODIC ARPEGGIO' },
  { id: 'riff', label: 'RIFF', title: 'HOLD AND SLIDE TO STEER A SYNCOPATED MELODY RIFF' },
]

const jam = useJam()
const rec = useRecorder()
const s = useSounding()
const keysApi = useKeys()

const lock = ref<ScaleLock>((['penta', 'scale', 'chord'] as const).includes(load<string>('jam.touch.lock', 'penta') as ScaleLock)
  ? (load<string>('jam.touch.lock', 'penta') as ScaleLock)
  : 'penta')
function setLock(v: ScaleLock): void {
  releaseAll()
  lock.value = v
  save('jam.touch.lock', v)
}

const groove = ref<MelodyGroove>((['free', 'pulse', 'arp', 'riff'] as const).includes(load<string>('jam.touch.groove', 'free') as MelodyGroove)
  ? (load<string>('jam.touch.groove', 'free') as MelodyGroove)
  : 'free')
function setGroove(v: MelodyGroove): void {
  releaseAll()
  groove.value = v
  save('jam.touch.groove', v)
}

const currentLock = computed(() => LOCKS.find(l => l.id === lock.value) ?? LOCKS[0]!)
const currentGroove = computed(() => GROOVES.find(g => g.id === groove.value) ?? GROOVES[0]!)
function cycleLock(): void {
  const idx = LOCKS.findIndex(l => l.id === lock.value)
  setLock(LOCKS[(idx + 1) % LOCKS.length]!.id)
}
function cycleGroove(): void {
  const idx = GROOVES.findIndex(g => g.id === groove.value)
  setGroove(GROOVES[(idx + 1) % GROOVES.length]!.id)
}

const style = ref<MelodyStyle>('hook')
const octave = ref(Math.max(2, Math.min(6, Number(load<number>('jam.touch.octave', 4)) || 4)))
function setOctave(o: number): void { octave.value = Math.max(2, Math.min(6, o)); save('jam.touch.octave', octave.value) }
const tonicName = computed(() => pcName(jam.piece.value.tonic, jam.key()))

const columns = computed(() => melodyColumns(jam.key(), s.chord.value, lock.value, octave.value))
const poolMidis = computed(() => columns.value.map(c => c.midi))

const grooveHint = computed(() => {
  if (groove.value === 'arp') return 'HOLD TO ARP · LOUD ↑'
  if (groove.value === 'riff') return 'SLIDE TO RIFF · LOUD ↑'
  if (groove.value === 'pulse') return 'HOLD TO PULSE · LOUD ↑'
  return 'LOUD ↑'
})

// ---- ★ HOOK & SCULPT melody track generator ------------------------------------------------

let hookSeed = Math.floor(Math.random() * 1e6)

const melodyTrack = computed<Track | null>(() => {
  const armed = jam.trackById(jam.armed.value)
  if (armed && !armed.kit && (armed.layer === 'lead' || armed.layer === 'arp' || armed.instrument === 'touch')) return armed
  return jam.piece.value.tracks.find(t => !t.kit && (t.layer === 'lead' || t.instrument === 'touch')) ?? null
})

function pickStyle(st: MelodyStyle): void {
  style.value = st
  sparkHook(st)
}

function sparkHook(forced?: MelodyStyle): void {
  const st = forced ?? style.value
  hookSeed = (hookSeed + 251) % 999983
  const target = rec.target('touch')
  const existing = melodyTrack.value
  const generated = generateMelodyTrack(jam.piece.value, {
    style: st,
    seed: hookSeed,
    voice: existing?.voice ?? (forced ? undefined : target.voice),
    octave: octave.value,
    name: existing?.name ?? 'Melody',
  })
  if (existing) {
    jam.transact('spark melody', (d) => {
      const t = d.tracks.find(x => x.id === existing.id)
      if (!t) return
      t.bars = generated.bars
      if (forced && generated.voice) t.voice = generated.voice
      if (t.enter > d.intensity) t.enter = d.intensity
      if (t.mute) delete t.mute
    })
    if (jam.armed.value !== existing.id) jam.arm(existing.id)
  } else {
    const { piece: next, ids } = E.addTracks(jam.piece.value, [generated])
    if (!ids.length) { jam.say('24 TRACKS IS THE MOST', 'warn'); return }
    jam.commit(next, 'spark melody')
    jam.arm(ids[0]!)
  }
  jam.say(`NEW ${st.toUpperCase()} MELODY`, 'gold')
}

function sculpt(kind: MelodySculpt): void {
  const t = melodyTrack.value
  if (!t) return
  hookSeed = (hookSeed + 97) % 999983
  const nextBars = varyMelodyBars(jam.piece.value, t.bars, kind, hookSeed)
  jam.setBars(t.id, 0, nextBars, `melody ${kind}`)
  jam.say(`MELODY ${kind.toUpperCase()}`, 'gold')
}

// ---- held fingers & live groove engine ------------------------------------------------------

interface Held {
  col: number
  midi: number
  vel: number
  note: LiveNote | null
  id: number
}

const downCols = reactive(new Map<number, number>())
const pulseMidis = reactive(new Map<number, number>())
const fingers = reactive(new Map<number, { id: number; x: number; y: number }>())
const activeInputs = new Map<number, Held>()
const pulseTimers = new Set<ReturnType<typeof setTimeout>>()
const liveGrooveNotes = new Set<LiveNote>()

function bumpCol(col: number, d: number): void {
  const c = (downCols.get(col) ?? 0) + d
  if (c > 0) downCols.set(col, c)
  else downCols.delete(col)
}

function flashMidi(midi: number, ms: number): void {
  pulseMidis.set(midi, (pulseMidis.get(midi) ?? 0) + 1)
  const tid = setTimeout(() => {
    pulseTimers.delete(tid)
    const c = (pulseMidis.get(midi) ?? 1) - 1
    if (c > 0) pulseMidis.set(midi, c)
    else pulseMidis.delete(midi)
  }, Math.max(80, ms))
  pulseTimers.add(tid)
}

const grooveClock = useGrooveClock((step, stepMs) => {
  if (groove.value === 'free' || !activeInputs.size) return
  const list = [...activeInputs.values()]
  const primary = list[list.length - 1]!
  const hit = grooveStepNote({
    mode: groove.value,
    step,
    baseMidi: primary.midi,
    baseVel: primary.vel,
    pool: poolMidis.value,
    chordSet: s.chordSet.value,
    heldMidis: list.map(x => x.midi),
  })
  if (!hit) return
  const note = rec.play('touch', { midi: hit.midi }, hit.vel)
  liveGrooveNotes.add(note)
  const dur = Math.max(45, hit.gateSteps * stepMs)
  flashMidi(hit.midi, dur)
  const tid = setTimeout(() => {
    pulseTimers.delete(tid)
    note.release()
    liveGrooveNotes.delete(note)
  }, dur)
  pulseTimers.add(tid)
})

function syncClock(): void {
  if (groove.value !== 'free' && activeInputs.size > 0) grooveClock.start()
  else grooveClock.stop()
}

function startInput(col: number, vel: number, id: number): Held {
  const safeCol = Math.max(0, Math.min(columns.value.length - 1, col))
  const midi = columns.value[safeCol]!.midi
  bumpCol(safeCol, 1)
  const note = groove.value === 'free' ? rec.play('touch', { midi }, vel) : null
  const h: Held = { col: safeCol, midi, vel, note, id }
  activeInputs.set(id, h)
  syncClock()
  return h
}

function endInput(h: Held): void {
  h.note?.release()
  bumpCol(h.col, -1)
  activeInputs.delete(h.id)
  syncClock()
}

function at(e: PointerEvent, r: DOMRect): { col: number; vel: number; x: number; y: number } {
  const x = e.clientX - r.left
  const y = e.clientY - r.top
  const n = columns.value.length
  const col = Math.max(0, Math.min(n - 1, Math.floor((x / r.width) * n)))
  const vel = 0.25 + 0.75 * (1 - Math.max(0, Math.min(1, y / r.height)))
  return { col, vel, x, y }
}

const p = usePointers<Held>({
  start(e, r) {
    const a = at(e, r)
    fingers.set(e.pointerId, { id: e.pointerId, x: a.x, y: a.y })
    return startInput(a.col, a.vel, e.pointerId)
  },
  move(e, r, h) {
    const a = at(e, r)
    fingers.set(e.pointerId, { id: e.pointerId, x: a.x, y: a.y })
    if (a.col === h.col) {
      h.vel = a.vel
      return
    }
    if (groove.value !== 'free') {
      bumpCol(h.col, -1)
      h.col = a.col
      h.midi = columns.value[a.col]!.midi
      h.vel = a.vel
      bumpCol(h.col, 1)
      return h
    }
    // Legato: start the new note first, then release the old one.
    const n = startInput(a.col, a.vel, h.id)
    h.note?.release()
    bumpCol(h.col, -1)
    return n
  },
  end(h) {
    fingers.delete(h.id)
    endInput(h)
  },
})

let kbId = -100
const byCode = new Map<string, Held>()
function keyDown(e: KeyboardEvent): boolean {
  if (e.code === OCTAVE_DOWN || e.code === OCTAVE_UP) {
    if (!e.repeat) setOctave(octave.value + (e.code === OCTAVE_UP ? 1 : -1))
    return true
  }
  const d = touchDegree(e.code)
  if (d === null || d >= columns.value.length) return false
  if (e.repeat || byCode.has(e.code)) return true
  byCode.set(e.code, startInput(d, e.shiftKey ? 1 : 0.78, kbId--))
  return true
}
function keyUp(e: KeyboardEvent): void {
  const h = byCode.get(e.code)
  if (!h) return
  byCode.delete(e.code)
  endInput(h)
}

function releaseAll(): void {
  p.endAll()
  for (const h of byCode.values()) endInput(h)
  byCode.clear()
  activeInputs.clear()
  downCols.clear()
  fingers.clear()
  grooveClock.stop()
  for (const n of liveGrooveNotes) n.release()
  liveGrooveNotes.clear()
  for (const tid of pulseTimers) clearTimeout(tid)
  pulseTimers.clear()
  pulseMidis.clear()
}

let off = () => {}
onMounted(() => { off = keysApi.register({ id: 'touch', down: keyDown, up: keyUp, blur: releaseAll }) })
onBeforeUnmount(() => { off(); releaseAll() })
</script>

<style scoped>
.tc__seg { display: inline-flex; gap: 3px; }
.tc__seg .px-btn { padding: 0 7px; }
.tc__cycle { display: none; padding: 0 8px; }
.tc__spark { padding: 0 8px; }
.oct { display: inline-flex; align-items: center; gap: 3px; }
.oct__b { width: 34px; padding: 0; }
.oct__v { min-width: 32px; text-align: center; color: var(--muted); text-transform: none; }

@media (max-width: 700px) {
  .tc__seg--wide { display: none; }
  .tc__cycle { display: inline-flex; align-items: center; }
}

.tc__pop { display: grid; gap: 8px; }
.tc__sec { margin: 2px 0 0; color: var(--subtle); }
.tc__styles, .tc__sculpts { display: flex; flex-wrap: wrap; gap: 6px; }
.tc__st { flex: 1 0 70px; padding: 0 8px; }

.tc {
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  background:
    linear-gradient(to bottom, color-mix(in srgb, var(--pink) 11%, transparent), transparent 72%),
    var(--bg);
}
.tc__col {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  gap: 5px;
  padding-bottom: 8px;
  box-shadow: inset -1px 0 0 0 #2a1d4a;
  pointer-events: none;
}
.tc__col.chord { background: color-mix(in srgb, var(--cyan) 14%, transparent); }
.tc__col.tonic { box-shadow: inset -1px 0 0 0 #2a1d4a, inset 0 -4px 0 0 var(--gold); }
.tc__col.chord.tonic { box-shadow: inset -1px 0 0 0 #2a1d4a, inset 0 -4px 0 0 var(--cyan); }
.tc__col.down { background: color-mix(in srgb, var(--pink) 34%, transparent); }
.tc__col.pulse { background: color-mix(in srgb, var(--gold) 32%, transparent); box-shadow: inset 0 0 0 2px var(--gold); }
.tc__name { color: var(--subtle); text-transform: none; font-size: 16px; line-height: 16px; }
.tc__col.chord .tc__name { color: var(--cyan); }
.tc__col.tonic .tc__name { color: var(--gold); }
.tc__col.down .tc__name, .tc__col.pulse .tc__name { color: var(--ink); }
.tc__pip { width: 6px; height: 6px; background: var(--gold); }
.tc__col.down .tc__pip { background: var(--ink); }
.tc__key { position: absolute; bottom: 34px; }
.tc__finger {
  position: absolute;
  width: 20px;
  height: 20px;
  margin: -10px 0 0 -10px;
  background: var(--pink);
  box-shadow: 0 0 14px var(--pink);
  pointer-events: none;
}
.tc__chord {
  position: absolute;
  left: 12px;
  top: 8px;
  font-size: 24px;
  line-height: 24px;
  color: var(--cyan);
  text-shadow: 2px 2px 0 var(--bg);
  text-transform: none;
  opacity: 0.75;
  pointer-events: none;
}
.tc__axis { position: absolute; top: 8px; right: 10px; color: var(--subtle); pointer-events: none; opacity: 0.75; }
</style>
