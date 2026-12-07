<template>
  <div class="sb px-box" role="toolbar" aria-label="Selected bars">
    <span class="sb__what">{{ what }}</span>
    <button type="button" class="px-btn px-btn--dim" title="COPY [CTRL+C]" @click="doCopy">COPY</button>
    <button type="button" class="px-btn px-btn--dim" :disabled="!clipboard" title="PASTE AT THE SELECTION [CTRL+V]" @click="jam.paste()">PASTE</button>
    <button type="button" class="px-btn px-btn--dim" title="REPEAT SELECTED BARS ACROSS THE PHRASE" @click="jam.tileSelection()">TILE</button>
    <button type="button" class="px-btn px-btn--gold" :class="{ on: isLooping }" title="LOOP JUST THESE BARS WHILE YOU JAM" @click="toggleLoop">LOOP</button>
    <button type="button" class="px-btn px-btn--dim" title="EMPTY THESE BARS [DELETE]" @click="jam.clearBars()">CLEAR</button>
    <button type="button" class="px-btn px-btn--dim" :disabled="piece.phrases >= 4" :title="`COPY PHRASE ${phrase + 1} AFTER ITSELF`" @click="jam.dupPhrase(phrase)">DUP PHRASE</button>
    <button type="button" class="px-btn" title="KEEP THESE BARS AS A SNIPPET" @click="dialogs.open('snippet', { selection: sel })">SNIPPET</button>
    <button type="button" class="px-btn px-btn--pink" :disabled="sel.trackIds.length !== 1" title="EDIT THIS TRACK STEP BY STEP" @click="dialogs.open('step', { trackId: sel.trackIds[0], bar: sel.from })">EDIT</button>
    <button type="button" class="px-btn px-btn--dim sb__del" :title="`DELETE ${tracks === 1 ? 'THIS TRACK' : 'THESE TRACKS'} [SHIFT+DELETE]`" @click="jam.removeTracks(sel.trackIds)">DEL {{ tracks === 1 ? 'TRACK' : `${tracks} TRACKS` }}</button>
    <button type="button" class="sb__x" title="LET GO [ESC]" aria-label="Clear the selection" @click="jam.setSelection(null)">×</button>
  </div>
</template>

<script setup lang="ts">
/**
 * What to do with the selected bars, and DEL TRACK(S) for the whole tracks
 * they belong to. SNIPPET and EDIT open the 'snippet'
 * and 'step' dialogs with { selection } and { trackId, bar }.
 */
import { computed } from 'vue'

const jam = useJam()
const { piece, clipboard } = jam
const dialogs = useDialogs()

const sel = computed(() => jam.selection.value!)
const phrase = computed(() => Math.floor(sel.value.from / 8))
const tracks = computed(() => sel.value.trackIds.length)
const what = computed(() => {
  const bars = sel.value.to - sel.value.from + 1
  return `${bars} BAR${bars === 1 ? '' : 'S'} × ${tracks.value}`
})

function doCopy(): void {
  if (jam.copy()) jam.say('COPIED')
}

const isLooping = computed(() => {
  const lr = jam.loopRange.value
  return !!lr && lr.from === sel.value.from && lr.to === sel.value.to
})

function toggleLoop(): void {
  if (isLooping.value) {
    jam.setLoopRange(null)
    jam.say('LOOPING FULL PIECE')
  } else {
    jam.setLoopRange({ from: sel.value.from, to: sel.value.to })
    jam.say(`LOOPING BARS ${sel.value.from + 1}-${sel.value.to + 1}`, 'gold')
  }
}
</script>

<style scoped>
.sb {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  background: var(--bg);
  overflow-x: auto;
  scrollbar-width: none;
}
.sb::-webkit-scrollbar { display: none; }
.sb > * { flex: none; }
.sb__what { color: var(--cyan); padding: 0 4px; white-space: nowrap; text-shadow: 2px 2px 0 var(--bg); }
.sb__x {
  width: var(--hit);
  height: var(--hit);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--subtle);
  cursor: pointer;
}
.sb__x:hover { color: var(--ink); }
.sb__del:hover { color: var(--pink); }
</style>
