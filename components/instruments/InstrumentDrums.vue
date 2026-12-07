<template>
  <div class="inst">
    <InstrumentHeader instrument="drums">
      <div class="dr__seg" role="radiogroup" aria-label="Beat mode">
        <button type="button" role="radio" class="px-btn px-btn--dim" :class="{ on: mode === 'seq' }" :aria-checked="mode === 'seq'" @click="setMode('seq')">SEQ</button>
        <button type="button" role="radio" class="px-btn px-btn--dim" :class="{ on: mode === 'pads' }" :aria-checked="mode === 'pads'" @click="setMode('pads')">PADS</button>
      </div>

      <template v-if="mode === 'seq'">
        <PxPop label="GROOVE" tone="cyan" :width="268" title="INSTANT BEAT RECIPES">
          <template #default="{ close }">
            <div class="dr__recipes">
              <button
                v-for="r in BEAT_RECIPES"
                :key="r.id"
                type="button"
                class="dr__recipe"
                :class="{ on: lastRecipe === r.id }"
                @click="applyRecipe(r); close()"
              >
                <span class="dr__rname">{{ r.name }}</span>
                <span class="dr__rtag">{{ r.tag }}</span>
              </button>
            </div>
          </template>
        </PxPop>
        <button type="button" class="px-btn px-btn--gold dr__btn" title="GROOVY BEAT VARIATION (KEEPS THE POCKET)" @click="spiceBeat">★ SPICE</button>
        <button type="button" class="px-btn px-btn--dim dr__btn" :class="{ on: autoFill }" :aria-pressed="autoFill" title="AUTO TURNAROUND FILL ON BAR 8" @click="toggleAutoFill">FILL</button>
        <button type="button" class="px-btn px-btn--dim dr__btn" :class="{ on: scope === 'bar' }" :title="scope === 'phrase' ? 'EDITS APPLY TO THE WHOLE PHRASE (TAP FOR THIS BAR ONLY)' : `EDITING BAR ${editBar + 1} ONLY (TAP FOR WHOLE PHRASE)`" @click="scope = scope === 'phrase' ? 'bar' : 'phrase'">
          {{ scope === 'phrase' ? 'PHRASE' : `BAR ${editBar + 1}` }}
        </button>
        <PxPop label="OPT" tone="dim" :width="230" title="PAINT LEVEL, 12 ROWS, CLEAR">
          <template #default="{ close }">
            <div class="dr__opts">
              <div class="dr__optrow">
                <span class="px-label">TAP</span>
                <div class="dr__seg">
                  <button type="button" class="px-btn px-btn--dim" :class="{ on: brush === 'x' }" @click="brush = 'x'">HIT</button>
                  <button type="button" class="px-btn px-btn--dim" :class="{ on: brush === 'X' }" @click="brush = 'X'">HARD</button>
                  <button type="button" class="px-btn px-btn--dim" :class="{ on: brush === 'g' }" @click="brush = 'g'">GHOST</button>
                </div>
              </div>
              <button type="button" class="px-btn px-btn--dim" :class="{ on: showMore }" @click="showMore = !showMore; close()">{{ showMore ? 'SHOW 6 CORE ROWS' : 'SHOW ALL 12 ROWS' }}</button>
              <button type="button" class="px-btn px-btn--dim" @click="clearBeat(); close()">CLEAR BEAT</button>
            </div>
          </template>
        </PxPop>
      </template>

      <template v-else>
        <div class="dr__seg" role="radiogroup" aria-label="Pad note repeat">
          <button
            v-for="r in ROLLS"
            :key="r.id"
            type="button"
            role="radio"
            class="px-btn px-btn--dim"
            :class="{ on: roll === r.id }"
            :aria-checked="roll === r.id"
            :title="r.title"
            @click="roll = r.id"
          >{{ r.label }}</button>
        </div>
      </template>
    </InstrumentHeader>

    <!-- LIVE 16-STEP BEAT SEQUENCER -->
    <div
      v-if="mode === 'seq'"
      ref="seqEl"
      class="inst-surface seq"
      :class="{ 'seq--more': showMore }"
      :style="{ '--cols': visibleSteps.length }"
      role="grid"
      aria-label="16-step beat sequencer"
      @pointerdown="seqDown"
      @pointermove="seqMove"
      @pointerup="seqUp"
      @pointercancel="seqUp"
      @contextmenu.prevent
    >
      <div class="seq__hdr">
        <button
          v-if="narrow"
          type="button"
          class="seq__half"
          title="SWITCH BETWEEN STEPS 1-8 AND 9-16"
          @pointerdown.stop
          @click="half = half === 0 ? 1 : 0"
        >{{ half === 0 ? '1-8' : '9-16' }}</button>
        <span v-else class="seq__corner">{{ activeTrack ? activeTrack.name.toUpperCase().slice(0, 6) : 'BEATS' }}</span>
        <span
          v-for="s in visibleSteps"
          :key="`h${s}`"
          class="seq__num"
          :class="{ beat: s % 4 === 0, now: liveStep === s }"
        >{{ s % 4 === 0 ? Math.floor(s / 4) + 1 : '·' }}</span>
      </div>
      <div class="seq__rows">
        <div v-for="lane in lanes" :key="lane.hit" class="seq__row" :class="`seq__row--${lane.tone}`">
          <button
            type="button"
            class="seq__lab"
            :class="{ lit: laneFlash[lane.hit] }"
            :title="`HEAR ${lane.name}`"
            @pointerdown.stop="auditionLane(lane.hit)"
          >
            <span class="seq__lname">{{ lane.name }}</span>
            <span class="seq__lshort">{{ lane.short }}</span>
          </button>
          <div
            v-for="s in visibleSteps"
            :key="s"
            class="seq__cell"
            :class="[
              `v-${stepClass(lane.hit, s)}`,
              { grp: Math.floor(s / 4) % 2 === 1, beat: s % 4 === 0, now: liveStep === s },
            ]"
            :data-hit="lane.hit"
            :data-step="s"
            role="gridcell"
            :aria-label="`${lane.name} step ${s + 1}`"
          >
            <span class="seq__pip" />
          </div>
        </div>
      </div>
    </div>

    <!-- 12 LIVE DRUM PADS (+ NOTE REPEAT ROLL!) -->
    <div
      v-else
      class="inst-surface dr"
      role="group"
      aria-label="Drum pads"
      @pointerdown="p.down"
      @pointerup="p.up"
      @pointercancel="p.up"
      @lostpointercapture="p.up"
      @contextmenu.prevent
    >
      <div
        v-for="(pad, i) in DRUM_PADS"
        :key="pad.hit"
        class="dr__pad"
        :class="[`dr__pad--${group(pad.hit)}`, { hit: flash[i]! > 0 }]"
        :style="{ '--n': flash[i] }"
      >
        <span class="dr__name">{{ pad.name }}</span>
        <span v-if="labels" class="inst-key dr__key">{{ keyLabel(pad.code) }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * BEATS (Drums): two effortless ways to make beats that slap:
 *   SEQ   Live 16-step beat machine right in the dock! Tap or drag-paint steps,
 *         pick from 8 instant groove recipes (SYNTH, HOUSE, BOOM BAP, LO-FI,
 *         BREAK, AFRO, TRAP, 8-BIT), click ★ SPICE for pocket-preserving beat
 *         mutations, and let FILL automatically craft bar-4 variations and
 *         bar-8 turnaround fills across the whole phrase.
 *   PADS  Twelve expressive pads (QWER/ASDF/ZXCV) plus live NOTE REPEAT / ROLL
 *         (1/8, 1/16, 1/16T) synced to the beat so holding HAT or SNARE plays
 *         tight rhythmic rolls.
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import type { DrumHit, LiveNote } from '~/radio/engine/types.ts'
import type { Track } from '~/radio/engine/piece/types.ts'
import { DRUM_PADS, drumPadFor, keyLabel } from '~/utils/keymaps.ts'
import {
  BEAT_RECIPES, CORE_LANES, EXTRA_LANES, buildBeatPhrase, cycleDrumStep,
  getDrumStep, mutateBeat, parseGrooveSafe, setDrumStep,
} from '~/utils/beats.ts'
import type { BeatRecipe, StepChar } from '~/utils/beats.ts'
import { load, save } from '~/composables/storage'

const jam = useJam()
const rec = useRecorder()
const keysApi = useKeys()
const labels = keysApi.keyboardUsed

const mode = ref<'seq' | 'pads'>(load<string>('jam.drums.mode', 'seq') === 'pads' ? 'pads' : 'seq')
function setMode(m: 'seq' | 'pads'): void {
  releaseAll()
  mode.value = m
  save('jam.drums.mode', m)
}

const autoFill = ref(load<boolean>('jam.drums.fill', true) !== false)
function toggleAutoFill(): void {
  autoFill.value = !autoFill.value
  save('jam.drums.fill', autoFill.value)
  if (scope.value === 'phrase' && activeTrack.value) {
    writePhrase(baseBar.value, 'beat fill')
  }
}

const scope = ref<'phrase' | 'bar'>('phrase')
const showMore = ref(false)
const brush = ref<'x' | 'X' | 'g'>('x')
const brushLabel = computed(() => (brush.value === 'X' ? 'HARD' : brush.value === 'g' ? 'GHOST' : 'HIT'))
function cycleBrush(): void {
  brush.value = brush.value === 'x' ? 'X' : brush.value === 'X' ? 'g' : 'x'
}

const lastRecipe = ref('')
let spiceSeed = Math.floor(Math.random() * 1e6)

const lanes = computed(() => (showMore.value ? [...CORE_LANES, ...EXTRA_LANES] : [...CORE_LANES]))

// Narrow screen: 8 steps per page so every step button stays thumb-friendly.
const narrow = ref(false)
const half = ref<0 | 1>(0)
let mq: MediaQueryList | null = null
const onMq = () => { narrow.value = !!mq?.matches }

const visibleSteps = computed(() => {
  const all = Array.from({ length: 16 }, (_, i) => i)
  return narrow.value ? all.slice(half.value * 8, half.value * 8 + 8) : all
})

/** Active drum track: the armed drum track, else the first kit track in the piece. */
const activeTrack = computed<Track | null>(() => {
  const t = jam.trackById(jam.armed.value)
  if (t?.kit) return t
  return jam.piece.value.tracks.find(x => !!x.kit) ?? null
})

/** Which bar we display and edit in SEQ mode. */
const editBar = computed(() => {
  if (scope.value === 'bar') {
    if (jam.selection.value) return jam.selection.value.from
    if (jam.playing.value && jam.position.bar >= 0) return jam.position.bar
    return jam.cursor.value
  }
  // Phrase mode edits the opening bar of the active phrase.
  const b = jam.playing.value && jam.position.bar >= 0 ? jam.position.bar : jam.cursor.value
  return Math.floor(b / 8) * 8
})

const baseBar = computed(() => activeTrack.value?.bars[editBar.value] ?? '')
const parsedGroove = computed(() => parseGrooveSafe(baseBar.value))
const liveStep = computed(() => (jam.playing.value && jam.position.bar >= 0 ? Math.floor(jam.position.step) % 16 : -1))

function stepClass(hit: DrumHit, s: number): string {
  const c = parsedGroove.value[hit]?.[s] ?? '.'
  return c === 'X' ? 'xx' : c === 'x' ? 'x' : c === 'g' ? 'g' : c === '-' ? 'hold' : 'off'
}

function ensureDrumTrack(kit?: BeatRecipe['kit']): Track | null {
  const cur = activeTrack.value
  if (cur) {
    if (kit && cur.kit !== kit) jam.updateTrack(cur.id, { kit })
    if (jam.armed.value !== cur.id) jam.arm(cur.id)
    return jam.trackById(cur.id) ?? cur
  }
  const target = rec.target('drums')
  const id = jam.addTrack({
    name: 'Beats',
    instrument: 'drums',
    layer: 'drums',
    kit: kit ?? target.kit ?? 'kit.synthwave',
    source: 'written',
    enter: 0,
  })
  if (!id) return null
  jam.arm(id)
  return jam.trackById(id) ?? null
}

function writePhrase(barStr: string, label: string, merge?: string, extra?: { varyBar?: string; fillBar?: string }): void {
  const t = ensureDrumTrack()
  if (!t) return
  if (scope.value === 'bar') {
    jam.transact(label, (d) => {
      const dt = d.tracks.find(x => x.id === t.id)
      if (dt) dt.bars[editBar.value] = barStr
    }, merge)
    return
  }
  const phraseIdx = Math.floor(editBar.value / 8)
  const phraseBars = buildBeatPhrase(barStr, 1, {
    fill: autoFill.value,
    vary: autoFill.value,
    varyBar: extra?.varyBar,
    fillBar: extra?.fillBar,
    seed: spiceSeed,
  })
  jam.transact(label, (d) => {
    const dt = d.tracks.find(x => x.id === t.id)
    if (!dt) return
    const start = phraseIdx * 8
    for (let i = 0; i < 8 && start + i < dt.bars.length; i++) {
      dt.bars[start + i] = phraseBars[i]!
    }
    if (dt.enter > d.intensity) dt.enter = d.intensity
    if (dt.mute) delete dt.mute
  }, merge)
}

function applyRecipe(r: BeatRecipe): void {
  lastRecipe.value = r.id
  spiceSeed++
  const t = ensureDrumTrack(r.kit)
  if (!t) return
  writePhrase(r.bar, `beat ${r.name.toLowerCase()}`, undefined, { varyBar: r.barB, fillBar: r.fill })
  jam.say(`${r.name} BEAT`, 'info')
}

function spiceBeat(): void {
  spiceSeed = (spiceSeed + 137) % 999983
  const next = mutateBeat(baseBar.value, spiceSeed)
  writePhrase(next, 'spice beat')
  jam.say('SPICED BEAT', 'gold')
}

function clearBeat(): void {
  if (!activeTrack.value) return
  writePhrase('', 'clear beat')
}

// ---- lane audition & visual flash -----------------------------------------------------------

const laneFlash = reactive<Record<string, boolean>>({})
const laneTimers = new Map<string, ReturnType<typeof setTimeout>>()

function auditionLane(hit: DrumHit, vel = 0.85): void {
  const t = rec.target('drums')
  jam.live(t.layer, { kit: activeTrack.value?.kit ?? t.kit ?? 'kit.synthwave', hit }, vel)
  laneFlash[hit] = true
  const old = laneTimers.get(hit)
  if (old) clearTimeout(old)
  laneTimers.set(hit, setTimeout(() => { laneFlash[hit] = false }, 120))
}

// ---- sequencer drag-paint pointer handling --------------------------------------------------

const seqEl = ref<HTMLElement | null>(null)
let paint: { id: number; hit: DrumHit; val: StepChar; lastStep: number } | null = null

function cellFromPoint(x: number, y: number): { hit: DrumHit; step: number } | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.seq__cell')
  if (!el || !seqEl.value?.contains(el)) return null
  const hit = el.dataset.hit as DrumHit | undefined
  const step = Number(el.dataset.step)
  if (!hit || !Number.isFinite(step)) return null
  return { hit, step }
}

