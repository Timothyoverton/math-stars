// Headless Gate Rush check: runs the shared sim at a fixed 60 Hz with the
// autopilot. `npm run sim [skillId] [seed]`. Mirrors sky-racer's tools/autopilot.js.
import { createSim, step, ROUND_SECONDS, LEVELS } from '../src/arcade/sim.js'
import { autopilot } from '../src/arcade/autopilot.js'
import { arcadeSkills, isArcadeSkill } from '../src/arcade/stream.js'

const ids = process.argv[2] ? [process.argv[2]] : arcadeSkills().map((s) => s.id)
const seed = process.argv[3] || 'sim'
let bad = 0
for (const id of ids) {
  if (!isArcadeSkill(id)) { console.log(`${id}: not arcade-compatible`); bad++; continue }
  for (const [level, skill] of Object.keys(LEVELS).flatMap((l) => [[l, 1], [l, 0.6]])) {
    const s = createSim({ seed, skillId: id, level })
    let n = 0
    while (s.status === 'running' && n++ < 60 * (ROUND_SECONDS + 5)) step(s, autopilot(s, skill))
    const r = s.result
    const ok = r && r.seconds <= ROUND_SECONDS + 0.1 && (skill < 1 || r.misses === 0)
    if (!ok) bad++
    console.log(`${ok ? 'ok ' : 'BAD'} ${id.padEnd(14)} ${level.padEnd(6)} skill ${skill}: score ${r?.score} hits ${r?.hits} miss ${r?.misses} combo ${r?.bestCombo} gates ${r?.gates} t ${r?.seconds}s`)
  }
}
// determinism: same seed -> identical run
const a = createSim({ seed, skillId: 'mul' }), b = createSim({ seed, skillId: 'mul' })
while (a.status === 'running') step(a, autopilot(a, 0.8))
while (b.status === 'running') step(b, autopilot(b, 0.8))
const same = JSON.stringify(a.result) === JSON.stringify(b.result)
console.log(same ? 'ok  deterministic' : 'BAD not deterministic')
process.exit(bad || !same ? 1 : 0)
