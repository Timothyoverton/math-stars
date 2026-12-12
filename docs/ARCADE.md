# Arcade rewrite — design (draft)

**Problem:** kids don't play it. It's a worksheet with rewards: pick one of 40+
skills, answer 20 questions, see a result. The answer never *does* anything.
**Goal:** the answer is the action. Tap Play and be in the game in under 2 seconds.

## Two stages, one engine

| Stage | Name | Input | Best on |
| --- | --- | --- | --- |
| 1 | **Gate Rush** — auto-running runner; gates in 3 lanes each show a candidate answer | swipe / tap lane, or ← → keys | phones, any device |
| 2 | **Blaster** — problems fall as enemies; answer to blast the matching one | typed number (Numpad on touch), or tap a choice | laptops, Chromebooks |

Build Gate Rush first: it's one-thumb, needs no keyboard, and its ghost-run
multiplayer needs no live relay. Blaster reuses the same arcade shell.

## Shared arcade shell (new, small)

- **Instant play:** the home screen is one big Play button. Skill and difficulty
  are chosen for the kid by the existing adaptive engine (`mastery`, needs-practice
  list). A "Pick a skill" drawer is secondary, not the front door.
- **Rounds:** ~45-60 s of play, auto-restart ("one more go"), best score on screen.
- **Juice:** combo multiplier, speed-up on streaks, screen shake / particles /
  sound via `celebrate.js`, big score pop-ups.
- **Soft failure:** wrong lane = stumble (lose a heart, slow down); enemy lands =
  lose a heart; 3 hearts then the round ends. **Never** lose stars, gems or
  progress. This replaces the "no timers that punish" rule in `CLAUDE.md` with
  "pressure is allowed, loss of progress is not" — update that line when we start.
- **Meta layer kept:** stars, gems, collection, Daily Challenge (becomes a
  date-seeded arcade round), Explore Mode (nodes become arcade rounds with a
  target score instead of a 20-question set) — as the "what's next" shell.

## What carries over unchanged

`skills.js` generators, `rng.js` seeded RNG, `questions.js` (`choices` is already
optional per question: lanes use it, Blaster uses `answer`), adaptive difficulty,
`persist/` Store facade, `gems.js`, `rewards.js`, `celebrate.js`, PartyKit relay.

## Stack (modelled on sky-racer)

Same stack as `../sky-racer`, which already proves it: React 19 + Vite 8,
`three` + `@react-three/fiber` + `@react-three/drei` + `@react-three/postprocessing`
(bloom, vignette for juice), oxlint, gh-pages. New deps here: those four.
Math Stars stays DOM for menus/Numpad/HUD text; only the play field is R3F.

Patterns to copy from sky-racer:

- **Pure sim, separate from rendering.** `src/arcade/sim/` has *all* rules (lane
  movement, gate hits, hearts, combo, scoring, enemy fall/blast). No DOM, no three.
  A headless `tools/autopilot.js` (`npm run sim`) runs the identical code, so
  balance and determinism are checked in Node before touching the browser.
- **Fixed 60 Hz step inside `useFrame`** with an accumulator and a spiral-of-death
  clamp (copy `FlightLoop.jsx`), render interpolates.
- **`rt` mutable singleton** for the live round (like `runtime.js`); HUD updates DOM
  from it directly. `store.js` phase machine stays the only React state.
- **Attract mode:** the Play screen shows the game playing itself via an autopilot
  behind the menu. Instantly communicates "this is a game" — the biggest fix for
  "kids don't play it".
- **Data-only content:** a stage, character or enemy is one object in a list, like
  `planes.js` / `tracks.js` (matches the existing "a skill is one object" rule).
- **Test hooks:** `window.__arcade = { rt, getState }` for Playwright; `?auto=1`
  for hands-free checks. The Browser pane runs at a few fps, so judge feel on a real
  machine and rely on the headless sim for logic.
- Gate Rush is a natural R3F 3D scene (lane track receding, gates, camera rig);
  Blaster can use the same R3F canvas with an orthographic camera.

## What changes

- Add an `arcade` phase family to `store.js` (`gateRush`, `blaster`, `arcadeResult`);
  per-frame state lives in `rt`, **not** React state.
- New `src/arcade/` (`sim/`, scenes, `rt.js`, `autopilot.js`), `components/Arcade*.jsx`,
  `tools/arcade-sim.js`.
- Question feed: an endless generator over the same seeded RNG
  (`makeQuestionStream(seed, skillId, ctx)`), so a round is reproducible.
- Distractors for lanes: `choices` when the skill supplies them, otherwise
  generated plausible wrong answers (off-by-one, swapped digits, wrong operation).
  Needs per-skill care for fractions/decimals — start with number-answer skills.
- Scoring: new arcade scoring (distance / blasts x combo), separate from
  `scoring.js`; star thresholds per round score, tuned per stage.
- Lazy-load the arcade chunk (three is large) so menu/practice stay fast on school
  Chromebooks; show sky-racer-style loading progress.

## Multiplayer

- **Gate Rush:** async ghost race. Same seed ⇒ same gates for both players; each
  records `[(t, lane)]`; the friend's run replays as a ghost. Works through the
  existing seed-over-relay path, or a shared link with the seed + score to beat.
- **Blaster:** live side-by-side is possible later (same seeded waves, relay carries
  progress only, like Star Race). Out of scope for the first cut.
- Star Race (20-question head-to-head) stays as is for now.

## Art

Per the visual-preference memory: real generated images for characters, enemies and
backgrounds (sprites in `src/assets/`), not hand-drawn SVG. Until generated art
exists, use simple simple R3F shapes as clearly-temporary placeholders. **Needs an
image-generation source decided before stage 1 ships.**

## Milestones

**A0 done (2026-12-12):** pure sim (`src/arcade/sim.js`), `npm run sim` headless
check, R3F scene + fixed-step loop, attract mode on the arcade screen, hearts, 60 s
round, best score, result screen, `Play Arcade` button atop the menu, `tests/arcade.spec.js`.
The full-screen home swap (Play as the front door) is deferred to A3 so the existing
e2e suite keeps its menu. Open: pace (~15 gates/min) and lane-art need real playtesting.

1. **A0 — shell + engine:** instant-play home with attract mode, pure sim + headless
   `npm run sim`, fixed-step R3F loop, hearts, round end, best score, store phases.
   Placeholder shapes.
2. **A1 — Gate Rush playable:** lanes, gates, distractors for number skills,
   streak speed-up, juice, ghost record/replay. Playwright: lane choice scores,
   wrong lane costs a heart, round ends at 0 hearts, determinism from seed.
3. **A2 — Blaster:** falling problems, typed + tap input, waves, boss every wave.
4. **A3 — fold in meta:** stars/gems from rounds, Daily + Explore as arcade rounds,
   demote the old skill menu.
5. **A4 — art pass** with generated images; playtest with real kids and retune.

## Open questions

- Which image-generation service for sprites/backgrounds?
- Retire the 20-question practice mode, or keep it as a "Practice" tab for
  teachers/parents? (Suggest keep, demoted.)
- Gate Rush and Blaster in one session via a mode switch, or separate home tiles?
  (Suggest both tiles on the one Play screen; Play picks by device.)
- Sound: add music/SFX assets, or keep to `celebrate.js` Web Audio blips?
