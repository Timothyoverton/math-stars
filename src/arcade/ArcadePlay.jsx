// The arcade screen: full-viewport R3F scene + DOM HUD + the "Tap to play"
// overlay. Starts in attract mode (autopilot plays behind the overlay) —
// the game visibly *is* a game before the kid touches anything.
import { useEffect, useMemo, useRef } from 'react'
import ArcadeScene from './ArcadeScene.jsx'
import Hud from './Hud.jsx'
import { rt } from './rt.js'
import { createSim, step, DT } from './sim.js'
import { autopilot } from './autopilot.js'
import { onKey, pointerHandlers, clearMoves } from './input.js'
import { getSkill } from '../game/skills.js'
import { randomSeed } from '../game/questions.js'
import { primeAudio } from '../game/celebrate.js'
import { Store } from '../game/persist/index.js'
import { getState, finishArcade, toMenu } from '../game/store.js'

function startAttract() {
  rt.playing = false
  rt.finishing = false
  rt.sim = createSim({ seed: randomSeed(), skillId: rt.skillId, ctx: { mastery: rt.mastery } })
}

export function beginRound() {
  clearMoves()
  rt.finishing = false
  rt.sim = createSim({ seed: randomSeed(), skillId: rt.skillId, ctx: { mastery: rt.mastery } })
  rt.playing = true
}

export default function ArcadePlay() {
  const { skillId, mastery } = getState()
  const ptr = useMemo(pointerHandlers, [])
  const overlay = useRef(null)

  useEffect(() => {
    rt.skillId = skillId
    rt.mastery = mastery
    startAttract()
    const keys = (e) => {
      if (!rt.playing) {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault()
          play()
        }
        return
      }
      onKey(e)
    }
    window.addEventListener('keydown', keys)
    return () => {
      window.removeEventListener('keydown', keys)
      rt.sim = null
      rt.playing = false
    }
  }, [skillId, mastery])

  function play() {
    primeAudio()
    beginRound()
    if (overlay.current) overlay.current.hidden = true
  }

  async function finish(result) {
    const info = await Store.recordArcade(result.skillId, result)
    finishArcade({ ...result, ...info })
  }

  const skill = getSkill(skillId)

  return (
    <div className="arcade" {...ptr} data-testid="arcade">
      <ArcadeScene onFinish={finish} />
      <Hud />
      <div className="arcade-overlay" ref={overlay}>
        <div className="arcade-title">GATE RUSH</div>
        <div className="arcade-skill">{skill?.label}</div>
        <button className="arcade-go" onClick={play} onPointerUp={(e) => e.stopPropagation()}>
          ▶ PLAY
        </button>
        <div className="arcade-how">Pick the lane with the right answer · tap left / right, swipe, or use ← →</div>
        <button className="arcade-back" onClick={toMenu} onPointerUp={(e) => e.stopPropagation()}>
          ← Menu
        </button>
      </div>
    </div>
  )
}

// Dev/test hooks, same idea as sky-racer's window.__sky.
if (import.meta.env?.DEV && typeof window !== 'undefined') {
  window.__arcade = {
    rt,
    getState,
    // fast-forward the live sim with the autopilot (skill 0-1 = chance of the right lane)
    fast(seconds, skill = 1) {
      const s = rt.sim
      let n = 0
      while (s && s.status === 'running' && n++ < seconds * 60) step(s, autopilot(s, skill), DT)
      return s && { status: s.status, score: s.score, hearts: s.hearts, t: s.t }
    },
    play: beginRound,
  }
}
