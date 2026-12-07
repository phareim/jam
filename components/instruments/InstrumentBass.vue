<template>
  <div class="inst">
    <InstrumentHeader instrument="bass">
      <div class="bs__seg" role="radiogroup" aria-label="Bass mode">
        <button type="button" role="radio" class="px-btn px-btn--dim" :class="{ on: mode === 'groove' }" :aria-checked="mode === 'groove'" title="CHORD-SMART BASS PADS AND AUTO GROOVE" @click="setMode('groove')">GROOVE</button>
        <button type="button" role="radio" class="px-btn px-btn--dim" :class="{ on: mode === 'frets' }" :aria-checked="mode === 'frets'" title="4-STRING FRETBOARD" @click="setMode('frets')">FRETS</button>
      </div>

      <template v-if="mode === 'groove'">
        <div class="bs__seg" role="radiogroup" aria-label="Bass rhythm">
          <button
            v-for="g in GROOVES"
            :key="g.id"
            type="button"
            role="radio"
            class="px-btn px-btn--dim"
            :class="{ on: groove === g.id }"
            :aria-checked="groove === g.id"
            :title="g.title"
            @click="groove = g.id"
          >{{ g.label }}</button>
        </div>

        <button type="button" class="px-btn px-btn--gold bs__btn" title="GENERATE A KICK-LOCKED BASSLINE OVER YOUR CHORDS" @click="sparkBass()">★ LINE</button>

        <PxPop label="STYLE" tone="gold" :width="210" title="BASSLINE STYLE">
          <template #default="{ close }">
            <div class="bs__styles">
              <button
                v-for="st in BASS_STYLES"
                :key="st.id"
                type="button"
                class="px-btn px-btn--dim"
                :class="{ on: style === st.id }"
                @click="style = st.id; sparkBass(st.id); close()"
              >{{ st.name }}</button>
            </div>
          </template>
        </PxPop>
      </template>

      <template v-else>
        <div class="pos" role="group" aria-label="Fret position">
          <button type="button" class="px-btn px-btn--dim pos__b" title="TOWARD THE NUT" aria-label="Toward the nut" :disabled="first <= 0" @click="move(-1)">◀</button>
          <span class="pos__v">FR {{ first }}</span>
          <button type="button" class="px-btn px-btn--dim pos__b" title="UP THE NECK" aria-label="Up the neck" :disabled="first + count > MAX_FRET" @click="move(1)">▶</button>
        </div>
        <span v-if="labels" class="inst-key pos__keys" title="THE COMPUTER KEYS PLAY FROM THIS C [Z / X]">KEYS C{{ octave }}</span>
      </template>
    </InstrumentHeader>

    <!-- CHORD-SMART BASS PADS -->
    <div
      v-if="mode === 'groove'"
      class="inst-surface bs__pads"
      role="group"
      aria-label="Chord-smart bass pads"
      @pointerdown="gp.down"
      @pointerup="gp.up"
      @pointercancel="gp.up"
      @lostpointercapture="gp.up"
      @contextmenu.prevent
    >
      <div
        v-for="(pad, i) in pads"
        :key="pad.id"
        class="bs__pad"
        :class="[`bs__pad--${pad.accent}`, { down: activePads.has(i), pulse: pulseMidi === pad.midi }]"
        :data-idx="i"
      >
        <span class="bs__role">{{ pad.role }}</span>
        <span class="bs__note"><PxText :text="pad.name" /></span>
        <span v-if="labels" class="inst-key bs__key">{{ keyLabel(BASS_KEYS[i]!) }}</span>
      </div>
      <span class="bs__chord" aria-hidden="true"><PxText :text="s.chord.value.symbol" /></span>
    </div>

    <!-- CLASSIC 4-STRING FRETBOARD -->
    <Fretboard v-else ref="board" instrument="bass" :tuning="BASS_TUNING" :first="first" :lit="lit" @count="count = $event" />
  </div>
</template>

