// DOM HUD for the play field. Updated straight from rt.sim on every animation
// frame (textContent writes), never through React state.
import { useEffect, useRef } from 'react'
import { rt } from './rt.js'
import { currentGate, ROUND_SECONDS, MAX_HEARTS, comboMultiplier } from './sim.js'

export default function Hud() {
  const el = useRef({})
  useEffect(() => {
    let raf
    let seen = 0
    let popUntil = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const s = rt.sim
      const e = el.current
      if (!s || !e.score) return
      const live = rt.playing
      e.root.classList.toggle('attract', !live)
      e.score.textContent = live ? s.score : ''
      e.hearts.textContent = live ? '♥'.repeat(Math.max(0, s.hearts)) + '♡'.repeat(MAX_HEARTS - Math.max(0, s.hearts)) : ''
      const left = Math.max(0, Math.ceil(ROUND_SECONDS - s.t))
      e.time.textContent = live ? left + 's' : ''
      e.combo.textContent = live && s.combo >= 2 ? `🔥 ${s.combo}  ×${comboMultiplier(s.combo)}` : ''
      // The camera trails the runner, so a gate is still on screen for a moment
      // after it's crossed. Keep showing ITS question until the camera is past,
      // otherwise the prompt and the big gate in view disagree.
      const prev = s.gates[s.next - 1]
      const g = s.status !== 'running' ? null : prev && s.dist < prev.z + 10 ? prev : currentGate(s)
      e.prompt.textContent = g ? g.prompt : ''
      for (const ev of s.events) {
        if (ev.id <= seen) continue
        seen = ev.id
        if (!live) continue
        e.pop.textContent = ev.kind === 'hit' ? `+${ev.pts}` : `Oops! ${ev.answer}`
        e.pop.className = 'arcade-pop ' + ev.kind
        // restart the CSS animation
        void e.pop.offsetWidth
        e.pop.classList.add('go')
        popUntil = performance.now() + 900
      }
      if (performance.now() > popUntil) e.pop.className = 'arcade-pop'
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  const ref = (k) => (n) => (el.current[k] = n)
  return (
    <div className="arcade-hud" ref={ref('root')} aria-live="off">
      <div className="arcade-top">
        <span className="arcade-hearts" ref={ref('hearts')} data-testid="hearts" />
        <span className="arcade-score" ref={ref('score')} data-testid="score" />
        <span className="arcade-time" ref={ref('time')} />
      </div>
      <div className="arcade-prompt" ref={ref('prompt')} data-testid="prompt" />
      <div className="arcade-combo" ref={ref('combo')} />
      <div className="arcade-pop" ref={ref('pop')} />
    </div>
  )
}