function seqDown(e: PointerEvent): void {
  const cell = (e.target as HTMLElement).closest<HTMLElement>('.seq__cell')
  if (!cell) return
  const hit = cell.dataset.hit as DrumHit
  const step = Number(cell.dataset.step)
  e.preventDefault()

  // Right-click or Shift+click cycles . -> x -> X -> g -> .
  if (e.button === 2 || e.shiftKey) {
    const next = cycleDrumStep(baseBar.value, hit, step)
    const ch = getDrumStep(next, hit, step)
    if (ch !== '.') auditionLane(hit, ch === 'X' ? 1 : ch === 'g' ? 0.38 : 0.78)
    writePhrase(next, 'beat step', `beat:${hit}`)
    return
  }
  if (e.button !== 0) return

  const cur = getDrumStep(baseBar.value, hit, step)
  const targetVal: StepChar = cur === '.' ? brush.value : cur === brush.value ? '.' : brush.value
  paint = { id: e.pointerId, hit, val: targetVal, lastStep: step }
  try { seqEl.value?.setPointerCapture(e.pointerId) } catch { /* not capturable */ }
  const next = setDrumStep(baseBar.value, hit, step, targetVal)
  if (targetVal !== '.') auditionLane(hit, targetVal === 'X' ? 1 : targetVal === 'g' ? 0.38 : 0.78)
  writePhrase(next, 'beat step', `beat:${hit}`)
}

