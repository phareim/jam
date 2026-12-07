<template>
  <DialogFrame title="HELP" :width="640" @close="emit('close')">
    <p class="hd__lead">PICK A ★ VIBE TO START GROOVING, TWEAK BEATS ON THE 16-STEP GRID, AND SLIDE OR SPARK CATCHY MELODIES THAT ALWAYS STAY IN KEY. JAM FREELY WHILE PLAYING — HIT ★ KEEP TO CAPTURE WHAT YOU JUST PLAYED!</p>
    <dl class="hd__keys">
      <template v-for="k in KEYS" :key="k[0]">
        <dt>{{ k[0] }}</dt>
        <dd>{{ k[1] }}</dd>
      </template>
    </dl>
    <dl class="hd__keys">
      <template v-for="k in INSTRUMENT_KEYS" :key="k[0]">
        <dt>{{ k[0] }}</dt>
        <dd>{{ k[1] }}</dd>
      </template>
    </dl>
    <p class="hd__lead">IN THE GRID: TAP A BAR NUMBER TO PLAY FROM THERE. DOUBLE-CLICK A BAR TO STEP EDIT. DRAG OVER BARS TO COPY, TILE ACROSS THE PHRASE, OR LOOP JUST THAT SECTION.</p>
    <template #actions>
      <button type="button" class="px-btn" @click="emit('close')">OK</button>
    </template>
  </DialogFrame>
</template>

<script setup lang="ts">
/** The keys and quick guide to Beats, Melody, Smart Piano, Bass Groove and Retroactive Capture. */
import DialogFrame from '~/components/dialogs/DialogFrame.vue'

const emit = defineEmits<{ close: [] }>()

const KEYS: Array<[string, string]> = [
  ['SPACE', 'PLAY / STOP'],
  ['ENTER', 'RECORD'],
  ['[  ]', 'INTENSITY DOWN / UP'],
  ['TAB', 'NEXT INSTRUMENT (SHIFT: BACK)'],
  ['CTRL Z', 'UNDO (SHIFT: REDO)'],
  ['CTRL C  V', 'COPY / PASTE THE SELECTED BARS'],
  ['DELETE', 'EMPTY THE SELECTED BARS'],
  ['SHIFT+DELETE', 'DELETE THE SELECTED TRACKS'],
  ['ESC', 'LET GO OF THE SELECTION'],
  ['?', 'THIS HELP'],
]

const INSTRUMENT_KEYS: Array<[string, string]> = [
  ['BEATS', 'TAP OR DRAG STEPS IN SEQ · ★ SPICE MUTATES · PADS: QWER / ASDF / ZXCV (+ ROLL)'],
  ['MELODY', 'SWEET / SCALE / CHORD LOCK · GLIDE / PULSE / ARP / RIFF · ★ HOOK · A–L + Z/X OCTAVE'],
  ['PIANO', 'SMART SCALE KEYS (A–\') · CHORDS (1–7 OR A–J, WITH PAD/STAB/ARP) · FULL KEYS'],
  ['BASS', 'GROOVE PADS (A–K) FOLLOW EVERY CHORD · ★ LINE LOCKS TO YOUR KICK · FRETS'],
  ['GUITAR', '1–7 PICK A CHORD · SWIPE OR AUTO GROOVE/PICK · J STRUM DOWN · K STRUM UP'],
]
</script>

<style scoped>
.hd__lead { margin: 0 0 12px; color: var(--muted); }
.hd__keys { display: grid; grid-template-columns: max-content 1fr; gap: 6px 20px; margin: 0 0 14px; }
.hd__keys dt { color: var(--cyan); }
.hd__keys dd { margin: 0; color: var(--ink); }
</style>
