/**
 * Live beat-synced groove clock for hold-to-play instrument features:
 *   - Melody PULSE / ARP / RIFF
 *   - Drums NOTE REPEAT / ROLL (1/8, 1/16, 1/16T)
 *   - Bass GROOVE (8TH, OCT, FUNK)
 *   - Piano CHORD ARP / STAB
 *   - Guitar AUTO STRUM
 *
 * When the transport is playing, steps lock directly to the audio clock's
 * heard bar/step (inheriting swing and tempo cleanly). When stopped, steps
 * run at the piece's BPM and swing so you can audition rhythms immediately.
 */
import { onBeforeUnmount } from 'vue'

export interface GrooveClockOptions {
  /** Subdivisions per 16th note: 1 = 1/16 (default), 0.5 = 1/8, 1.5 = 1/16T. */
  subdiv?: () => number
  /** Fire step immediately when start() is called (default true for zero-latency feel). */
  immediate?: boolean
}

export function useGrooveClock(
  onStep: (step: number, stepMs: number) => void,
  opts: GrooveClockOptions = {},
) {
  const jam = useJam()
  let timer: ReturnType<typeof setInterval> | null = null
  let running = false
  let lastTransportSlot = -1
  let localStep = 0
  let nextLocalAt = 0

  const getSubdiv = () => Math.max(0.25, opts.subdiv?.() ?? 1)
  const baseSixteenthMs = () => 60_000 / Math.max(40, jam.piece.value.bpm || 100) / 4

  function stepDurationMs(stepIndex: number, subdiv: number): number {
    const sixteenth = baseSixteenthMs()
    const base = sixteenth / subdiv
    if (subdiv !== 1) return base
    const sw = jam.piece.value.swing || 0
    // Odd sixteenths are delayed by swing * sixteenth; even sixteenths absorb it.
    return stepIndex % 2 === 0 ? sixteenth * (1 + sw) : sixteenth * Math.max(0.2, 1 - sw)
  }

  function tick(): void {
    if (!running) return
    const subdiv = getSubdiv()
    const slotsPerBar = Math.round(16 * subdiv)

    if (jam.playing.value && !jam.position.count && jam.position.bar >= 0) {
      const p = jam.positionAt(jam.heardTime())
      if (p && p.loopBar >= 0) {
        const slot = Math.floor(p.abs * slotsPerBar + p.step * subdiv)
        if (slot !== lastTransportSlot) {
          lastTransportSlot = slot
          const barSlot = ((slot % slotsPerBar) + slotsPerBar) % slotsPerBar
          onStep(barSlot, baseSixteenthMs() / subdiv)
        }
        return
      }
    }

    // Stopped or count-in: run smoothly on local piece BPM + swing.
    lastTransportSlot = -1
    const now = performance.now()
    if (now >= nextLocalAt) {
      const s = localStep % slotsPerBar
      const dur = stepDurationMs(s, subdiv)
      localStep = (localStep + 1) % slotsPerBar
      nextLocalAt = Math.max(now + 10, nextLocalAt + dur)
      onStep(s, baseSixteenthMs() / subdiv)
    }
  }

  function start(): void {
    if (running) return
    running = true
    const subdiv = getSubdiv()
    const slotsPerBar = Math.round(16 * subdiv)
    lastTransportSlot = -1
    localStep = 0

    if (jam.playing.value && !jam.position.count && jam.position.bar >= 0) {
      const p = jam.positionAt(jam.heardTime())
      if (p && p.loopBar >= 0) {
        const slot = Math.floor(p.abs * slotsPerBar + p.step * subdiv)
        lastTransportSlot = slot
        if (opts.immediate !== false) {
          const barSlot = ((slot % slotsPerBar) + slotsPerBar) % slotsPerBar
          onStep(barSlot, baseSixteenthMs() / subdiv)
        }
      } else if (opts.immediate !== false) {
        onStep(0, baseSixteenthMs() / subdiv)
      }
      nextLocalAt = performance.now() + stepDurationMs(0, subdiv)
    } else {
      const dur = stepDurationMs(0, subdiv)
      nextLocalAt = performance.now() + dur
      if (opts.immediate !== false) {
        localStep = 1
        onStep(0, baseSixteenthMs() / subdiv)
      }
    }

    timer = setInterval(tick, 12)
  }

  function stop(): void {
    running = false
    lastTransportSlot = -1
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  onBeforeUnmount(stop)

  return {
    start,
    stop,
    get running() { return running },
  }
}