function seqMove(e: PointerEvent): void {
  if (!paint || e.pointerId !== paint.id) return
  const c = cellFromPoint(e.clientX, e.clientY)
  if (!c || c.hit !== paint.hit || c.step === paint.lastStep) return
  paint.lastStep = c.step
  const next = setDrumStep(baseBar.value, paint.hit, c.step, paint.val)
  if (paint.val !== '.') auditionLane(paint.hit, paint.val === 'X' ? 0.95 : paint.val === 'g' ? 0.35 : 0.72)
  writePhrase(next, 'beat step', `beat:${paint.hit}`)
}

function seqUp(e: PointerEvent): void {
  if (paint && e.pointerId === paint.id) paint = null
}

// ---- PADS mode + NOTE REPEAT (ROLL) ---------------------------------------------------------

type RollMode = 'off' | '8' | '16' | '16t'
const ROLLS: Array<{ id: RollMode; label: string; title: string }> = [
  { id: 'off', label: 'HIT', title: 'ONE HIT PER TAP' },
  { id: '8', label: 'ROLL 1/8', title: 'HOLD A PAD FOR 1/8 NOTE ROLLS' },
  { id: '16', label: 'ROLL 1/16', title: 'HOLD A PAD FOR 1/16 NOTE ROLLS' },
  { id: '16t', label: '1/16T', title: 'HOLD A PAD FOR TRIPLET ROLLS' },
]
const roll = ref<RollMode>('off')

