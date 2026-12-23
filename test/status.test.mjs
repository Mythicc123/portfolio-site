import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { formatSydney, loadStatus, validateStatus } from '../src/lib/status.mjs'
import { checkLaunch } from '../src/lib/launch.mjs'
import { collectStatus, fetchDeploy, pickRun, writeStatus } from '../scripts/fetch-status.mjs'

const NOW = new Date('2027-01-12T00:00:00Z')
const run = (over = {}) => ({
  head_branch: 'main', status: 'completed', event: 'push', conclusion: 'success',
  updated_at: '2027-01-11T10:00:00Z', head_sha: 'a1b2c3d4e5f6a7b8', ...over,
})
const answer = (body, status = 200) => ({ status, json: async () => body })

// A fake fetch that records every request and answers from `respond`.
function fake(respond = () => answer({ workflow_runs: [run()] })) {
  const calls = []
  const fetch = async (url, options) => {
    calls.push({ url: new URL(url), options })
    return respond(new URL(url), options)
  }
  return { fetch, calls }
}

const env = { STATUS_TOKEN: 'status-secret', GITHUB_TOKEN: 'github-secret' }
const collect = (fetch, over = {}) => collectStatus({ env, fetch, now: NOW, ...over })

for (const [conclusion, state] of [['success', 'passing'], ['failure', 'failing'], ['timed_out', 'failing'], ['startup_failure', 'failing']]) {
  test(`${conclusion} is ${state}`, async () => assert.equal((await pickRun([run({ conclusion })])).state, state))
}

for (const conclusion of ['skipped', 'neutral', 'stale', 'action_required']) {
  test(`${conclusion} is skipped for the next older run`, async () => {
    const picked = await pickRun([run({ conclusion, updated_at: '2027-01-11T12:00:00Z' }), run({ conclusion: 'failure' })])
    assert.deepEqual(picked, { state: 'failing', checked_at: '2027-01-11T10:00:00Z' })
  })
}

// GitHub says "cancelled" for a run that hit its time limit, one stopped by hand, and one replaced while it waited.
// The jobs tell them apart: one that began has steps.
const cancelledFirst = jobs => url => {
  if (!url.pathname.includes('/brewq-k8s/')) return answer({ workflow_runs: [run()] })
  if (url.pathname.endsWith('/jobs')) return jobs()
  return answer({ workflow_runs: [run({ id: 77, conclusion: 'cancelled', updated_at: '2027-01-11T12:00:00Z' }), run()] })
}
const k8s = async jobs => {
  const { fetch, calls } = fake(cancelledFirst(jobs))
  const { signals } = await collect(fetch)
  return { signal: signals.find(s => s.name === 'brewq-k8s'), calls }
}

test('a cancelled run that had started is unfinished, and never hides behind an older pass', async () => {
  const { signal, calls } = await k8s(() => answer({ jobs: [{ steps: [{ name: 'Set up job' }] }, { steps: [] }] }))
  assert.deepEqual(signal, { name: 'brewq-k8s', what: 'CI', state: 'unfinished', checked_at: '2027-01-11T12:00:00Z' })
  const asked = calls.filter(c => c.url.pathname.endsWith('/jobs'))
  assert.equal(asked.length, 1)
  assert.equal(asked[0].url.pathname, '/repos/Mythicc123/brewq-k8s/actions/runs/77/jobs')
  assert.equal(asked[0].options.headers.authorization, 'Bearer github-secret')
})

for (const [label, jobs] of [['no jobs', []], ['jobs without steps', [{ steps: [] }, {}]]]) {
  test(`a cancelled run with ${label} never started, so the next older run counts`, async () => {
    const { signal } = await k8s(() => answer({ jobs }))
    assert.equal(signal.state, 'passing')
    assert.equal(signal.checked_at, '2027-01-11T10:00:00Z')
  })
}

test('a live check started by hand never counts, because it may have checked a preview', async () => {
  const { fetch } = fake(() => answer({ workflow_runs: [
    run({ event: 'workflow_dispatch', updated_at: '2027-01-11T12:00:00Z' }),
    run({ event: 'schedule', conclusion: 'failure' }),
  ] }))
  const { signals } = await collect(fetch)
  const live = signals.find(s => s.name === 'ariaspresso.com.au')
  assert.equal(live.state, 'failing')
  assert.equal(live.checked_at, '2027-01-11T10:00:00Z')
})

test('a hand-started live check counts when its name says production, and never when it says preview', async () => {
  const byHand = (display_title, conclusion, updated_at) => run({ event: 'workflow_dispatch', display_title, conclusion, updated_at })
  const { fetch } = fake(() => answer({ workflow_runs: [
    byHand('Live site check (preview)', 'success', '2027-01-11T14:00:00Z'),
    byHand('Live site check', 'success', '2027-01-11T13:00:00Z'),
    byHand('Live site check (production)', 'failure', '2027-01-11T12:00:00Z'),
    run(),
  ] }))
  const { signals } = await collect(fetch)
  const live = signals.find(s => s.name === 'ariaspresso.com.au')
  assert.equal(live.state, 'failing')
  assert.equal(live.checked_at, '2027-01-11T12:00:00Z')
})

