// Lane-change input: keyboard (arrows / A D) and pointer (tap left/right half,
// or swipe). Moves queue up so two quick taps are two lane changes; the loop
// takes one per fixed step.
const queue = []

export function pushMove(m) {
  if (queue.length < 4) queue.push(m)
}
export function readMove() {
  return queue.shift() || 0
}
export function clearMoves() {
  queue.length = 0
}

export function onKey(e) {
  if (e.repeat) return
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') pushMove(-1)
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') pushMove(1)
}

// Pointer: returns handlers for the play field.
export function pointerHandlers() {
  let down = null
  return {
    onPointerDown(e) {
      down = { x: e.clientX, y: e.clientY }
    },
    onPointerUp(e) {
      if (!down) return
      const dx = e.clientX - down.x
      const moved = Math.abs(dx) > 28
      if (moved) pushMove(dx > 0 ? 1 : -1)
      else pushMove(e.clientX < window.innerWidth / 2 ? -1 : 1)
      down = null
    },
    onPointerCancel() {
      down = null
    },
  }
}
