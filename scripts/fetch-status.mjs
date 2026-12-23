// Writes status/current.json from GitHub Actions runs. Fails closed: any doubt and nothing is written.
import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DEFAULT_STATUS_FILE, isDate, validateStatus } from '../src/lib/status.mjs'

const OWNER = 'Mythicc123'
const checkedProduction = run => ['push', 'schedule'].includes(run.event) ||
  (run.event === 'workflow_dispatch' && run.display_title === 'Live site check (production)')

export const SIGNALS = [
  // Runs after a deploy and on the daily timer always check the real site. One started by hand can be
  // pointed at a preview, so it counts only when its name says production.
  { name: 'ariaspresso.com.au', what: 'Live site check', repo: `${OWNER}/ariaspresso-site`, workflow: 'live-site-check.yml', token: 'STATUS_TOKEN', counts: checkedProduction },
  ...['brewq-service', 'brewq-k8s', 'brewq-observability', 'brewq-gitops'].map(repo => (
    { name: repo, what: 'CI', repo: `${OWNER}/${repo}`, workflow: 'ci.yml', token: 'GITHUB_TOKEN' }
  )),
]

const STATE = { success: 'passing', failure: 'failing', timed_out: 'failing', startup_failure: 'failing' }
const SKIPPED = ['cancelled', 'skipped', 'neutral', 'stale', 'action_required']
const TIMEOUT_MS = 15_000

// Messages here are fixed text. Errors from fetch can quote a header, so they are never passed on.
async function getRuns({ repo, workflow, query, token, fetch }) {
  const url = `https://api.github.com/repos/${repo}/actions/workflows/${workflow}/runs?${new URLSearchParams(query)}`
  const headers = {
    accept: 'application/vnd.github+json',
    'user-agent': 'portfolio-site-status',
    'x-github-api-version': '2022-11-28',
  }
  if (token) headers.authorization = `Bearer ${token}`

  let response
  try {
    response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch {
    throw new Error('the request failed or timed out')
  }
  if (response.status !== 200) throw new Error(`GitHub answered ${response.status}`)

  let body
  try {
    body = await response.json()
  } catch {
    throw new Error('the answer was not JSON')
  }
  if (!Array.isArray(body?.workflow_runs)) throw new Error('the answer had an unexpected shape')
  return body.workflow_runs
}

/** The newest run (GitHub lists newest first) on main that says passing or failing. */
export function pickRun(runs, counts = () => true) {
  for (const run of runs) {
    if (!run || typeof run.head_branch !== 'string' || typeof run.status !== 'string') {
      throw new Error('a run had an unexpected shape')
    }
    // A pull request from a fork's own "main" is not this repo's main.
    if (run.head_branch !== 'main' || run.status !== 'completed' || String(run.event).startsWith('pull_request')) continue
    if (!counts(run)) continue
    if (SKIPPED.includes(run.conclusion)) continue
    if (!Object.hasOwn(STATE, run.conclusion)) throw new Error('a run had an unknown conclusion')
    if (!isDate(run.updated_at)) throw new Error('a run had a bad date')
    return { state: STATE[run.conclusion], checked_at: run.updated_at }
  }
  throw new Error('no usable run')
}

export async function fetchSignal(signal, { env, fetch }) {
  const runs = await getRuns({
    repo: signal.repo,
    workflow: signal.workflow,
    query: { branch: 'main', status: 'completed', per_page: '50' },
    token: env[signal.token],
    fetch,
  })
  return { name: signal.name, what: signal.what, ...pickRun(runs, signal.counts) }
}

const shortSha = sha => {
  if (typeof sha !== 'string' || !/^[0-9a-f]{7,64}$/i.test(sha)) throw new Error('the commit id is missing or malformed')
  return sha.slice(0, 7)
}

/** This site's last deploy, or null on a local run. */
export async function fetchDeploy({ env, fetch, now }) {
  const signal = { name: 'This site', what: 'Last deploy', state: 'deployed' }
  if (env.GITHUB_EVENT_NAME === 'push') {
    return { ...signal, checked_at: now.toISOString(), commit: shortSha(env.GITHUB_SHA) }
  }
  if (!env.GITHUB_REPOSITORY) return null

  const runs = await getRuns({
    repo: env.GITHUB_REPOSITORY,
    workflow: 'deploy.yml',
    query: { branch: 'main', event: 'push', status: 'success', per_page: '20' },
    token: env.GITHUB_TOKEN,
    fetch,
  })
  const run = runs.find(r => r?.head_branch === 'main' && r.event === 'push' && r.status === 'completed' && r.conclusion === 'success')
  if (!run) throw new Error('no usable run')
  if (!isDate(run.updated_at)) throw new Error('a run had a bad date')
  return { ...signal, checked_at: run.updated_at, commit: shortSha(run.head_sha) }
}

export async function collectStatus({ env = process.env, fetch = globalThis.fetch, now = new Date() } = {}) {
  const named = async (name, work) => {
    try {
      return await work
    } catch (error) {
      throw new Error(`${name}: ${error.message}`)
    }
  }
  const signals = await Promise.all(SIGNALS.map(s => named(s.name, fetchSignal(s, { env, fetch }))))
  const deploy = await named('This site', fetchDeploy({ env, fetch, now }))
  if (deploy) signals.push(deploy)
  return validateStatus({ generated_at: now.toISOString(), signals })
}

export async function writeStatus(file, options) {
  const data = await collectStatus(options)
  const target = resolve(file)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(`${target}.tmp`, `${JSON.stringify(data, null, 2)}\n`)
  renameSync(`${target}.tmp`, target)
  return data
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.env.STATUS_FILE || DEFAULT_STATUS_FILE
  try {
    const data = await writeStatus(file)
    for (const s of data.signals) console.log(`${s.name}: ${s.state} (${s.checked_at})`)
    console.log(`Wrote ${file}`)
  } catch (error) {
    console.error(`Status not written. ${error.message}`)
    process.exitCode = 1
  }
}