test('only hand-started live checks is an error, not a pass', async () => {
  const { fetch } = fake(url => answer({ workflow_runs: [
    run({ event: url.pathname.includes('live-site-check') ? 'workflow_dispatch' : 'push' }),
  ] }))
  await assert.rejects(collect(fetch), /ariaspresso\.com\.au: no usable run/)
})

test('runs from other branches, runs still going and pull requests are ignored', async () => {
  const picked = await pickRun([
    run({ head_branch: 'dev', conclusion: 'failure' }),
    run({ status: 'in_progress', conclusion: null }),
    run({ event: 'pull_request', conclusion: 'failure' }),
    run(),
  ])
  assert.equal(picked.state, 'passing')
})

test('the signals come out in page order, and a local run has no deploy', async () => {
  const data = await collect(fake().fetch)
  assert.deepEqual(data.signals.map(s => s.name),
    ['ariaspresso.com.au', 'brewq-service', 'brewq-k8s', 'brewq-observability', 'brewq-gitops'])
  assert.equal(data.generated_at, NOW.toISOString())
  assert.ok(!('sample' in data))
  assert.ok(data.signals.every(s => !('note' in s)))
})

test('each token goes only where it belongs', async () => {
  const { fetch, calls } = fake()
  await collect(fetch)
  assert.equal(calls.length, 5)
  for (const { url, options } of calls) {
    const privateRepo = url.pathname.includes('/ariaspresso-site/')
    assert.equal(options.headers.authorization, `Bearer ${privateRepo ? env.STATUS_TOKEN : env.GITHUB_TOKEN}`)
    assert.equal(url.host, 'api.github.com')
    assert.equal(url.searchParams.get('branch'), 'main')
    assert.equal(options.redirect, 'error')
    assert.ok(options.signal instanceof AbortSignal)
  }
})

test('without tokens nothing is authorised, and GITHUB_TOKEN never stands in for STATUS_TOKEN', async () => {
  const none = fake()
  await collect(none.fetch, { env: {} })
  assert.ok(none.calls.every(c => !('authorization' in c.options.headers)))

  const one = fake()
  await collect(one.fetch, { env: { GITHUB_TOKEN: 'github-secret' } })
  const privateCall = one.calls.find(c => c.url.pathname.includes('/ariaspresso-site/'))
  assert.ok(!('authorization' in privateCall.options.headers))
})

test('a push deploy is now, with the short commit', async () => {
  const { fetch, calls } = fake()
  const deploy = await fetchDeploy({ env: { GITHUB_EVENT_NAME: 'push', GITHUB_SHA: 'a1b2c3d4e5f6' }, fetch, now: NOW })
  assert.deepEqual(deploy, { name: 'This site', what: 'Last deploy', state: 'deployed', checked_at: NOW.toISOString(), commit: 'a1b2c3d' })
  assert.equal(calls.length, 0)
})

test('any other build takes the newest successful push deploy', async () => {
  const { fetch, calls } = fake(() => answer({ workflow_runs: [run({ event: 'workflow_dispatch', head_sha: 'ffffffffff' }), run()] }))
  const deploy = await fetchDeploy({ env: { GITHUB_REPOSITORY: 'owner/site', ...env }, fetch, now: NOW })
  assert.equal(deploy.commit, 'a1b2c3d')
  assert.equal(deploy.checked_at, '2027-01-11T10:00:00Z')
  assert.match(calls[0].url.pathname, /owner\/site\/actions\/workflows\/deploy\.yml\/runs/)
  assert.equal(calls[0].options.headers.authorization, 'Bearer github-secret')
})

const onBrewq = response => url => url.pathname.includes('/brewq-k8s/') ? response(url) : answer({ workflow_runs: [run()] })
const broken = {
  'a network error': () => { throw new TypeError('Headers.append: "Bearer status-secret" is invalid') },
  'a non-200 answer': () => answer({ message: 'secret body' }, 403),
  'a body that is not JSON': () => ({ status: 200, json: async () => { throw new SyntaxError('secret body') } }),
  'an unexpected shape': () => answer({ runs: [] }),
  'a run that is not a run': () => answer({ workflow_runs: [null] }),
  'an unknown conclusion': () => answer({ workflow_runs: [run({ conclusion: 'mystery' })] }),
  'a bad date': () => answer({ workflow_runs: [run({ updated_at: 'yesterday' })] }),
  'a date that does not exist': () => answer({ workflow_runs: [run({ updated_at: '2027-02-30T10:00:00Z' })] }),
  'no runs': () => answer({ workflow_runs: [] }),
  'only skipped runs': () => answer({ workflow_runs: [run({ conclusion: 'skipped' })] }),
  'a cancelled run without an id': () => answer({ workflow_runs: [run({ conclusion: 'cancelled' }), run()] }),
  'jobs that cannot be read': url => url.pathname.endsWith('/jobs') ? answer({ message: 'secret body' }, 403) : answer({ workflow_runs: [run({ id: 77, conclusion: 'cancelled' }), run()] }),
  'jobs in an unexpected shape': url => url.pathname.endsWith('/jobs') ? answer({ secret: 'body' }) : answer({ workflow_runs: [run({ id: 77, conclusion: 'cancelled' }), run()] }),
}

