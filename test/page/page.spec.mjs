import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { readFileSync, readdirSync } from 'node:fs'
import { brewqDrill } from '../../src/lib/brewq-drill.mjs'

const origin = { passing: 'http://localhost:4611', failing: 'http://localhost:4612', stale: 'http://localhost:4613' }
const made = state => Date.parse(JSON.parse(readFileSync(`test/fixtures/${state}.json`, 'utf8')).generated_at)
const HOUR = 60 * 60 * 1000
const CV = '/meeko-estores-cv.pdf'
const drill = brewqDrill(JSON.parse(readFileSync('src/data/brewq-drill.json', 'utf8')))
const { steps } = drill

// The clock is set before the page loads, so the fixtures never age.
async function open(page, state = 'passing', age = HOUR, path = '/') {
  await page.clock.install({ time: made(state) + age })
  await page.goto(origin[state] + path)
  await page.evaluate(() => document.fonts.ready)
}

const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

// Sizes as drawn, so lettering inside a scaled drawing is measured too.
const smallText = page => page.evaluate(() => {
  const found = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent.trim()
    const element = walker.currentNode.parentElement
    if (!text || element.closest('script,style,title,desc') || !element.getClientRects().length) continue
    const scale = element instanceof SVGElement ? element.getScreenCTM().a : 1
    const size = parseFloat(getComputedStyle(element).fontSize) * scale
    if (size < 13) found.push(`${text} (${size.toFixed(1)}px)`)
  }
  return found
})

for (const state of ['passing', 'failing', 'stale']) {
  for (const width of [320, 375, 768, 1280]) {
    test(`${state} at ${width}: no sideways scroll, 44px targets, no small text`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 })
      await open(page, state, state === 'stale' ? 72 * HOUR : HOUR)
      expect(await sideways(page)).toBe(0)
      const small = await page.locator('a:visible, button:visible').evaluateAll(all => all
        .map(e => [e.textContent.trim(), e.getBoundingClientRect()])
        .filter(([, r]) => r.width < 43.9 || r.height < 43.9)
        .map(([name, r]) => `${name} ${r.width}x${r.height}`))
      expect(small).toEqual([])
      expect(await smallText(page)).toEqual([])
    })
  }
}

test('lettering stays 13px or more either side of each drawing breakpoint', async ({ page }) => {
  await open(page)
  for (const width of [639, 640, 679, 680, 959, 960, 1059, 1060, 1099, 1100]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await smallText(page), `at ${width}`).toEqual([])
    expect(await sideways(page), `at ${width}`).toBe(0)
  }
})

test('one h1, and headings in order', async ({ page }) => {
  await open(page)
  const levels = await page.locator('h1,h2,h3,h4,h5,h6').evaluateAll(all => all.map(h => Number(h.tagName[1])))
  expect(levels.filter(l => l === 1)).toHaveLength(1)
  expect(levels[0]).toBe(1)
  levels.slice(1).forEach((level, i) => expect(level - levels[i]).toBeLessThanOrEqual(1))
})

