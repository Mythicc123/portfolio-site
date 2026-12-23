// Real builds of the three sample states, each into its own folder, plus one with the launch switch on.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

for (const state of ['passing', 'failing', 'stale']) {
  const env = { ...process.env, STATUS_FILE: `test/fixtures/${state}.json`, ASTRO_TELEMETRY_DISABLED: '1' }
  delete env.SITE_URL
  execFileSync('npx', ['astro', 'build', '--outDir', `dist-test/${state}`], { env, stdio: 'inherit' })
}

// A launched build refuses sample data, so it gets the passing fixture without its sample mark.
const { sample, ...status } = JSON.parse(readFileSync('test/fixtures/passing.json', 'utf8'))
mkdirSync('dist-test', { recursive: true })
writeFileSync('dist-test/launched.json', JSON.stringify(status))
execFileSync('npx', ['astro', 'build', '--outDir', 'dist-test/launched'], {
  env: { ...process.env, STATUS_FILE: 'dist-test/launched.json', SITE_URL: 'https://portfolio.example', ASTRO_TELEMETRY_DISABLED: '1' },
  stdio: 'inherit',
})
