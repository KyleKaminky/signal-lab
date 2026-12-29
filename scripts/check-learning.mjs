// End-to-end verification against either Vite or the built site.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const base = process.env.URL || 'http://127.0.0.1:5173/'
const dir = await mkdtemp(join(tmpdir(), 'sl-lessons-'))
console.log('Screenshots', dir)
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
  page.setDefaultTimeout(7500)
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const get = (s) => page.locator(s)
  async function done() {
    await get('.sample-data[aria-busy="false"]').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
  }
  async function shot(name) {
    await page.screenshot({ path: join(dir, name + '.png') })
  }
  const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
  async function checkPlots() {
    await done()
    const info = await page.evaluate(() => {
      const all = [...document.querySelectorAll('canvas')]
      return {
        fits: document.body.scrollWidth <= innerWidth + 1,
        plots: all.length,
        draws: all.every((el) => {
          const r = el.getBoundingClientRect(),
            box = el.parentElement.getBoundingClientRect()
          if (r.width < 110 || r.height < 150 || r.bottom > box.bottom + 1 || el.width < 100) return false
          const pixels = el.getContext('2d').getImageData(0, 0, el.width, el.height).data
          return pixels.some((c, i) => i % 4 === 2 && c > 100 && pixels[i + 1] > 120)
        }),
      }
    })
    assert.ok(info.plots && info.draws && info.fits, JSON.stringify([page.url(), info]))
    assert.equal(await get('.katex-error').count(), 0)
  }
  await page.goto(base)
  await checkPlots()
  await shot('opening')
  await get('.course-map button[aria-expanded=false]').nth(1).click()
  await get('.course-map button[aria-expanded=false]').first().click()
  const urls = await get('.course-map a').evaluateAll((arr) => arr.map((a) => a.href))
  assert.equal(new Set(urls).size, 28)
  await click('1,600 Hz')
  await done()
  assert.match(await get('.readouts').innerText(), /0.625 ms/)
  await click('Expand Voltage over time')
  await get('dialog[open] canvas').waitFor()
  await page.keyboard.press('Escape')
  await get('dialog').waitFor({ state: 'detached' })
  await get('#preview .demo-links a').click()
  await checkPlots()
  assert.equal(await get('input[aria-label="Frequency"]').inputValue(), '1600')
  await shot('signal')
  const download = page.waitForEvent('download')
  await click('Export Voltage over time CSV')
  const csv = await readFile(await (await download).path(), 'utf8')
  assert.ok(csv.includes('Time (ms)') && csv.split('\n').length > 1000)
  await get('.backlink').click()
  await done()
  assert.equal(await get('input[aria-label="Frequency"]').inputValue(), '1600')
  await get('.quiz-list button').nth(0).click()
  await get('.response.mistake').waitFor()
  await get('.quiz-list button').nth(1).click()
  await get('.response.correct').waitFor()
  await click('Start challenge')
  await click('Check settings')
  await get('#challenge .mistake').waitFor()
  for (const [name, v] of [
    ['Frequency', '600'],
    ['Amplitude', '0.8'],
  ]) {
    const input = get('#challenge input[aria-label="' + name + '"]')
    await input.fill(v)
  }
  await click('Check settings')
  await get('#challenge .correct').waitFor()
  await shot('challenge')
  await page.reload()
  await get('.complete[aria-pressed=true]').waitFor()
  await get('.finish a.primary').click()
  await page.waitForURL(urls[1])
  await click('Dark mode')
  await page.keyboard.press('Control+k')
  await get('dialog input').fill('rotating arrow')
  await get('dialog input').press('Enter')
  await page.waitForURL(urls[9])
  await get('input[aria-label="Sample"]').waitFor()
  await checkPlots()
  await shot('IQ')
  await click('Play')
  await page.waitForFunction(() => document.querySelector('input[aria-label="Sample"]').value !== '0')
  await click('Pause')
  await click('Light mode')
  for (const [i, url] of urls.entries()) {
    await page.goto(url)
    await get('.course-map a[aria-current][href="#' + url.split('#')[1] + '"]').waitFor()
    await checkPlots()
    assert.ok(await get('#preview .knob').count())
    assert.ok((await get('#quiz .quiz-list button').count()) >= 2)
    assert.ok(await get('.references a').count())
    if ([6, 14, 21, 26].includes(i)) await shot('lesson-' + (i + 1))
    await page.setViewportSize({ width: 390, height: 850 })
    await checkPlots()
    if ([0, 9, 21].includes(i)) await shot('phone-' + (i + 1))
    await page.setViewportSize({ width: 1440, height: 960 })
    if (i === 4) {
      await click('Folded copy')
      const sampleRate = get('input[aria-label="Sample rate"]')
      await sampleRate.fill('8000')
      await sampleRate.press('Enter')
      await done()
      assert.equal(
        await page.getByRole('button', { name: 'Samples', exact: true }).getAttribute('aria-pressed'),
        'true',
      )
      await click('Reset')
      await done()
      assert.equal(
        await page.getByRole('button', { name: 'Folded copy', exact: true }).getAttribute('aria-pressed'),
        'true',
      )
    }
    await click('Start challenge')
    await click('Check settings')
    await get('#challenge .mistake').waitFor()
    await get('.solution summary').click()
    for (const li of await get('.solution li').all()) {
      const [label, answer] = (await li.innerText()).split(' to ')
      const field = get('#challenge [aria-label="' + label + '"]')
      await field.waitFor()
      if (await field.evaluate((el) => el.tagName === 'SELECT')) {
        await field.selectOption({ label: answer.trim() })
      } else {
        await field.fill(String(parseFloat(answer)))
      }
    }
    await click('Check settings')
    await get('#challenge .correct').waitFor()
  }
  console.log('Checked all 28 lessons at both widths and solved every challenge')
  await page.goto(urls[21])
  await get('h1').filter({ hasText: 'Five degrees off' }).waitFor()
  await done()
  await get('#preview .demo-links a').click()
  await page.getByText('Paused', { exact: true }).first().waitFor()
  await shot('handoff')
  const save = page.waitForEvent('download')
  await click('Save')
  const cfg = JSON.parse(await readFile(await (await save).path(), 'utf8'))
  assert.equal(cfg.ref.phase, 5)
  assert.equal(cfg.sources[0].jsr, 30)
  await get('.back-instrument').click()
  await checkPlots()
  await get('.mast nav a').last().click()
  await get('.catalog').waitFor()
  await shot('labs')
  const labs = await get('.catalog-title').evaluateAll((a) => a.map((l) => l.href))
  assert.equal(labs.length, 5)
  for (const [i, url] of labs.slice(0, 4).entries()) {
    await page.goto(url)
    await get('.bench h1')
      .filter({ hasText: ['Signal Playground', 'Fourier Lab', 'IQ Lab', 'Modulation Lab'][i] })
      .waitFor()
    await checkPlots()
    await get('select[aria-label="Lab preset"]').selectOption('1')
    await checkPlots()
    await shot('bench-' + i)
    await page.setViewportSize({ width: 390, height: 850 })
    await checkPlots()
    await page.setViewportSize({ width: 1440, height: 960 })
  }
  assert.deepEqual(errors, [])
  console.log('Learning browser verification passed')
} finally {
  await browser.close()
}
