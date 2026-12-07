<template>
  <div class="ih">
    <slot />
    <span class="ih__sep" aria-hidden="true" />
    <select
      class="px-field ih__sound"
      :value="soundNow"
      :aria-label="`${LABEL} sound`"
      :title="instrument === 'drums' ? 'KIT' : 'VOICE'"
      @change="rec.setSound(instrument, ($event.target as HTMLSelectElement).value)"
    >
      <option v-for="s in soundList" :key="s" :value="s">{{ label(s) }}</option>
    </select>
    <select
      class="px-field ih__track"
      :value="current?.trackId ?? ''"
      :aria-label="`${LABEL} records into`"
      title="THE TRACK THIS INSTRUMENT PLAYS AND RECORDS INTO"
      @change="pickTrack(($event.target as HTMLSelectElement).value)"
    >
      <option value="">NEW {{ LABEL }}</option>
      <option v-for="t in tracks" :key="t.id" :value="t.id">{{ t.name.toUpperCase() }}</option>
    </select>
    <button
      type="button"
      class="px-btn px-btn--pink ih__arm"
      :class="{ on: !!current?.trackId }"
      :aria-pressed="!!current?.trackId"
      :title="current?.trackId ? 'DISARM: THE NEXT TAKE MAKES A NEW TRACK' : `ARM A NEW ${LABEL} TRACK`"
      @click="toggleArm"
    ><span class="px-dot" /> ARM</button>
    <span class="ih__fill" />
    <RecOptions />
  </div>
</template>

<script setup lang="ts">
/**
 * The strip over each instrument: its own musical controls first (via slot),
 * then the sound picker (voice or kit), track target, ARM and recording options.
 * Scrolls horizontally cleanly on small phones without clipping controls.
 */
import { computed } from 'vue'
import type { Instrument } from '~/radio/engine/piece/types.ts'
import { KIT_IDS, VOICE_IDS } from '~/radio/engine/catalog.ts'
import { INSTRUMENT_LABELS } from '~/composables/useJam'

const props = defineProps<{ instrument: Instrument }>()

const jam = useJam()
const rec = useRecorder()

const LABEL = INSTRUMENT_LABELS[props.instrument]

const FAMILIES: Record<Instrument, string[]> = {
  piano: ['keys.piano', 'keys.felt', 'lead.ep', 'pad.', 'bell.', 'mallet.', 'arp.', 'counter.', 'chip.pad'],
  guitar: ['guitar.', 'pluck.harp', 'mallet.'],
  bass: ['bass.', 'chip.bass'],
  touch: ['lead.', 'arp.', 'chip.lead', 'counter.', 'bell.', 'wind.', 'mallet.'],
  drums: [],
}

const sounds = computed<string[]>(() => {
  if (props.instrument === 'drums') return [...KIT_IDS]
  const out: string[] = []
  for (const f of FAMILIES[props.instrument]) {
    for (const v of VOICE_IDS) if ((f.endsWith('.') ? v.startsWith(f) : v === f) && !out.includes(v)) out.push(v)
  }
  return out
})

const current = computed(() => rec.target(props.instrument))
const soundNow = computed(() => current.value.kit ?? current.value.voice ?? '')
/** The list, plus the armed track's sound when it is not one of this instrument's. */
const soundList = computed(() => (soundNow.value && !sounds.value.includes(soundNow.value) ? [soundNow.value, ...sounds.value] : sounds.value))
const tracks = computed(() => jam.piece.value.tracks.filter(t => !!t.kit === (props.instrument === 'drums')))

function label(id: string): string {
  return id.replace('.', ' ').toUpperCase()
}

function pickTrack(id: string): void {
  const now = current.value.trackId
  if (id === (now ?? '')) return
  if (!id) { if (now) jam.arm(now); return }
  jam.arm(id)
}

function toggleArm(): void {
  const now = current.value.trackId
  if (now) { jam.arm(now); return }
  const t = current.value
  const id = jam.addTrack({ instrument: props.instrument, layer: t.layer, voice: t.voice, kit: t.kit, source: 'played', enter: jam.piece.value.intensity })
  if (id) jam.arm(id)
}
</script>

<style scoped>
.ih {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: none;
  min-width: 0;
  padding: 2px 2px 8px;
  overflow-x: auto;
  scrollbar-width: none;
  touch-action: pan-x;
}
.ih::-webkit-scrollbar { display: none; }
.ih > * { flex: none; }
.ih__sep { width: 2px; height: 22px; background: var(--bg-3); }
.ih__track { width: 118px; }
.ih__sound { width: 144px; }
.ih__arm { display: inline-flex; align-items: center; gap: 5px; padding: 0 8px; }
.ih__fill { flex: 1 1 0; }

@media (max-width: 700px) {
  .ih { gap: 6px; }
  .ih__sep { display: none; }
  .ih__sound { width: 132px; }
  .ih__track { width: 118px; }
  .ih__fill { display: none; }
  .ih__arm { padding: 0 8px; }
}
</style>
