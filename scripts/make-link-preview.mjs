// Makes public/link-preview.png (1200x630) from the built hero. Run "npm run build:sample" first.
import { spawn } from 'node:child_process'
import { chromium } from '@playwright/test'

const port = 4620
const server = spawn(process.execPath, ['test/page/serve.mjs', 'dist', String(port)], { stdio: 'inherit' })
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, colorScheme: 'light', reducedMotion: 'reduce' })
  for (let tries = 0; ; tries++) {
    try { await page.goto(`http://localhost:${port}/`); break } catch (error) {
      if (tries > 20) throw error
      await new Promise(done => setTimeout(done, 100))
    }
  }
  // The hero alone, filling the frame, without the links.
  await page.addStyleTag({ content: `
    .front { height: 630px; overflow: hidden; display: flex; align-items: center }
    .front .links { visibility: hidden; height: 0; min-height: 0; padding: 0; overflow: hidden; border: 0; border-top: 1px solid; margin-bottom: 14px }
    main, footer { display: none }
  ` })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: 'public/link-preview.png' })
} finally {
  await browser?.close()
  server.kill()
}