<script setup lang="ts">
/**
 * BASS, two ways:
 *   GROOVE  Eight chord-smart bass pads (ROOT, 5TH, OCT, 3RD, LOW 5, 7TH, 2ND,
 *           WALK) that follow every chord change + hold-to-groove rhythm
 *           (FREE, 8TH, OCT, FUNK) + ★ LINE kick-locked bassline generator!
 *   FRETS   Four-string fretboard E1 A1 D2 G2 with piano keyboard shortcuts.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { LiveNote } from '~/radio/engine/types.ts'
import type { Track } from '~/radio/engine/piece/types.ts'
import { BASS_TUNING, MAX_FRET } from '~/utils/voicings.ts'
import { OCTAVE_DOWN, OCTAVE_UP, keyLabel, pianoOffset } from '~/utils/keymaps.ts'
import { BASS_STYLES, bassGrooveStep, bassPadsForChord, generateBassTrack } from '~/utils/bassline.ts'
import type { BassGrooveMode, BassStyle } from '~/utils/bassline.ts'
import * as E from '~/utils/edits.ts'
import { load, save } from '~/composables/storage'

const BASS_KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK'] as const

const GROOVES: Array<{ id: BassGrooveMode; label: string; title: string }> = [
  { id: 'free', label: 'HOLD', title: 'SUSTAINED BASS NOTES' },
  { id: '8th', label: '8TH', title: 'HOLD FOR PUMPING 8TH-NOTE SYNTH BASS' },
  { id: 'oct', label: 'OCT', title: 'HOLD FOR DISCO / ELECTRO OCTAVE BOUNCE' },
  { id: 'funk', label: 'FUNK', title: 'HOLD FOR SYNCOPATED FUNK BASSLINE' },
]

const jam = useJam()
const rec = useRecorder()
const s = useSounding()
const keysApi = useKeys()
const labels = keysApi.keyboardUsed

const mode = ref<'groove' | 'frets'>(load<string>('jam.bass.mode', 'groove') === 'frets' ? 'frets' : 'groove')
function setMode(m: 'groove' | 'frets'): void {
  releaseAll()
  mode.value = m
  save('jam.bass.mode', m)
}

const groove = ref<BassGrooveMode>('free')
const style = ref<BassStyle>('funk')
const first = ref(0)
const count = ref(7)
const octave = ref(2)
const board = ref<{ releaseAll(): void } | null>(null)

function move(d: number): void {
  first.value = Math.max(0, Math.min(MAX_FRET + 1 - count.value, first.value + d))
}

const pads = computed(() => bassPadsForChord(s.chord.value, jam.key(), octave.value))

// ---- ★ LINE kick-locked bassline generator --------------------------------------------------

let bassSeed = Math.floor(Math.random() * 1e6)

const bassTrack = computed<Track | null>(() => {
  const armed = jam.trackById(jam.armed.value)
  if (armed && !armed.kit && armed.layer === 'bass') return armed
  return jam.piece.value.tracks.find(t => !t.kit && t.layer === 'bass') ?? null
})

function sparkBass(forced?: BassStyle): void {
  const st = forced ?? style.value
  bassSeed = (bassSeed + 193) % 999983
  const existing = bassTrack.value
  const target = rec.target('bass')
  const generated = generateBassTrack(jam.piece.value, {
    style: st,
    seed: bassSeed,
    voice: existing?.voice ?? (forced ? undefined : target.voice),
    lockToKick: true,
    name: existing?.name ?? 'Bass',
  })
  if (existing) {
    jam.transact('spark bass', (d) => {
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
    jam.commit(next, 'spark bass')
    jam.arm(ids[0]!)
  }
  jam.say(`KICK-LOCKED ${st.toUpperCase()} BASS`, 'gold')
}

// ---- GROOVE pads & live bass clock ---------------------------------------------------------

interface ActivePad { idx: number; midi: number; vel: number; note: LiveNote | null }
const activePads = reactive(new Map<number, ActivePad>())
const pulseMidi = ref(-1)
const grooveNotes = new Set<LiveNote>()
const grooveTimers = new Set<ReturnType<typeof setTimeout>>()

const bassClock = useGrooveClock((step, stepMs) => {
  if (groove.value === 'free' || !activePads.size) return
  const list = [...activePads.values()]
  const active = list[list.length - 1]!
  // Re-read the pad's live chord-aware MIDI so holding ROOT automatically follows chord changes!
  const curMidi = pads.value[active.idx]?.midi ?? active.midi
  const hit = bassGrooveStep(groove.value, step, curMidi, active.vel)
  if (!hit) return
  const n = rec.play('bass', { midi: hit.midi }, hit.vel)
  grooveNotes.add(n)
  pulseMidi.value = hit.midi
  const dur = Math.max(50, hit.gateSteps * stepMs)
  const tid = setTimeout(() => {
    grooveTimers.delete(tid)
    n.release()
    grooveNotes.delete(n)
    if (pulseMidi.value === hit.midi) pulseMidi.value = -1
  }, dur)
  grooveTimers.add(tid)
})

function startPad(idx: number, vel: number): number {
  const pad = pads.value[idx]
  if (!pad) return -1
  const note = groove.value === 'free' ? rec.play('bass', { midi: pad.midi }, vel) : null
  activePads.set(idx, { idx, midi: pad.midi, vel, note })
  if (groove.value !== 'free') bassClock.start()
  return idx
}

function endPad(idx: number): void {
  const cur = activePads.get(idx)
  if (!cur) return
  cur.note?.release()
  activePads.delete(idx)
  if (!activePads.size) bassClock.stop()
}

const gp = usePointers<number>({
  start(e) {
    const el = (e.target as HTMLElement).closest<HTMLElement>('.bs__pad')
    if (!el) return null
    const idx = Number(el.dataset.idx)
    if (!Number.isFinite(idx)) return null
    return startPad(idx, 0.85)
  },
  end(idx) { if (idx >= 0) endPad(idx) },
})

// ---- FRETS keyboard support ----------------------------------------------------------------

const byCode = reactive(new Map<string, { midi: number; note: LiveNote }>())
const padByCode = new Map<string, number>()
const lit = computed(() => [...byCode.values()].map(h => h.midi))

function keyDown(e: KeyboardEvent): boolean {
  if (mode.value === 'groove') {
    const idx = (BASS_KEYS as readonly string[]).indexOf(e.code)
    if (idx < 0 || idx >= pads.value.length) return false
    if (e.repeat || padByCode.has(e.code)) return true
    padByCode.set(e.code, startPad(idx, e.shiftKey ? 1 : 0.85))
    return true
  }
  if (e.code === OCTAVE_DOWN || e.code === OCTAVE_UP) {
    if (!e.repeat) octave.value = Math.max(0, Math.min(3, octave.value + (e.code === OCTAVE_UP ? 1 : -1)))
    return true
  }
  const off = pianoOffset(e.code)
  if (off === null) return false
  if (e.repeat || byCode.has(e.code)) return true
  const midi = (octave.value + 1) * 12 + off
  byCode.set(e.code, { midi, note: rec.play('bass', { midi }, e.shiftKey ? 1 : 0.8) })
  return true
}
function keyUp(e: KeyboardEvent): void {
  const pi = padByCode.get(e.code)
  if (pi !== undefined) {
    padByCode.delete(e.code)
    endPad(pi)
    return
  }
  const h = byCode.get(e.code)
  if (!h) return
  byCode.delete(e.code)
  h.note.release()
}

function releaseAll(): void {
  gp.endAll()
  board.value?.releaseAll()
  for (const h of byCode.values()) h.note.release()
  byCode.clear()
  for (const idx of [...activePads.keys()]) endPad(idx)
  padByCode.clear()
  bassClock.stop()
  for (const n of grooveNotes) n.release()
  grooveNotes.clear()
  for (const t of grooveTimers) clearTimeout(t)
  grooveTimers.clear()
  pulseMidi.value = -1
}

let off = () => {}
onMounted(() => { off = keysApi.register({ id: 'bass', down: keyDown, up: keyUp, blur: releaseAll }) })
onBeforeUnmount(() => { off(); releaseAll() })
</script>

<style scoped>
.bs__seg { display: inline-flex; gap: 4px; }
.bs__seg .px-btn { padding: 0 8px; }
.bs__btn { padding: 0 10px; }
.bs__styles { display: flex; flex-wrap: wrap; gap: 6px; }
.bs__styles .px-btn { flex: 1 0 78px; padding: 0 8px; }

.pos { display: inline-flex; align-items: center; gap: 6px; }
.pos__b { width: var(--hit); padding: 0; }
.pos__v { min-width: 44px; text-align: center; color: var(--muted); }
.pos__keys { white-space: nowrap; }

.bs__pads {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 6px;
  background: var(--bg-2);
}
.bs__pad {
  --pc: var(--edge-dim);
  position: relative;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 4px;
  background: var(--bg-3);
  color: var(--ink);
  box-shadow: inset 0 0 0 2px var(--pc), inset 0 -6px 0 0 color-mix(in srgb, var(--pc) 45%, transparent);
}
.bs__pad--root { --pc: var(--cyan); }
.bs__pad--chord { --pc: #6a5a96; }
.bs__pad--walk { --pc: #4a3d88; }
.bs__pad.down, .bs__pad.pulse {
  background: var(--pink);
  color: var(--bg);
  box-shadow: inset 0 0 0 2px var(--pink), 0 0 14px color-mix(in srgb, var(--pink) 55%, transparent);
}
.bs__role { color: var(--muted); }
.bs__pad--root .bs__role { color: var(--cyan); }
.bs__note { font-size: 20px; line-height: 20px; text-transform: none; }
.bs__pad.down .bs__role, .bs__pad.pulse .bs__role, .bs__pad.down .bs__key { color: var(--bg); text-shadow: none; }
.bs__key { position: absolute; top: 6px; left: 8px; }
.bs__chord {
  position: absolute;
  right: 10px;
  top: 6px;
  color: var(--cyan);
  text-transform: none;
  opacity: 0.7;
  pointer-events: none;
}
</style>