const flash = reactive<number[]>(DRUM_PADS.map(() => 0))
const timers: Array<ReturnType<typeof setTimeout> | null> = DRUM_PADS.map(() => null)
const heldPads = new Map<number, { idx: number; vel: number }>()

function group(h: DrumHit): string {
  if (h === 'k' || h === 's' || h === 'c') return 'core'
  if (h === 'h' || h === 'o' || h === 'r' || h === 'x') return 'metal'
  if (h === 'z') return 'fx'
  return 'skin'
}

interface Held { note: LiveNote; padKey: number }
function triggerPad(i: number, vel: number): LiveNote {
  const pad = DRUM_PADS[i]!
  const note = rec.play('drums', { hit: pad.hit }, vel)
  flash[i] = (flash[i] ?? 0) + 1
  if (timers[i]) clearTimeout(timers[i]!)
  timers[i] = setTimeout(() => { flash[i] = 0; timers[i] = null }, 130)
  return note
}

const rollClock = useGrooveClock(
  (step) => {
    if (roll.value === 'off' || !heldPads.size) return
    const velAccent = step % 4 === 0 ? 1 : step % 2 === 0 ? 0.85 : 0.7
    for (const hp of heldPads.values()) {
      const n = triggerPad(hp.idx, Math.min(1, hp.vel * velAccent))
      setTimeout(() => n.release(), 40)
    }
  },
  {
    subdiv: () => (roll.value === '8' ? 0.5 : roll.value === '16t' ? 1.5 : 1),
    immediate: false,
  },
)

