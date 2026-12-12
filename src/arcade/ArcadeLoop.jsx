// Drives the sim from the render loop at a fixed 60 Hz (copy of sky-racer's
// FlightLoop). Attract mode = autopilot; playing = lane input. Also owns the
// per-event sound and the round-over handoff.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { rt } from './rt.js'
import { createSim, step, DT } from './sim.js'
import { autopilot } from './autopilot.js'
import { readMove } from './input.js'
import { playCorrect, playWrong } from '../game/celebrate.js'
import { randomSeed } from '../game/questions.js'

const OVER_PAUSE = 0.9 // seconds the final frame lingers before the result screen

export default function ArcadeLoop({ onFinish }) {
  const acc = useRef(0)
  const idle = useRef(0)
  const seen = useRef(0)

  useFrame((_, dt) => {
    const s = rt.sim
    if (!s) return

    acc.current += Math.min(dt, 0.25)
    let n = 0
    while (acc.current >= DT && n++ < 15 && s.status === 'running') {
      acc.current -= DT
      step(s, rt.playing ? { move: readMove() } : autopilot(s, 0.85), DT)
    }
    if (n >= 15) acc.current = 0
    rt.alpha = Math.min(1, acc.current / DT)

    if (rt.playing) {
      for (const e of s.events) {
        if (e.id <= seen.current) continue
        seen.current = e.id
        if (e.kind === 'hit') playCorrect()
        else playWrong()
      }
    }

    if (s.status === 'over') {
      idle.current += dt
      if (rt.playing) {
        if (idle.current > OVER_PAUSE && !rt.finishing) {
          rt.finishing = true
          onFinish(s.result)
        }
      } else if (idle.current > 1.8) {
        idle.current = 0
        seen.current = 0
        rt.sim = createSim({ seed: randomSeed(), skillId: rt.skillId, ctx: { mastery: rt.mastery } })
      }
    } else idle.current = 0
  })
  return null
}