for (const [label, response] of Object.entries(broken)) {
  test(`fails closed on ${label}: names the signal, writes nothing`, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'status-'))
    const fresh = join(dir, 'fresh.json')
    const old = join(dir, 'old.json')
    writeFileSync(old, 'keep me')
    for (const file of [fresh, old]) {
      await assert.rejects(writeStatus(file, { env, now: NOW, fetch: fake(onBrewq(response)).fetch }), error => {
        assert.match(error.message, /^brewq-k8s: /)
        assert.doesNotMatch(error.message, /secret|Bearer/)
        return true
      })
    }
    assert.ok(!existsSync(fresh))
    assert.equal(readFileSync(old, 'utf8'), 'keep me')
  })
}

test('a failing deploy lookup or a bad commit id also fails closed', async () => {
  const lookup = fake(url => url.pathname.includes('deploy.yml') ? answer({}, 404) : answer({ workflow_runs: [run()] }))
  await assert.rejects(collect(lookup.fetch, { env: { GITHUB_REPOSITORY: 'owner/site' } }), /^Error: This site: GitHub answered 404/)
  await assert.rejects(collect(fake().fetch, { env: { GITHUB_EVENT_NAME: 'push' } }), /^Error: This site: /)
})

test('a good run writes a file the build accepts', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'status-')), 'nested', 'current.json')
  await writeStatus(file, { env, now: NOW, fetch: fake().fetch })
  assert.equal(loadStatus(file).signals.length, 5)
})

test('Sydney times in summer and winter time', () => {
  const made = '2027-06-01T00:00:00Z'
  assert.equal(formatSydney('2027-01-11T19:05:00Z', made), '06:05, Tue 12 Jan')
  assert.equal(formatSydney('2027-06-10T20:05:00Z', made), '06:05, Fri 11 Jun')
  // Daylight saving ends 4 Apr 2027 (03:00 back to 02:00) and starts 3 Oct 2027.
  assert.equal(formatSydney('2027-04-03T15:30:00Z', made), '02:30, Sun 4 Apr')
  assert.equal(formatSydney('2027-04-03T16:30:00Z', made), '02:30, Sun 4 Apr')
  assert.equal(formatSydney('2027-10-02T15:59:00Z', made), '01:59, Sun 3 Oct')
  assert.equal(formatSydney('2027-10-02T16:00:00Z', made), '03:00, Sun 3 Oct')
  assert.equal(formatSydney('2027-09-01T14:00:00Z', made), '00:00, Thu 2 Sep')
})

test('the year shows only when it differs, judged in Sydney', () => {
  assert.equal(formatSydney('2026-12-30T01:00:00Z', '2027-01-02T00:00:00Z'), '12:00, Wed 30 Dec 2026')
  // Already 1 January in Sydney, though still 31 December in UTC.
  assert.equal(formatSydney('2026-12-31T14:00:00Z', '2027-01-02T00:00:00Z'), '01:00, Fri 1 Jan')
  assert.equal(formatSydney('2026-12-31T12:00:00Z', '2026-12-31T14:00:00Z'), '23:00, Thu 31 Dec 2026')
})

test('the build refuses a missing or invalid status file with a clear message', () => {
  assert.throws(() => loadStatus('no/such.json'), /Status file not found: no\/such\.json/)
  const file = join(mkdtempSync(join(tmpdir(), 'status-')), 'bad.json')
  writeFileSync(file, '{"generated_at":"soon","signals":[]}')
  assert.throws(() => loadStatus(file), /Status file is invalid: .*generated_at/)
  assert.throws(() => validateStatus({ generated_at: NOW.toISOString(), signals: [{ name: 'x', what: 'CI', state: 'deployed', checked_at: NOW.toISOString() }] }), /without a commit/)
})

test('launch switch: refuses without the CV, and with sample data', () => {
  const siteUrl = 'https://example.com'
  assert.throws(() => checkLaunch({ siteUrl, cvExists: false, sample: false }), /meeko-estores-cv\.pdf is missing/)
  assert.throws(() => checkLaunch({ siteUrl, cvExists: true, sample: true }), /sample/)
  assert.doesNotThrow(() => checkLaunch({ siteUrl, cvExists: true, sample: undefined }))
  assert.doesNotThrow(() => checkLaunch({ siteUrl: undefined, cvExists: false, sample: true }))
})
