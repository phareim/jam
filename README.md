# jam.phareim.no

An approachable instrument on the radio's engine. Opens with a ready-to-play
backing groove (or pick one of six curated **★ VIBE** starters / **★ SURPRISE ME**):
shape beats on a live 16-step beat machine, play no-wrong-notes melody lines
with live rhythmic groove/arpeggio steering, spark catchy call-and-response
hooks or kick-locked basslines in one tap, jam freely and hit **★ KEEP** to
retroactively capture what you just played, grow layers with the radio's
composer, or ask Opus. A piece can become a radio channel: Opus distils it
into a landscape, and a painter paints its place from the "feel" conversation.

The sister of [radio.phareim.no](https://radio.phareim.no). The music runs
client-side on the radio's engine, included as the git submodule `radio/`;
pieces, snippets and the Opus jobs live on radio-api on Sleeper.

## Layout

```
radio/                      git submodule phareim/radio (engine/, engine/piece/, scene/assets)
pages/index.vue             the shell, JamApp inside <ClientOnly>
components/
  JamApp.client.vue         layout: transport, harmony, arrangement, instrument dock, dialogs
  Transport.vue             play (beat-pulsing), rec, click, count-in, bpm, swing, phrases, intensity, ★ VIBE, grow, space/grit, undo, save, JAM menu
  Harmony.vue               key, scale, chord vibes, presets, chord chips, one progression per phrase, live active chord badge
  Arrangement.vue           tracks × bars (TrackRow with live activity glow, BarCell, TrackLadder, Playhead, SelectionBar with TILE & LOOP), empty-stage Vibe starters
  InstrumentDock.vue        tabs (BEATS, MELODY, PIANO, BASS, GUITAR), ★ KEEP retroactive capture button; mounts Instrument<Name>.vue lazily
  instruments/
    InstrumentDrums.vue     BEATS: live 16-step sequencer (paint-drag, 8 genre recipes, ★ SPICE mutate, auto bar-4/bar-8 fills, 6/12 rows) + 12 pads with beat-synced ROLL (1/8, 1/16, 1/16T)
    InstrumentTouch.vue     MELODY: SWEET (pentatonic) / SCALE / CHORD lock, GLIDE / PULSE / ARP / RIFF live steering, ★ HOOK generator & SCULPT (vary, simplify, spice, oct±)
    InstrumentPiano.vue     PIANO: SMART scale-locked keys, CHORDS one-finger voice-led pads (PAD / STAB / ARP, 7TH), classic chromatic KEYS
    InstrumentBass.vue      BASS: GROOVE chord-smart pads + HOLD/8TH/OCT/FUNK + ★ LINE kick-locked bassline generator + 4-string FRETS
    InstrumentGuitar.vue    GUITAR: STRUM with swipe or AUTO GROOVE/PICK rhythm + 6-string NOTES fretboard
    Fretboard, InstrumentHeader, RecOptions
  dialogs/                  New (Quick Vibe / Empty / Channel), Pieces, Library, Snippet, Step (+ → PHRASE), Opus, Feel, Channel, Help (on DialogFrame)
composables/
  useJam.ts                 piece, undo, autosave, conductor (with focused loopRange), player, live layer levels & beat pulse, starters, auto-track matching
  useRecorder.ts            live recording (utils/takes.ts) + retroactive capture buffer (★ KEEP)
  useGrooveClock.ts         beat- & swing-synced live step clock for Melody PULSE/ARP/RIFF, Drum ROLL, Bass GROOVE, Piano CHORD ARP, Guitar AUTO
  useKeys.ts                computer keys: transport first, then the active instrument
  useDialogs.ts             open('name', props) → components/dialogs/<Name>Dialog.vue
  useJobs.ts, useJamApi.ts  radio-api calls; Opus jobs survive a closed dialog or a reload
  useAudition.ts, useSnippets.ts, usePointers.ts, useSounding.ts
utils/
  beats.ts                  beat recipes, step editing, Euclidean rhythms, ★ SPICE groove mutation, bar-4/bar-8 phrase fills
  melody.ts                 SWEET/SCALE/CHORD columns, live PULSE/ARP/RIFF steering, call-and-response melody hook generator & sculpter
  bassline.ts               chord-smart bass pads, live bass groove steering, kick-locked bassline generator
  starters.ts               six curated Starter Vibes, random Surprise Me starter, eight one-tap Chord Vibes
  edits.ts, takes.ts, voicings.ts, keymaps.ts — all pure modules tested in tests/
server/api/                 proxies to radio-api, gated by requireMember (server/utils/member.ts)
```

- One piece conductor (`radio/engine/piece/conductor.ts`) per session,
  wrapped for count-in and optional bar-range focus looping (`loopRange`), and
  one player with latency hint `'interactive'`. STOP is `player.cut()` +
  `setIdle(true)`: nothing more is planned, live notes keep sounding (and live
  taps before PLAY open their bus immediately at unity gain).
- A piece is plain text per bar (notation in `radio/engine/piece/types.ts`,
  `radio/docs/piece.md`). Every edit makes a new piece; undo keeps up to 100
  snapshots. Tracks go with × on their row (DEL behind the glyph on a
  phone), DEL TRACKS on a selection, or DROP EMPTY TRACKS in the JAM
  menu; undo brings them back. The piece autosaves to localStorage (`jam.piece`,
  the list in `jam.pieces`); members also SAVE to radio-api.
- Recording & Retroactive Capture: notes place at `positionAt(heardTime())`,
  the audio time minus output latency and user offset (REC options). Takes
  commit at each loop wrap and on REC stop; jamming freely while playing fills
  a rolling buffer so **★ KEEP** captures what you just played (and auto-tiles
  short 1–4 bar riffs across the phrase).
- Keys: Space play/stop, Enter record, `[` `]` intensity, Tab instrument,
  Ctrl/Cmd+Z undo, Ctrl/Cmd+C/V copy/paste bars, Delete clears, Shift+Delete
  deletes selected tracks, `?` help; each instrument's own keys are listed in
  HELP.
- Access: anyone can play; Reader members on the allowlist save pieces and
  use Opus. In `nuxt dev` on localhost a stand-in member (`dev@localhost`)
  passes the gate so the proxies reach a local radio-api.

## Run and deploy

```bash
git submodule update --init   # radio/
npm install
npm run dev                   # http://localhost:3041
npm test                      # tests/*.test.ts
```

Push to `main`: GitHub Actions tests, builds and deploys the Worker
`jam-web` (custom domain jam.phareim.no). Worker config in `wrangler.toml`:
Reader's D1 as `DB` (read-only), `[vars]` `NUXT_RADIO_API_URL` and
`NUXT_ALLOWED_USER_EMAILS`; the secret `NUXT_RADIO_API_KEY` is radio-api's
Bearer key.

The engine changes in the radio repo first; then move the submodule here
(`git -C radio pull origin main`, commit `radio`).

## What would make it redundant

jam would be retired if the radio got its own editing surface for
channels, or if a plain DAW with the radio's voices replaced it. Then:
delete the Worker `jam-web`, drop radio-api's `/jam` routes and the
`jam_pieces` / `jam_snippets` tables (export first), archive this repo, and
mark it retired in `~/github/sleeper/docs/agent-environment-reference.md`.
