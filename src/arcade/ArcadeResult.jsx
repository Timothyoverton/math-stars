import { useResult, startArcade, toMenu, getState } from '../game/store.js'
import { getSkill } from '../game/skills.js'
import { LEVELS } from './sim.js'

export default function ArcadeResult() {
  const r = useResult()
  if (!r) return null
  const again = () => {
    const { skillId, mastery } = getState()
    startArcade(skillId, mastery)
  }
  return (
    <div className="panel arcade-result" data-testid="arcade-result">
      <h1>{r.newBest ? '🏆 New best!' : 'Round over!'}</h1>
      <p className="muted">
        {r.level === 'easy' ? 'Addition & subtraction' : getSkill(r.skillId)?.label} · {LEVELS[r.level]?.label}
      </p>
      <div className="arcade-result-score" data-testid="result-score">{r.score}</div>
      <p className="muted">best {r.best}</p>
      <div className="result-stars">
        {'★'.repeat(r.stars)}
        <span style={{ color: 'var(--line)' }}>{'★'.repeat(3 - r.stars)}</span>
      </div>
      <p>
        {r.hits} right · {r.misses} missed · best streak {r.bestCombo}
      </p>
      <button className="btn" onClick={again} autoFocus>
        ▶ Play again
      </button>{' '}
      <button className="btn secondary" onClick={toMenu}>
        Menu
      </button>
    </div>
  )
}
