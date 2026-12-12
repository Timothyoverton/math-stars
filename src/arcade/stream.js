// Endless, reproducible question feed for the arcade. Same seeded-RNG path as
// buildQuestionSet (questions.js), but unbounded and shaped for three lanes:
// each item carries `lanes` (3 strings, one correct) and `correct` (lane 0-2).
//
// Only skills whose answers can be shown as a lane label are playable here:
// a plain number, or a multiple-choice generator with 3+ options. Fractions
// etc. are excluded for now (see isArcadeSkill) — docs/ARCADE.md "Distractors".
import { makeRng } from '../game/rng.js'
import { getSkill, SKILLS } from '../game/skills.js'
import { isCorrect } from '../game/questions.js'

const NUMERIC = /^-?\d+(\.\d+)?$/

function decimals(s) {
  const i = s.indexOf('.')
  return i < 0 ? 0 : s.length - i - 1
}

// Plausible wrong numbers: near misses, off-by-ten, and (for 2-digit+) swapped digits.
function numericWrongs(rng, answer) {
  const s = String(answer)
  const d = decimals(s)
  const step = 10 ** -d
  const a = Number(s)
  const c = new Set()
  for (const k of [1, 2, 3, 10]) {
    c.add(a + k * step)
    c.add(a - k * step)
  }
  const digits = s.replace(/[^0-9]/g, '')
  if (digits.length >= 2) {
    const sw = digits[1] + digits[0] + digits.slice(2)
    const v = Number(a < 0 ? '-' + sw : sw) / 10 ** d
    c.add(v)
  }
  const out = [...c]
    .map((v) => Number(v.toFixed(d)))
    .filter((v) => v !== a && (a < 0 || v >= 0))
    .map(String)
  return rng.shuffle([...new Set(out)])
}

export function makeLanes(rng, q) {
  const answer = String(q.answer)
  let wrongs
  if (q.choices && q.choices.length >= 3) {
    wrongs = rng.shuffle(q.choices.filter((c) => !isCorrect(c, q.answer)))
  } else if (NUMERIC.test(answer)) {
    wrongs = numericWrongs(rng, answer)
  } else return null
  if (wrongs.length < 2) return null
  const lanes = rng.shuffle([answer, wrongs[0], wrongs[1]])
  return { lanes, correct: lanes.indexOf(answer) }
}

// Easy level: whatever skill was picked, the kid gets only small addition and
// subtraction (sums and differences within 100).
function easyQuestion(rng) {
  if (rng.next() < 0.5) {
    const a = rng.int(3, 60)
    const b = rng.int(2, 40)
    return { prompt: `${a} + ${b}`, answer: a + b }
  }
  const a = rng.int(10, 99)
  const b = rng.int(2, a - 1)
  return { prompt: `${a} − ${b}`, answer: a - b }
}

export function makeQuestionStream(seed, skillId, ctx) {
  if (ctx?.easy) {
    const rng = makeRng(`${seed}:arcade:easy`)
    let last = null
    return {
      next() {
        for (;;) {
          const q = easyQuestion(rng)
          if (q.prompt === last) continue
          const l = makeLanes(rng, q)
          if (!l) continue
          last = q.prompt
          return { prompt: q.prompt, answer: String(q.answer), ...l }
        }
      },
    }
  }
  const skill = getSkill(skillId)
  if (!skill) throw new Error(`unknown skill: ${skillId}`)
  const rng = makeRng(`${seed}:arcade:${skillId}`)
  let last = null
  return {
    next() {
      for (let i = 0; i < 50; i++) {
        const q = skill.generate(rng, ctx)
        if (q.prompt === last) continue
        const l = makeLanes(rng, q)
        if (!l) continue
        last = q.prompt
        return { prompt: q.prompt, answer: String(q.answer), ...l }
      }
      throw new Error(`skill ${skillId} cannot produce lane questions`)
    },
  }
}

const okCache = new Map()
export function isArcadeSkill(skillId) {
  if (okCache.has(skillId)) return okCache.get(skillId)
  let ok = false
  try {
    const skill = getSkill(skillId)
    const rng = makeRng(`probe:${skillId}`)
    ok = !!skill && !skill.mixed
    for (let i = 0; ok && i < 25; i++) ok = !!makeLanes(rng, skill.generate(rng))
  } catch {
    ok = false
  }
  okCache.set(skillId, ok)
  return ok
}

export function arcadeSkills() {
  return SKILLS.filter((s) => isArcadeSkill(s.id))
}
