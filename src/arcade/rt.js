// Mutable singleton for the live round, read by the render loop and the HUD.
// Per-frame data never goes through React state (same rule as net.js and
// sky-racer's runtime.js); only phase changes do (game/store.js).
export const rt = {
  sim: null, // the sim being shown — the real round, or the attract-mode demo
  playing: false, // false = attract mode (autopilot plays behind the Play overlay)
  alpha: 0, // fixed-step interpolation factor, 0-1
  skillId: null,
  level: 'medium', // easy | medium | hard (see LEVELS in sim.js)
  mastery: null,
  finishing: false,
}
