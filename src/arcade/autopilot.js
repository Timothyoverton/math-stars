// Plays Gate Rush for attract mode and the headless sim. `skill` 0-1 is the
// chance it picks the right lane at each gate (deterministic per gate).
import { currentGate } from './sim.js'

export function autopilot(s, skill = 1) {
  const g = currentGate(s)
  let want = g.correct
  if (skill < 1) {
    const r = (Math.sin(g.i * 12.9898 + 78.233) * 43758.5453) % 1
    if (Math.abs(r) > skill) want = (g.correct + 1) % 3
  }
  // start turning once the previous gate is behind us
  const prev = s.gates[s.next - 1]
  if (prev && s.dist - prev.z < 4) return { move: 0 }
  return { move: Math.sign(want - s.lane) }
}
