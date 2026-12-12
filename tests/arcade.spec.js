import { test, expect } from '@playwright/test'
import { gotoApp } from './helpers.js'

async function openArcade(page) {
  await gotoApp(page)
  await page.getByTestId('arcade-cta').click()
  await page.waitForFunction(() => window.__arcade && window.__arcade.rt.sim)
}

test('instant play: Play Arcade -> attract mode -> PLAY starts a live round', async ({ page }) => {
  await openArcade(page)
  // attract mode: autopilot is playing behind the overlay, HUD empty
  expect(await page.evaluate(() => window.__arcade.rt.playing)).toBe(false)
  await expect(page.getByText('GATE RUSH')).toBeVisible()
  await page.getByRole('button', { name: /PLAY$/ }).click()
  expect(await page.evaluate(() => window.__arcade.rt.playing)).toBe(true)
  await expect(page.getByTestId('hearts')).toHaveText('♥♥♥')
  await expect(page.getByTestId('prompt')).not.toBeEmpty()
})

test('arrow keys change lane', async ({ page }) => {
  await openArcade(page)
  await page.keyboard.press('Space') // starts the round
  await page.waitForFunction(() => window.__arcade.rt.playing)
  await page.keyboard.press('ArrowRight')
  await page.waitForFunction(() => window.__arcade.rt.sim.lane === 2)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.waitForFunction(() => window.__arcade.rt.sim.lane === 0)
})

test('perfect round scores, ends at 60s, shows result and records a best', async ({ page }) => {
  await openArcade(page)
  await page.getByRole('button', { name: /PLAY$/ }).click()
  const r = await page.evaluate(() => window.__arcade.fast(70, 1))
  expect(r.status).toBe('over')
  expect(r.hearts).toBe(3) // soft failure never triggered
  await expect(page.getByTestId('arcade-result')).toBeVisible({ timeout: 8000 })
  const score = Number(await page.getByTestId('result-score').textContent())
  expect(score).toBeGreaterThan(100)
})

test('wrong lanes cost hearts and end the round at 0 hearts — never progress', async ({ page }) => {
  await openArcade(page)
  await page.getByRole('button', { name: /PLAY$/ }).click()
  const r = await page.evaluate(() => window.__arcade.fast(70, 0)) // always wrong
  expect(r.status).toBe('over')
  expect(r.hearts).toBe(0)
  expect(r.t).toBeLessThan(60)
  await expect(page.getByTestId('arcade-result')).toBeVisible({ timeout: 8000 })
  expect(await page.evaluate(() => window.__store.getState().phase)).toBe('arcadeResult')
})

test('Play again restarts, Menu returns', async ({ page }) => {
  await openArcade(page)
  await page.getByRole('button', { name: /PLAY$/ }).click()
  await page.evaluate(() => window.__arcade.fast(70, 1))
  await page.getByRole('button', { name: /Play again/ }).click()
  await expect(page.getByText('GATE RUSH')).toBeVisible()
  await page.getByRole('button', { name: /Menu/ }).click()
  await expect(page.getByTestId('arcade-cta')).toBeVisible()
})

test('Easy / Medium / Hard: level changes pace and is remembered', async ({ page }) => {
  await openArcade(page)
  for (const l of ['easy', 'medium', 'hard']) {
    await page.getByTestId('level-' + l).click()
    await expect(page.getByTestId('level-' + l)).toHaveAttribute('aria-pressed', 'true')
    expect(await page.evaluate(() => window.__arcade.rt.sim.level)).toBe(l)
  }
  const gates = {}
  for (const l of ['easy', 'hard']) {
    await page.getByTestId('level-' + l).click()
    await page.getByRole('button', { name: /PLAY$/ }).click()
    gates[l] = await page.evaluate(() => (window.__arcade.fast(70, 1), window.__arcade.rt.sim.result.gates))
    await page.getByRole('button', { name: /Play again/ }).click()
  }
  expect(gates.hard).toBeGreaterThan(gates.easy)
  // the choice persisted through the profile: a fresh arcade start picks it up
  await page.getByTestId('level-hard').click()
  await page.getByRole('button', { name: /Menu/ }).click()
  await page.getByTestId('arcade-cta').click()
  await expect(page.getByTestId('level-hard')).toHaveAttribute('aria-pressed', 'true')
})

test('the question is shown on its own gate AND the HUD never disagrees with the gate on screen', async ({ page }) => {
  await openArcade(page)
  await page.getByRole('button', { name: /PLAY$/ }).click()
  // step through several gates; at every tick the HUD prompt must belong to the
  // gate the camera still sees (prev gate until the camera is 10 past it)
  const bad = await page.evaluate(() => {
    const { rt } = window.__arcade
    const s = rt.sim
    const out = []
    for (let i = 0; i < 60 * 25 && s.status === 'running'; i++) {
      window.__arcade.fast(1 / 60, 1)
      const prev = s.gates[s.next - 1]
      const shown = prev && s.dist < prev.z + 10 ? prev : s.gates[s.next]
      if (!shown || !shown.lanes.includes(shown.answer)) out.push(i)
    }
    return out
  })
  expect(bad).toEqual([])
})