for (const state of ['passing', 'failing', 'stale']) {
  for (const colorScheme of ['light', 'dark']) {
    test(`axe is clean on the ${state} build in ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await open(page, state, state === 'stale' ? 72 * HOUR : HOUR)
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
    })
  }
}

test('the 404 page is in the same look, unindexed and clean', async ({ page }) => {
  await open(page, 'passing', HOUR, '/no-such-page')
  await expect(page.locator('h1')).toHaveText('Meeko Estores')
  await expect(page.locator('h2')).toHaveText('Page not found')
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('the theme switch changes the look and keeps the choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await open(page)
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  const light = await background()
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const dark = await background()
  expect(dark).not.toBe(light)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  expect(await background()).toBe(dark)
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible()
})

test('without JavaScript everything reads, the switch is hidden and the device decides', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, colorScheme: 'dark' })
  const page = await context.newPage()
  await page.goto(origin.passing)
  await expect(page.locator('[data-theme-toggle]')).toBeHidden()
  await expect(page.locator('#brewq button:visible')).toHaveCount(0)
  await expect(page.locator('.checks li')).toHaveCount(6)
  for (const part of ['.front', '.checks', '#cart', '#brewq', '#lightrag', '.answer-test', '#blue-green', '#skills', '#background', 'footer']) {
    await expect(page.locator(part)).toBeVisible()
  }
  await expect(page.locator('.drawing svg:visible')).toHaveCount(5)
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(20, 20, 19)')
  await context.close()
})

test('the trace runs once in view, and not at all with reduced motion', async ({ page }) => {
  await open(page)
  await page.locator('#cart .drawing').scrollIntoViewIfNeeded()
  await expect(page.locator('#cart .drawing')).toHaveClass(/trace/)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await page.locator('#cart .drawing').scrollIntoViewIfNeeded()
  await expect(page.locator('.trace')).toHaveCount(0)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
  await expect(page.locator('#cart .drawing svg:visible')).toBeVisible()
})

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`brewq waits for a rollback and replays the drill with motion set to ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await open(page)
    await page.clock.pauseAt(made('passing') + 2 * HOUR)
    const card = page.locator('#brewq')
    const button = card.locator('.replay button')
    const line = card.locator('[aria-live="polite"]')
    await button.focus()
    await button.press('Enter')
    const step = async (ms, time, text) => {
      await page.clock.runFor(ms)
      await expect(card.locator('time')).toHaveText(time)
      await expect(line).toHaveText(text)
      await expect(button).toBeFocused()
      if (reducedMotion === 'reduce') expect(await card.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0)
    }
    for (const { time, hold, line: text } of steps.slice(0, 4)) {
      await step(0, time, text)
      await page.clock.runFor(hold)
    }
    await step(0, steps[4].time, steps[4].line)
    await page.clock.fastForward(60_000)
    await expect(button).toHaveText('Roll it back')
    await expect(card.locator('time')).toHaveText(steps[4].time)
    await button.press('Space')
    for (const { time, hold, line: text } of steps.slice(5, 8)) {
      await step(0, time, text)
      await page.clock.runFor(hold)
    }
    await step(0, steps[8].time, steps[8].line)
    await expect(button).toHaveText('Play it again')
    await expect(card.locator('.proof a')).toHaveText(['The bad release', 'The rollback'])
    for (const [i, url] of [drill.badRelease, drill.rollback].entries()) {
      await expect(card.locator('.proof a').nth(i)).toHaveAttribute('href', url)
    }
    await button.press('Enter')
    await expect(card.locator('time')).toHaveText(steps[0].time)
  })
}

test('brewq can pause mid-step and resume without skipping a release', async ({ page }) => {
  await open(page)
  await page.clock.pauseAt(made('passing') + 2 * HOUR)
  const button = page.locator('#brewq .replay button')
  await button.dblclick()
  await expect(button).toHaveText('Pause')
  await page.clock.runFor(1800)
  await button.press('Enter')
  await page.clock.fastForward(30_000)
  await expect(button).toHaveText('Resume')
  await expect(page.locator('#brewq time')).toHaveText(steps[0].time)
  await button.press('Enter')
  await page.clock.runFor(500)
  await expect(page.locator('#brewq time')).toHaveText(steps[1].time)
})

