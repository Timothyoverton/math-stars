// Gate Rush rules — ALL of them, in one pure module (no DOM, no three, no
// timers), so tools/arcade-sim.js and the React loop run identical code.
//
// World: the runner moves along +dist at `speed`; three lanes (0,1,2 = left,
// middle, right). Every GATE_SPACING a gate shows a question and one answer per
// lane; when the runner crosses it, the lane it is in is the answer.
//
// Soft failure (docs/ARCADE.md): a wrong lane costs a heart and a stumble,
// never stars or progress. The round ends at 0 hearts or when the clock runs out.
import { makeQuestionStream } from './stream.js'
import { starsForAccuracy } from '../game/scoring.js'

export const DT = 1 / 60
export const LANES = 3
export const LANE_W = 3.2
export const ROUND_SECONDS = 60
export const MAX_HEARTS = 3
export const FIRST_GATE = 45
export const GATE_SPACING = 55
export const BASE_SPEED = 11
export const MAX_SPEED = 19
const STUMBLE_TIME = 0.9
const BASE_POINTS = 10

export const comboMultiplier = (combo) => Math.min(3, 1 + 0.5 * Math.floor(combo / 5))

export function createSim({ seed, skillId, ctx }) {
  return {
    seed, skillId,
    stream: makeQuestionStream(seed, skillId, ctx),
    status: 'running', // running | over
    t: 0, dist: 0, pDist: 0,
    lane: 1, x: 0, pX: 0,
    speed: BASE_SPEED, stumble: 0,
    hearts: MAX_HEARTS, score: 0, combo: 0, bestCombo: 0, hits: 0, misses: 0,
    gates: [], next: 0, // index of the next unresolved gate
    events: [], seq: 0,
    result: null,
  }
}

function ensureGates(s) {
  while (s.gates.length < s.next + 4) {
    const i = s.gates.length
    s.gates.push({ i, z: FIRST_GATE + i * GATE_SPACING, ...s.stream.next(), state: 'pending' })
  }
}

function emit(s, e) {
  s.events.push({ id: ++s.seq, ...e })
  if (s.events.length > 40) s.events.shift()
}

export const currentGate = (s) => {
  ensureGates(s)
  return s.gates[s.next]
}

function finish(s) {
  s.status = 'over'
  const total = s.hits + s.misses
  const accuracy = total ? s.hits / total : 0
  s.result = {
    mode: 'arcade', skillId: s.skillId, score: s.score, hits: s.hits, misses: s.misses,
    bestCombo: s.bestCombo, accuracy, stars: total >= 5 ? starsForAccuracy(accuracy) : 0,
    seconds: Math.round(s.t * 10) / 10, gates: s.next,
  }
}

// input: { move: -1 | 0 | 1 } — one lane step, consumed this tick.
export function step(s, input, dt = DT) {
  if (s.status !== 'running') return
  ensureGates(s)
  s.t += dt
  s.pDist = s.dist
  s.pX = s.x

  if (input && input.move) s.lane = Math.max(0, Math.min(LANES - 1, s.lane + input.move))
  const tx = (s.lane - 1) * LANE_W
  s.x += (tx - s.x) * Math.min(1, 14 * dt)

  s.stumble = Math.max(0, s.stumble - dt)
  const target = BASE_SPEED + (MAX_SPEED - BASE_SPEED) * Math.min(1, s.combo / 20)
  s.speed = s.stumble > 0 ? BASE_SPEED * 0.5 : target
  s.dist += s.speed * dt

  const g = s.gates[s.next]
  if (s.dist >= g.z) {
    if (s.lane === g.correct) {
      s.combo++
      s.bestCombo = Math.max(s.bestCombo, s.combo)
      const pts = Math.round(BASE_POINTS * comboMultiplier(s.combo))
      s.score += pts
      s.hits++
      g.state = 'hit'
      emit(s, { kind: 'hit', pts, combo: s.combo, gate: g.i })
    } else {
      s.combo = 0
      s.hearts--
      s.misses++
      s.stumble = STUMBLE_TIME
      g.state = 'miss'
      emit(s, { kind: 'miss', gate: g.i, answer: g.answer })
    }
    s.next++
    ensureGates(s)
    if (s.hearts <= 0) return finish(s)
  }
  if (s.t >= ROUND_SECONDS) finish(s)
}
