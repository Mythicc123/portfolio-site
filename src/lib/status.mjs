// Status data: the shape the build accepts and how its times are written. No dependencies.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const DEFAULT_STATUS_FILE = 'status/current.json'
const STATES = ['passing', 'failing', 'unfinished', 'deployed']
const ISO = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d+)?)?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)$/

export function isDate(value) {
  if (typeof value !== 'string') return false
  const match = ISO.exec(value)
  if (!match || Number.isNaN(Date.parse(value))) return false
  // Date.parse rolls 31 April over to May, so check the day exists.
  const [year, month, day] = match.slice(1, 4).map(Number)
  return month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate()
}

const isText = value => typeof value === 'string' && value.trim() !== ''

/**
 * @typedef {{ name: string, what: string, state: string, checked_at: string, note?: string, commit?: string }} Signal
 * @typedef {{ generated_at: string, sample?: boolean, signals: Signal[] }} Status
 */

/** @returns {Status} */
export function validateStatus(data) {
  const fail = why => { throw new Error(why) }
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail('not an object')
  if (!isDate(data.generated_at)) fail('generated_at is not a valid date')
  if (data.sample !== undefined && typeof data.sample !== 'boolean') fail('sample is not true or false')
  if (!Array.isArray(data.signals) || data.signals.length === 0) fail('signals is missing or empty')
  data.signals.forEach((signal, i) => {
    const at = `signals[${i}]`
    if (!signal || typeof signal !== 'object') fail(`${at} is not an object`)
    if (!isText(signal.name) || !isText(signal.what)) fail(`${at} needs a name and what`)
    if (!STATES.includes(signal.state)) fail(`${at} has an unknown state`)
    if (!isDate(signal.checked_at)) fail(`${at} has an invalid checked_at`)
    if (signal.note !== undefined && !isText(signal.note)) fail(`${at} has an invalid note`)
    if (signal.commit !== undefined && !isText(signal.commit)) fail(`${at} has an invalid commit`)
    if (signal.state === 'deployed' && !isText(signal.commit)) fail(`${at} is a deploy without a commit`)
  })
  return data
}

export function loadStatus(file = process.env.STATUS_FILE || DEFAULT_STATUS_FILE) {
  const help = 'Run "npm run status" to collect it, or "npm run build:sample" for sample data.'
  let text
  try {
    text = readFileSync(resolve(file), 'utf8')
  } catch {
    throw new Error(`Status file not found: ${file}. ${help}`)
  }
  try {
    return validateStatus(JSON.parse(text))
  } catch (error) {
    throw new Error(`Status file is invalid: ${file} (${error.message}). ${help}`)
  }
}

// en-US gives three-letter names for every month; the parts are put in order by hand.
const sydney = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Australia/Sydney',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

const parts = iso => Object.fromEntries(sydney.formatToParts(new Date(iso)).map(p => [p.type, p.value]))

/** "06:05, Tue 12 Jan", with the year when it differs from the year of generatedAt. */
export function formatSydney(iso, generatedAt) {
  const t = parts(iso)
  const year = t.year === parts(generatedAt).year ? '' : ` ${t.year}`
  return `${t.hour}:${t.minute}, ${t.weekday} ${t.day} ${t.month}${year}`
}
