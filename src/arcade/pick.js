// "Instant play": choose the skill for the kid. Weakest attempted arcade-capable
// skill first (the needs-practice logic from Menu), else a friendly default.
import { isArcadeSkill } from './stream.js'

const DEFAULTS = ['mul', 'add', 'sub', 'div']

export function pickArcadeSkill(progress = {}) {
  const attempted = Object.entries(progress)
    .filter(([id, p]) => p && p.mastery < 0.95 && isArcadeSkill(id))
    .sort((a, b) => a[1].mastery - b[1].mastery)
  if (attempted.length) return { skillId: attempted[0][0], mastery: attempted[0][1].mastery }
  const id = DEFAULTS.find(isArcadeSkill) || 'mul'
  return { skillId: id, mastery: progress[id]?.mastery ?? null }
}
