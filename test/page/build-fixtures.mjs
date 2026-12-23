// Real builds of the three sample states, each into its own folder.
import { execFileSync } from 'node:child_process'

for (const state of ['passing', 'failing', 'stale']) {
  const env = { ...process.env, STATUS_FILE: `test/fixtures/${state}.json`, ASTRO_TELEMETRY_DISABLED: '1' }
  delete env.SITE_URL
  execFileSync('npx', ['astro', 'build', '--outDir', `dist-test/${state}`], { env, stdio: 'inherit' })
}