function syncRollClock(): void {
  if (roll.value !== 'off' && heldPads.size > 0) rollClock.start()
  else rollClock.stop()
}

let padSeq = 1
const p = usePointers<Held>({
  start(e, r) {
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    const col = Math.max(0, Math.min(3, Math.floor((x / r.width) * 4)))
    const row = Math.max(0, Math.min(2, Math.floor((y / r.height) * 3)))
    const cx = ((x / r.width) * 4 - col - 0.5) * 2
    const cy = ((y / r.height) * 3 - row - 0.5) * 2
    const d = Math.min(1, Math.hypot(cx, cy) / Math.SQRT2)
    const idx = row * 4 + col
    const vel = 1 - 0.6 * d
    const padKey = padSeq++
    const note = triggerPad(idx, vel)
    if (roll.value !== 'off') {
      heldPads.set(padKey, { idx, vel })
      syncRollClock()
    }
    return { note, padKey }
  },
  end(h) {
    h.note.release()
    heldPads.delete(h.padKey)
    syncRollClock()
  },
})

const byCode = new Map<string, Held>()
function keyDown(e: KeyboardEvent): boolean {
  const pad = drumPadFor(e.code)
  if (!pad) return false
  if (e.repeat || byCode.has(e.code)) return true
  const idx = DRUM_PADS.indexOf(pad)
  const vel = e.shiftKey ? 1 : 0.82
  const padKey = padSeq++
  const note = triggerPad(idx, vel)
  if (mode.value === 'seq') {
    laneFlash[pad.hit] = true
    setTimeout(() => { laneFlash[pad.hit] = false }, 120)
  } else if (roll.value !== 'off') {
    heldPads.set(padKey, { idx, vel })
    syncRollClock()
  }
  byCode.set(e.code, { note, padKey })
  return true
}
function keyUp(e: KeyboardEvent): void {
  const h = byCode.get(e.code)
  if (!h) return
  byCode.delete(e.code)
  h.note.release()
  heldPads.delete(h.padKey)
  syncRollClock()
}
function releaseAll(): void {
  p.endAll()
  for (const h of byCode.values()) h.note.release()
  byCode.clear()
  heldPads.clear()
  rollClock.stop()
  paint = null
}

