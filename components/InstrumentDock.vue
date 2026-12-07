<template>
  <section class="dock" :class="{ 'dock--closed': closed }" aria-label="Instruments">
    <div class="dock__tabs" role="tablist">
      <button
        v-for="i in INSTRUMENTS"
        :key="i"
        type="button"
        role="tab"
        class="dock__tab"
        :class="{ on: instrument === i }"
        :aria-selected="instrument === i"
        :title="`${INSTRUMENT_LABELS[i]} [TAB]`"
        @click="pick(i)"
      ><PxGlyph :name="i" /><span class="dock__tabname">{{ INSTRUMENT_LABELS[i] }}</span></button>
      <span class="dock__fill" />
      <button
        v-if="rec.retro.value"
        type="button"
        class="dock__keep"
        :title="`KEEP THE ${rec.retro.value.count} NOTES YOU JUST PLAYED`"
        @click="rec.captureRetro({ tile: true })"
      >★ KEEP {{ rec.retro.value.count }}</button>
      <span v-else class="dock__into" :class="{ rec: recording }" :title="into.title">
        <span class="px-dot" /> {{ into.text }}
      </span>
      <button type="button" class="dock__fold" :title="closed ? 'SHOW THE INSTRUMENT' : 'HIDE THE INSTRUMENT'" :aria-expanded="!closed" @click="closed = !closed">{{ closed ? '▲' : '▼' }}</button>
    </div>
    <div v-if="!closed" class="dock__body">
      <component :is="active" v-if="active" :key="instrument" />
      <div v-else class="dock__none">
        <PxGlyph :name="instrument" :u="4" />
        <p>THE {{ INSTRUMENT_LABELS[instrument] }} IS NOT BUILT YET.</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
/**
 * The instrument dock: tabs BEATS MELODY PIANO BASS GUITAR over the active
 * instrument, plus a glowing ★ KEEP button whenever you just jammed live notes
 * while the loop was playing (retroactive capture).
 */
import { computed, defineAsyncComponent, ref, shallowRef, watch } from 'vue'
import type { Component } from 'vue'
import type { Instrument } from '~/radio/engine/piece/types.ts'
import { INSTRUMENTS, INSTRUMENT_LABELS } from '~/composables/useJam'
import { load, save } from '~/composables/storage'

const jam = useJam()
const { instrument, recording, armed } = jam
// The recorder listens from here on, whichever instrument is open (or none).
const rec = useRecorder()

const loaders = import.meta.glob<{ default: Component }>('./instruments/Instrument*.vue')
const cache = new Map<string, Component>()

function componentOf(i: Instrument): Component | null {
  const name = i.charAt(0).toUpperCase() + i.slice(1)
  const loader = loaders[`./instruments/Instrument${name}.vue`]
  if (!loader) return null
  let c = cache.get(name)
  if (!c) { c = defineAsyncComponent(loader); cache.set(name, c) }
  return c
}

const active = shallowRef<Component | null>(componentOf(instrument.value))
watch(instrument, (i) => { active.value = componentOf(i) })

const closed = ref(load<boolean>('jam.dockClosed', false) === true)
watch(closed, v => save('jam.dockClosed', v))

function pick(i: Instrument): void {
  if (instrument.value === i && !closed.value) return
  jam.setInstrument(i)
  closed.value = false
}

const into = computed(() => {
  const t = jam.trackById(armed.value)
  if (t) return { text: t.name.toUpperCase(), title: `REC GOES INTO ${t.name.toUpperCase()}` }
  return { text: 'NEW TRACK', title: 'REC MAKES A NEW TRACK (ARM ONE WITH ITS DOT TO RECORD INTO IT)' }
})
</script>

<style scoped>
.dock {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  height: var(--dock-h);
  background: var(--bg-2);
  box-shadow: 0 -2px 0 0 var(--edge-dim);
}
.dock--closed { height: auto; }

.dock__tabs {
  display: flex;
  align-items: stretch;
  gap: 2px;
  padding: 0 calc(8px + var(--safe-r)) 0 calc(8px + var(--safe-l));
  background: var(--bg);
  min-width: 0;
}
.dock__tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 12px;
  border: 0;
  background: transparent;
  color: var(--subtle);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.dock__tab:hover { color: var(--ink); }
.dock__tab.on { color: var(--cyan); background: var(--bg-2); box-shadow: inset 0 2px 0 var(--cyan); }
.dock__fill { flex: 1; }
.dock__into { display: inline-flex; align-items: center; gap: 8px; padding: 0 8px; color: var(--subtle); white-space: nowrap; overflow: hidden; }
.dock__into.rec { color: var(--pink); }
.dock__keep {
  align-self: center;
  height: 34px;
  padding: 0 10px;
  margin-right: 4px;
  border: 0;
  background: var(--gold);
  color: var(--bg);
  box-shadow: 0 0 12px color-mix(in srgb, var(--gold) 55%, transparent);
  cursor: pointer;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.dock__keep:hover { filter: brightness(1.08); }
.dock__keep:active { transform: translate(2px, 2px); }
.dock__fold {
  width: 44px;
  border: 0;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
}
.dock__fold:hover { color: var(--ink); }

.dock__body {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 8px calc(8px + var(--safe-r)) calc(8px + var(--app-safe-bottom)) calc(8px + var(--safe-l));
}
.dock__body > * { flex: 1; min-height: 0; }
.dock__none {
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 12px;
  color: var(--subtle);
  text-align: center;
}
.dock__none p { margin: 0; }

.dock--closed .dock__tabs { padding-bottom: var(--app-safe-bottom); }

@media (max-width: 700px) {
  .dock__tab { padding: 0 8px; flex: 1; justify-content: center; }
  .dock__tabname { display: none; }
  .dock__into { display: none; }
  .dock__keep { padding: 0 8px; }
}
</style>
