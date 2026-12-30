import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { answerTest, validateAnswerTest } from '../src/lib/answer-test.mjs'

const real = JSON.parse(readFileSync('src/data/lightrag-answer-test.json', 'utf8'))
const known = (passed, right_document_at, question = 'Known?') => ({ question, kind: 'known', passed, right_document_at })
const trick = (passed, question = 'Trick?') => ({ question, kind: 'trick', passed })
const made = (over = {}) => ({
  date: '2026-12-30', lightrag: '1.0.0', answer_model: 'a', embedding_model: 'e', details: 'docs/x.md',
  questions: [known(true, 1), known(true, 2), known(false, null), trick(true), trick(false)], ...over,
})

for (const field of ['date', 'lightrag', 'answer_model', 'embedding_model', 'details']) {
  test(`a missing or blank ${field} throws and names it`, () => {
    for (const value of [undefined, '', '  ']) {
      assert.throws(() => validateAnswerTest(made({ [field]: value })), new RegExp(`\\b${field}\\b`))
    }
  })
}

test('a date that is not a real YYYY-MM-DD date throws', () => {
  for (const date of ['2026-02-30', '30/12/2026', '2026-12-30T00:00:00Z']) {
    assert.throws(() => validateAnswerTest(made({ date })), /\bdate\b/)
  }
})

test('no questions, or a bad one, throws and names the field', () => {
  for (const questions of [undefined, []]) {
    assert.throws(() => validateAnswerTest(made({ questions })), /\bquestions\b/)
  }
  const bad = {
    question: known(true, 1, ' '),
    kind: { ...known(true, 1), kind: 'other' },
    passed: known('yes', 1),
    right_document_at: known(true, 0),
  }
  for (const [field, question] of Object.entries(bad)) {
    assert.throws(() => validateAnswerTest(made({ questions: [question] })), new RegExp(`questions\\[0\\].*\\b${field}\\b`))
  }
  for (const at of [undefined, 1.5, '1']) {
    assert.throws(() => validateAnswerTest(made({ questions: [known(true, at)] })), /right_document_at/)
  }
})

test('the counts come from the questions', () => {
  const result = answerTest(made())
  assert.deepEqual(result.rows, [
    { label: 'Known answers', value: '2 of 3 right' },
    { label: 'Trick questions', value: '1 of 2 spotted' },
    { label: 'Right document first', value: '1 of 3' },
  ])
  assert.equal(result.lightrag, '1.0.0')
  assert.equal(result.answerModel, 'a')
  assert.equal(result.detailsUrl, 'https://github.com/Mythicc123/portfolio-site/blob/main/docs/x.md')
})

test('the date prints as written, whatever the time zone', () => {
  assert.equal(answerTest(real).date, '30 Dec 2026')
  const script = `import { answerTest } from './src/lib/answer-test.mjs'
import { readFileSync } from 'node:fs'
process.stdout.write(answerTest(JSON.parse(readFileSync('src/data/lightrag-answer-test.json', 'utf8'))).date)`
  const printed = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    env: { ...process.env, TZ: 'America/Los_Angeles' }, encoding: 'utf8',
  })
  assert.equal(printed, '30 Dec 2026')
})

test('the real run gives the three rows', () => {
  assert.deepEqual(answerTest(real).rows, [
    { label: 'Known answers', value: '15 of 16 right' },
    { label: 'Trick questions', value: '4 of 4 spotted' },
    { label: 'Right document first', value: '12 of 16' },
  ])
})

test('the write-up agrees with the data', () => {
  const md = readFileSync(real.details, 'utf8')
  const written = [...md.matchAll(/^### \d+\. (.+)\n\n(?:- Right answer: .+\n)- Result: \*\*(\w+)\*\*/gm)]
    .map(([, question, result]) => [question, result])
  const words = { known: ['Right', 'Wrong'], trick: ['Spotted', 'Missed'] }
  assert.equal(written.length, 20)
  assert.deepEqual(written, real.questions.map(q => [q.question, words[q.kind][q.passed ? 0 : 1]]))
  for (const { label, value } of answerTest(real).rows) {
    assert.ok(md.includes(`| ${label} | ${value} |`), label)
  }
  assert.ok(md.includes(`LightRAG ${real.lightrag} `))
  assert.ok(md.includes(`\`${real.answer_model}\``))
  assert.ok(md.includes(`\`${real.embedding_model}\``))
})
