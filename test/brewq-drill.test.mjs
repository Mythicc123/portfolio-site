import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { brewqDrill, validateDrill } from '../src/lib/brewq-drill.mjs'

const real = JSON.parse(readFileSync('src/data/brewq-drill.json', 'utf8'))
const times = over => ({ ...real, times: { ...real.times, ...over } })
const requests = over => ({ ...real, menu_requests: { ...real.menu_requests, ...over } })

test('the recorded drill builds nine steps that never go back in time', () => {
  const { steps } = brewqDrill(real)
  assert.equal(steps.length, 9)
  assert.deepEqual(steps.map(s => s.time), steps.map(s => s.time).toSorted())
  // Only the alert and the ending wait for a press.
  assert.deepEqual(steps.flatMap((s, i) => (s.hold ? [] : [i + 1])), [5, 9])
})

test('the sentences carry the recorded numbers', () => {
  const { date, steps } = brewqDrill({
    ...times({ firing: '10:05:00', rollback_started: '10:05:10', rollback_merged: '10:06:00', recovered: '10:07:21', merged: '10:00:00', on_cluster: '10:01:00', failing: '10:02:00', pending: '10:03:00' }),
    date: '2027-01-02',
    menu_requests: { bad_release: { sent: 30, failed: 9 }, after_rollback: { sent: 25, failed: 0 } },
  })
  assert.equal(date, '2 January 2027')
  assert.match(steps[2].line, /^9 of 30 menu requests fail\./)
  assert.match(steps[7].line, /25 of 25 menu requests work\.$/)
  assert.equal(steps[8].line, '2 minutes 21 seconds from the alert to the good version back.')
})

test('the time to recover reads naturally', () => {
  const ending = recovered => brewqDrill(times({
    merged: '10:00:00', on_cluster: '10:00:00', failing: '10:00:00', pending: '10:00:00',
    firing: '10:00:00', rollback_started: '10:00:00', rollback_merged: '10:00:00', recovered,
  })).steps[8].line.split(' from ')[0]
  assert.equal(ending('10:00:01'), '1 second')
  assert.equal(ending('10:01:59'), '119 seconds')
  assert.equal(ending('10:02:00'), '2 minutes')
  assert.equal(ending('10:03:01'), '3 minutes 1 second')
})

test('a missing, malformed or out-of-order time throws and names it', () => {
  for (const name of Object.keys(real.times)) {
    for (const value of [undefined, '', '9:05:00', '24:00:00']) {
      assert.throws(() => validateDrill(times({ [name]: value })), new RegExp(`times\\.${name}\\b`))
    }
  }
  assert.throws(() => validateDrill(times({ recovered: '00:01:00' })), /times\.recovered is before rollback_merged/)
})

test('a bad date or link throws', () => {
  for (const date of [undefined, '2026-02-30', '29/12/2026']) assert.throws(() => validateDrill({ ...real, date }), /\bdate\b/)
  for (const field of ['bad_release', 'rollback']) {
    assert.throws(() => validateDrill({ ...real, [field]: 'https://example.com/pull/2' }), new RegExp(field))
  }
})

test('request counts that do not match the story throw', () => {
  for (const failed of [0, 20]) {
    assert.throws(() => validateDrill(requests({ bad_release: { sent: 20, failed } })), /bad_release needs some/)
  }
  assert.throws(() => validateDrill(requests({ after_rollback: { sent: 40, failed: 1 } })), /after_rollback/)
  assert.throws(() => validateDrill(requests({ bad_release: { sent: 20, failed: 21 } })), /bad_release/)
  assert.throws(() => validateDrill(requests({ after_rollback: undefined })), /after_rollback/)
})
