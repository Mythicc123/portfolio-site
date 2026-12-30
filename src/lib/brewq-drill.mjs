// The recorded release drill the brewq card replays: the data the build accepts and what each step says. No file access.
import { isDate } from './status.mjs'

const PULL = /^https:\/\/github\.com\/Mythicc123\/brewq-gitops\/pull\/\d+$/
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/
const ORDER = ['merged', 'on_cluster', 'failing', 'pending', 'firing', 'rollback_started', 'rollback_merged', 'recovered']

const seconds = clock => clock.split(':').reduce((total, part) => total * 60 + Number(part), 0)
const count = (n, unit) => `${n} ${unit}${n === 1 ? '' : 's'}`

function elapsed(from, to) {
  const total = seconds(to) - seconds(from)
  if (total < 120) return count(total, 'second')
  const rest = total % 60
  return count(Math.floor(total / 60), 'minute') + (rest ? ` ${count(rest, 'second')}` : '')
}

export function validateDrill(data) {
  const fail = why => { throw new Error(`Release drill: ${why}`) }
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail('not an object')
  // isDate takes a date with a time, and checks that the day exists.
  if (typeof data.date !== 'string' || !isDate(`${data.date}T00:00:00Z`)) fail('date is not a real YYYY-MM-DD date')
  for (const field of ['bad_release', 'rollback']) {
    if (!PULL.test(data[field])) fail(`${field} is not a brewq-gitops pull request`)
  }
  ORDER.forEach((name, i) => {
    if (!CLOCK.test(data.times?.[name])) fail(`times.${name} is not HH:MM:SS`)
    // A drill that runs past midnight would need dates as well as times.
    if (i && seconds(data.times[name]) < seconds(data.times[ORDER[i - 1]])) fail(`times.${name} is before ${ORDER[i - 1]}`)
  })
  for (const name of ['bad_release', 'after_rollback']) {
    const { sent, failed } = data.menu_requests?.[name] ?? {}
    if (!(Number.isInteger(sent) && sent > 0 && Number.isInteger(failed) && failed >= 0 && failed <= sent)) {
      fail(`menu_requests.${name} needs whole numbers for sent and failed`)
    }
  }
  // The replay shows some requests failing, then all of them working, so the record has to say so too.
  const bad = data.menu_requests.bad_release
  if (!bad.failed || bad.failed === bad.sent) fail('menu_requests.bad_release needs some failures and some successes')
  if (data.menu_requests.after_rollback.failed) fail('menu_requests.after_rollback still has failures')
  return data
}

const day = new Intl.DateTimeFormat('en-AU', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' })

/** Each step: event time, hold in milliseconds (zero waits for a press), boxes, wires in order, sentence. */
export function brewqDrill(data) {
  const { date, bad_release, rollback, times: t, menu_requests: { bad_release: bad, after_rollback: good } } = validateDrill(data)
  return {
    date: day.format(new Date(`${date}T00:00:00Z`)),
    badRelease: bad_release,
    rollback,
    steps: [
      { time: t.merged, hold: 2300, boxes: 'git main', routes: 'merge', line: 'A bad release is merged. It makes some menu and order requests fail.' },
      { time: t.on_cluster, hold: 1550, boxes: 'argo kind', routes: 'poll sync', line: 'Argo CD puts it on the cluster.' },
      { time: t.failing, hold: 2100, boxes: 'pods', routes: '', line: `${bad.failed} of ${bad.sent} menu requests fail. Kubernetes doesn’t notice, because its health checks never ask for the menu.` },
      { time: t.pending, hold: 2500, boxes: 'prom rules', routes: 'metrics scrape evaluate', line: 'Prometheus sees the errors. The alert is pending.' },
      { time: t.firing, hold: 0, boxes: 'alert', routes: 'fire', line: 'The alert fires. Now someone has to act.' },
      { time: t.rollback_started, hold: 2150, boxes: 'git', routes: '', line: 'One command, make rollback, opens a pull request that undoes the release.' },
      { time: t.rollback_merged, hold: 1500, boxes: 'main', routes: 'merge', line: 'Its check passes and it merges.' },
      { time: t.recovered, hold: 2250, boxes: 'argo kind pods', routes: 'poll sync', line: `Argo CD puts the good version back. Then ${good.sent} of ${good.sent} menu requests work.` },
      { time: t.recovered, hold: 0, boxes: 'pods', routes: '', line: `${elapsed(t.firing, t.recovered)} from the alert to the good version back.` },
    ],
  }
}