for (const width of [320, 375, 768, 1280, 1440]) {
  test(`brewq at ${width}: the replay stays put and fits the screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 })
    await open(page)
    await page.clock.pauseAt(made('passing') + 2 * HOUR)
    const card = page.locator('#brewq')
    const start = card.getByRole('button', { name: 'Break it' })
    await start.evaluate(el => el.scrollIntoView({ block: 'center' }))
    const position = () => card.evaluate(el => [scrollY, el.getBoundingClientRect().height])
    const before = await position()
    await start.click()
    const player = card.locator('.replay')
    const top = await player.evaluate(el => el.getBoundingClientRect().top)
    for (const ms of [0, ...steps.slice(0, 8).map(s => s.hold)]) {
      await page.clock.runFor(ms)
      expect(await sideways(page)).toBe(0)
      expect(await position()).toEqual(before)
      expect(await player.evaluate(el => el.getBoundingClientRect().top)).toBe(top)
      if (width < 1100) {
        await expect(player).toBeInViewport({ ratio: 0.99 })
        await expect(card.locator('dialog .diagram')).toBeInViewport({ ratio: 0.99 })
      }
      if (await player.getByRole('button', { name: 'Roll it back' }).isVisible()) await player.locator('button').click()
    }
    await expect(player.locator('button')).toHaveText('Play it again')
    expect(await smallText(page)).toEqual([])
  })
}

test('the stale warning appears after 26 hours and not before', async ({ page }) => {
  const warning = page.getByText('These checks were collected more than 26 hours ago.')
  await open(page, 'stale', 26 * HOUR - 60_000)
  await expect(page.locator('.checks li i')).toHaveCount(6)
  await expect(warning).toHaveCount(0)

  // The clock keeps running after install, so jump well clear of the edge.
  await page.clock.setSystemTime(made('stale') + 26 * HOUR + 60_000)
  await page.reload()
  await expect(warning).toBeVisible()
  await expect(page.locator('.checks')).toHaveAttribute('data-stale', '')
  await expect(page.locator('.checks li i')).toHaveCount(0)
  await expect(page.locator('.checks li').first()).toContainText('was passing at 06:05, Tue 12 Jan')
})

test('the strip shows the failing state, its note and the sample label', async ({ page }) => {
  await open(page, 'failing')
  const first = page.locator('.checks li').first()
  await expect(first).toHaveClass('failing')
  await expect(first).toContainText('failing at 06:05, Wed 13 Jan')
  await expect(first.locator('strong')).toHaveText('An issue is open')
  await expect(page.locator('.checks small')).toHaveText('sample data')
  await expect(page.locator('.checks li').last()).toContainText('Last deploy, a1b2c3d')
})

test('a check that didn’t finish gets the warning mark and colour, not a tick', async ({ page }) => {
  const look = item => item.evaluate(li => ({ mark: li.querySelector('path').getAttribute('d'), color: getComputedStyle(li.querySelector('i')).color }))
  await open(page, 'failing')
  const [failing, unfinished, passing] = [0, 1, 2].map(i => page.locator('.checks li').nth(i))
  await expect(unfinished).toHaveClass('unfinished')
  await expect(unfinished).toContainText('didn’t finish at 19:42, Sun 10 Jan')
  expect(await look(unfinished)).toEqual(await look(failing))
  expect(await look(unfinished)).not.toEqual(await look(passing))
})

test('on a stale page a check that didn’t finish doesn’t read "was didn’t finish"', async ({ page }) => {
  await open(page, 'failing', 72 * HOUR)
  await expect(page.locator('.checks li').nth(1)).toContainText('didn’t finish at')
  await expect(page.locator('.checks li').nth(1)).not.toContainText('was')
  await expect(page.locator('.checks li').first()).toContainText('was failing at')
})

test('the LightRAG card shows its answer test and links the questions', async ({ page }) => {
  await open(page)
  const card = page.locator('#lightrag .answer-test')
  await expect(card.locator('h4')).toHaveText('Answer test')
  await expect(card.locator('li')).toHaveText(['Known answers 15 of 16 right', 'Trick questions 4 of 4 spotted', 'Right document first 12 of 16'])
  await expect(card.locator('p')).toHaveText('30 Dec 2026, LightRAG 1.5.8 with qwen3.5:9b, a free model on my Mac. The AWS setup uses a different model, and this test hasn’t run there.')
  await expect(card.getByRole('link', { name: 'Questions and answers' })).toHaveAttribute('href', 'https://github.com/Mythicc123/portfolio-site/blob/main/docs/lightrag-answer-test-2026-12-30.md')
})

test('no 404s but the CV, and every reference on the page resolves', async ({ page, request }) => {
  const missing = []
  page.on('response', r => { if (r.status() >= 400) missing.push(new URL(r.url()).pathname) })
  await open(page)
  await page.waitForLoadState('networkidle')
  const links = await page.locator('a[href], link[href]').evaluateAll(all => all.map(e => e.getAttribute('href')))
  for (const href of links.filter(h => h.startsWith('/') && h !== CV)) {
    expect((await request.get(origin.passing + href)).status(), href).toBe(200)
  }
  expect(missing).toEqual([])
  expect(links.filter(h => h === CV)).toHaveLength(2)

  const broken = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map(e => e.id)
    const wanted = []
    for (const e of document.querySelectorAll('*')) {
      for (const { name, value } of e.attributes) {
        if (name === 'href' && value.startsWith('#')) wanted.push(value.slice(1))
        if (name === 'aria-labelledby') wanted.push(...value.split(' '))
        const url = /^url\(#(.+)\)$/.exec(value)
        if (url) wanted.push(url[1])
      }
    }
    return { duplicates: ids.filter((id, i) => ids.indexOf(id) !== i), dangling: wanted.filter(id => !ids.includes(id)) }
  })
  expect(broken).toEqual({ duplicates: [], dangling: [] })
})

test('an unlaunched build is private and has no placeholder lines', async ({ page }) => {
  await open(page)
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex')
  await expect(page.locator('link[rel=canonical], meta[property^="og:"], meta[name^="twitter:"]')).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText('to come')
})

test('a launched build can be found and shared, and its CV opens', async ({ page, request }) => {
  const site = 'http://localhost:4614'
  await page.goto(site)
  await expect(page.locator('meta[name=robots]')).toHaveCount(0)
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://portfolio.example/')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://portfolio.example/link-preview.png')
  expect((await request.get(`${site}/link-preview.png`)).headers()['content-type']).toBe('image/png')
  const links = await page.locator('a.cv').evaluateAll(all => all.map(a => a.href))
  expect(links).toEqual([site + CV, site + CV])
  const cv = await request.get(links[0])
  expect(cv.status()).toBe(200)
  expect((await cv.body()).subarray(0, 5).toString()).toBe('%PDF-')
  await page.goto(`${site}/404.html`)
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex')
})

test('HTML, CSS and JS together stay under 100 KB without the font', () => {
  const root = 'dist-test/passing'
  const bytes = readdirSync(root, { recursive: true })
    .filter(file => file === 'index.html' || /\.(css|js)$/.test(file))
    .reduce((sum, file) => sum + readFileSync(`${root}/${file}`).length, 0)
  expect(bytes).toBeLessThan(100 * 1024)
})

test('project index links straight to the five results without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })
  try {
    await page.goto(origin.passing)
    const links = page.getByRole('navigation', { name: 'Jump to a project' }).getByRole('link')
    const evidence = [
      ['cart', 'real orders for Sunday pickup'],
      ['brewq', 'Six failure drills are ready to run'],
      ['lightrag', 'GitHub Actions signed in to AWS through OIDC, so it needed no stored AWS access keys.'],
      ['blue-green', 'no requests failed across 20 switches'],
      ['mcp', 'Four TypeScript servers'],
    ]
    expect(await links.count()).toBe(evidence.length)
    // The space matters where the grid doesn't: copied text, a search result, a page read without its styles.
    expect(await links.first().evaluate((el) => el.textContent)).toBe('aria’spresso Sunday orders taken online')
    for (const [index, [id, fact]] of evidence.entries()) {
      const link = links.nth(index)
      await expect(link).toHaveAttribute('href', '#' + id)
      await link.click()
      const project = page.locator('#' + id)
      await expect(project).toBeInViewport()
      await expect(project).toContainText(fact)
    }
  } finally {
    await page.close()
  }
})
