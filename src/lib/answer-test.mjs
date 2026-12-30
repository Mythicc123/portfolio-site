// The answer test on the LightRAG card: the data the build accepts and what the card prints. No file access.
import { isDate } from './status.mjs'

const REPO = 'https://github.com/Mythicc123/portfolio-site/blob/main/'
const KINDS = ['known', 'trick']

const isText = value => typeof value === 'string' && value.trim() !== ''

/**
 * @typedef {{ question: string, kind: 'known' | 'trick', passed: boolean, right_document_at?: number | null }} Question
 * @typedef {{ date: string, lightrag: string, answer_model: string, embedding_model: string, details: string, questions: Question[] }} AnswerTest
 */

/** @returns {AnswerTest} */
export function validateAnswerTest(data) {
  const fail = why => { throw new Error(`Answer test: ${why}`) }
  if (!data || typeof data !== 'object' || Array.isArray(data)) fail('not an object')
  for (const field of ['date', 'lightrag', 'answer_model', 'embedding_model', 'details']) {
    if (!isText(data[field])) fail(`${field} is missing or blank`)
  }
  // isDate takes a date with a time, and checks that the day exists.
  if (!isDate(`${data.date}T00:00:00Z`)) fail('date is not a real YYYY-MM-DD date')
  if (!Array.isArray(data.questions) || data.questions.length === 0) fail('questions is missing or empty')
  data.questions.forEach((q, i) => {
    const at = `questions[${i}]`
    if (!q || typeof q !== 'object') fail(`${at} is not an object`)
    if (!isText(q.question)) fail(`${at} has a blank question`)
    if (!KINDS.includes(q.kind)) fail(`${at} has an unknown kind`)
    if (typeof q.passed !== 'boolean') fail(`${at} has a passed that is not true or false`)
    const found = q.right_document_at
    if (q.kind === 'known' && found !== null && !(Number.isInteger(found) && found >= 1)) {
      fail(`${at} has an invalid right_document_at`)
    }
  })
  return data
}

// en-US gives three-letter names for every month; the parts are put in order by hand.
const utc = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' })

export function answerTest(data) {
  const { date, lightrag, answer_model, details, questions } = validateAnswerTest(data)
  const of = kind => questions.filter(q => q.kind === kind)
  const passed = list => list.filter(q => q.passed).length
  const known = of('known')
  const trick = of('trick')
  const first = known.filter(q => q.right_document_at === 1).length
  const t = Object.fromEntries(utc.formatToParts(new Date(`${date}T00:00:00Z`)).map(p => [p.type, p.value]))
  return {
    rows: [
      { label: 'Known answers', value: `${passed(known)} of ${known.length} right` },
      { label: 'Trick questions', value: `${passed(trick)} of ${trick.length} spotted` },
      { label: 'Right document first', value: `${first} of ${known.length}` },
    ],
    date: `${t.day} ${t.month} ${t.year}`,
    lightrag,
    answerModel: answer_model,
    detailsUrl: REPO + details,
  }
}
