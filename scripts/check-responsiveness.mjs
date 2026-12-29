// Run against the dev server and again with URL=http://127.0.0.1:4173/ for a preview.
// Report actual times. Hardware-dependent measurements should not gate the build.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
const url = process.env.URL || 'http://127.0.0.1:5173/'
const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, deviceScaleFactor: 2 })
page.setDefaultTimeout(30000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const settle = async () => {
  await page.waitForFunction(
    () =>
      document.querySelector('.sample-data')?.getAttribute('aria-busy') === 'false' ||
      document.querySelector('footer .status')?.textContent.trim() === 'Paused',
  )
  await page.waitForTimeout(120)
}
const reset = () => page.evaluate(() => window.resetSample())
const sample = () =>
  page.evaluate(() => {
    const { frames, inputs, updates } = window.sample
    const first = inputs[0],
      last = inputs.at(-1),
      gaps = frames.slice(1).map((v, i) => v - frames[i])
    return {
      maxFrameGapMs: Math.round(Math.max(0, ...gaps)),
      gapsOver50ms: gaps.filter((g) => g > 50).length,
      ...(inputs.length
        ? {
            dragMs: Math.round(last - first),
            inputs: inputs.length,
            resultsDuringDrag: updates.filter((t) => t > first && t < last).length,
            lastInputToResultMs: Math.round(updates.at(-1) - last),
          }
        : {}),
    }
  })
async function drag(label) {
  const el = page.getByLabel(label + ' slider', { exact: true })
  await el.scrollIntoViewIfNeeded()
  const { x, y, width, height } = await el.boundingBox()
  await page.mouse.move(x + width * 0.22, y + height / 2)
  await reset()
  await page.mouse.down()
  await page.mouse.move(x + width * 0.78, y + height / 2, { steps: 60 })
  await page.mouse.up()
  await settle()
  const stats = await sample()
  console.log(label, stats)
  assert.ok(stats.inputs >= 2 && stats.lastInputToResultMs >= 0)
}
async function hover(withCapture) {
  const { x, y, width, height } = await page.locator('canvas[aria-label="Spectrum"]').boundingBox()
  await reset()
  if (withCapture) await page.getByRole('button', { name: 'Step one capture' }).click()
  await page.mouse.move(x + width * 0.17, y + height * 0.53)
  await page.mouse.move(x + width * 0.9, y + height * 0.53, { steps: 60 })
  await settle()
  console.log(withCapture ? 'Pointer with new capture' : 'Pointer, paused', await sample())
}
try {
  await page.addInitScript(() => {
    window.resetSample = () => {
      window.sample = { frames: [], inputs: [], updates: [] }
    }
    window.resetSample()
    function tick() {
      window.sample.frames.push(performance.now())
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    document.addEventListener(
      'input',
      (e) => {
        if (e.target.type === 'range') window.sample.inputs.push(performance.now())
      },
      true,
    )
    let previous = ''
    new MutationObserver(() => {
      const text = document.querySelector('.readouts,footer .meters')?.textContent
      if (text && text !== previous) {
        window.sample.updates.push(performance.now())
        previous = text
      }
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
  console.log('Chrome', browser.version(), url)
  await page.goto(url + '#/learn/five-degrees-off')
  await settle()
  await drag('Phase error')
  await page.goto(url + '#/labs/interference')
  await page.locator('footer .meters').waitFor()
  await settle()
  await hover(false)
  await hover(true)
  await drag('JSR')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
