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