let off = () => {}
onMounted(() => {
  mq = window.matchMedia('(max-width: 640px)')
  onMq()
  mq.addEventListener('change', onMq)
  off = keysApi.register({ id: 'drums', down: keyDown, up: keyUp, blur: releaseAll })
})
onBeforeUnmount(() => {
  mq?.removeEventListener('change', onMq)
  off()
  releaseAll()
  for (const t of timers) if (t) clearTimeout(t)
  for (const t of laneTimers.values()) clearTimeout(t)
})
</script>

<style scoped>
.dr__seg { display: inline-flex; gap: 4px; }
.dr__seg .px-btn { padding: 0 8px; }
.dr__btn { padding: 0 10px; }

.dr__recipes { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; padding: 2px; }
.dr__opts { display: grid; gap: 8px; }
.dr__optrow { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.dr__recipe {
  display: grid;
  gap: 2px;
  min-height: 44px;
  padding: 6px 8px;
  border: 0;
  background: var(--bg-2);
  box-shadow: inset 3px 0 0 0 var(--cyan);
  color: var(--ink);
  text-align: left;
  cursor: pointer;
}
.dr__recipe:hover, .dr__recipe:focus-visible { outline: none; background: var(--bg-3); }
.dr__recipe.on { background: color-mix(in srgb, var(--cyan) 22%, var(--bg)); box-shadow: inset 3px 0 0 0 var(--cyan), inset 0 0 0 2px var(--cyan); }
.dr__rname { color: var(--cyan); }
.dr__rtag { color: var(--subtle); text-transform: none; }

/* ---- LIVE 16-STEP BEAT SEQUENCER ---- */
.seq {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 4px;
  background: var(--bg);
  padding: 4px;
}
.seq__hdr {
  display: grid;
  grid-template-columns: 64px repeat(var(--cols), minmax(0, 1fr));
  gap: 3px;
  align-items: center;
}
.seq__corner { color: var(--subtle); font-size: 16px; line-height: 16px; padding-left: 4px; overflow: hidden; white-space: nowrap; }
.seq__half {
  height: 24px;
  padding: 0 2px;
  border: 0;
  background: color-mix(in srgb, var(--cyan) 22%, var(--bg));
  box-shadow: inset 0 0 0 2px var(--cyan);
  color: var(--cyan);
  font-size: 14px;
  line-height: 14px;
  cursor: pointer;
}
.seq__num {
  text-align: center;
  color: var(--subtle);
  font-size: 16px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}
.seq__num.beat { color: var(--muted); }
.seq__num.now { color: var(--pink); text-shadow: 0 0 8px var(--pink); }

.seq__rows {
  display: grid;
  grid-auto-rows: minmax(0, 1fr);
  gap: 3px;
  min-height: 0;
}
.seq--more .seq__rows {
  overflow-y: auto;
  grid-auto-rows: minmax(28px, 1fr);
}
.seq__row {
  --lane: var(--pink);
  display: grid;
  grid-template-columns: 64px repeat(var(--cols), minmax(0, 1fr));
  gap: 3px;
  min-height: 0;
}
.seq__row--pink { --lane: var(--pink); }
.seq__row--cyan { --lane: var(--cyan); }
.seq__row--gold { --lane: var(--gold); }
.seq__row--green { --lane: var(--green); }
.seq__row--violet { --lane: #b967ff; }

.seq__lab {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  padding: 0 4px 0 6px;
  border: 0;
  background: var(--bg-2);
  box-shadow: inset 3px 0 0 0 var(--lane);
  color: var(--muted);
  cursor: pointer;
  overflow: hidden;
  white-space: nowrap;
}
.seq__lab:hover { color: var(--ink); background: var(--bg-3); }
.seq__lab.lit { background: var(--lane); color: var(--bg); }
.seq__lshort { display: none; }

.seq__cell {
  position: relative;
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 0;
  background: var(--bg-2);
  box-shadow: inset 0 -2px 0 0 color-mix(in srgb, var(--edge-dim) 35%, transparent);
  cursor: pointer;
}
.seq__cell.grp { background: color-mix(in srgb, var(--bg-3) 72%, var(--bg-2)); }
.seq__cell.beat { box-shadow: inset 2px 0 0 0 color-mix(in srgb, var(--edge-dim) 55%, transparent), inset 0 -2px 0 0 color-mix(in srgb, var(--edge-dim) 35%, transparent); }
.seq__cell.now { background: color-mix(in srgb, var(--pink) 24%, var(--bg-3)); }

.seq__pip {
  width: 0;
  height: 0;
  background: var(--lane);
  pointer-events: none;
}
.seq__cell.v-x { background: color-mix(in srgb, var(--lane) 28%, var(--bg-2)); box-shadow: inset 0 0 0 2px var(--lane); }
.seq__cell.v-x .seq__pip { width: 46%; height: 46%; max-width: 12px; max-height: 12px; }
.seq__cell.v-xx { background: var(--lane); box-shadow: 0 0 10px color-mix(in srgb, var(--lane) 65%, transparent); }
.seq__cell.v-xx .seq__pip { width: 55%; height: 55%; max-width: 14px; max-height: 14px; background: var(--bg); }
.seq__cell.v-g { background: color-mix(in srgb, var(--lane) 14%, var(--bg-2)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--lane) 60%, transparent); }
.seq__cell.v-g .seq__pip { width: 6px; height: 6px; opacity: 0.8; }
.seq__cell.v-hold .seq__pip { width: 100%; height: 4px; opacity: 0.7; }
.seq__cell.now.v-x, .seq__cell.now.v-xx { filter: brightness(1.22); }

/* ---- LIVE DRUM PADS ---- */
.dr {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  grid-template-rows: repeat(3, minmax(0, 1fr));
  gap: 6px;
  background: var(--bg-2);
}
.dr__pad {
  --pc: var(--edge-dim);
  position: relative;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 4px;
  min-height: 0;
  background: var(--bg-3);
  color: var(--muted);
  box-shadow: inset 0 0 0 2px var(--pc), inset 0 -6px 0 0 color-mix(in srgb, var(--pc) 45%, transparent);
  pointer-events: none;
}
.dr__pad--core { --pc: #6a5a96; }
.dr__pad--metal { --pc: #1a7f8c; }
.dr__pad--skin { --pc: #7a4a8a; }
.dr__pad--fx { --pc: #8c7a1a; }
.dr__pad.hit { background: var(--pink); color: var(--bg); box-shadow: inset 0 0 0 2px var(--pink), 0 0 14px color-mix(in srgb, var(--pink) 55%, transparent); }
.dr__name { white-space: nowrap; }
.dr__key { position: absolute; top: 6px; left: 8px; }
.dr__pad.hit .dr__key { color: var(--bg); text-shadow: none; }

@media (max-width: 640px) {
  .seq__hdr, .seq__row { grid-template-columns: 44px repeat(var(--cols), minmax(0, 1fr)); }
  .seq__lname { display: none; }
  .seq__lshort { display: inline; }
}
</style>
