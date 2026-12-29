import test from 'node:test'
import assert from 'node:assert/strict'
import {
  approval,
  invalidate,
  maxBytes,
  readFeedback,
  readMarks,
  serialize,
  status,
  validateRevision,
} from './studio-state.js'

const options = { project: 'demo', ids: ['a', 'b'] }
const comment = { id: 'one', target: 'review:save', text: 'Change label' }
const screen = { note: 'Check', changes: { Save: 'Submit' }, comments: [comment] }
const file = (screens, version = 2) => JSON.stringify({ project: 'demo', version, screens })

test('old screens-only storage and exact v1 export, v2 round trip with comments', () => {
  const data = readFeedback('{"a":{"note":"Check"}}', options, true)
  assert.equal(serialize('demo', data).file, file({ a: { note: 'Check' } }, 1))
  const next = serialize('demo', { a: screen })
  assert.equal(next.file, file({ a: screen }))
  assert.deepEqual(readFeedback(next.file, options).a, screen)
  assert.deepEqual(readFeedback(next.local, options, true).a, screen)
  assert.equal(JSON.parse(serialize('demo', { a: { ...screen, comments: [] } }).file).version, 1)
})

test('imports cannot carry decisions or replace part of the review with invalid data', () => {
  const fake = {
    ...screen,
    approved: true,
    approval: approval('r', screen),
    comments: [{ ...comment, approved: true }],
  }
  const parsed = readFeedback(
    JSON.stringify({ version: 2, project: 'demo', approved: true, screens: { a: fake } }),
    options,
  )
  assert.deepEqual(parsed.a, screen)
  assert.equal(status(undefined, 'r', parsed.a), 'Нужны изменения')
  for (const comments of [
    [],
    null,
    {},
    [comment, comment],
    [null],
    [{ ...comment, id: '' }],
    [{ ...comment, target: 'body' }],
    [{ ...comment, text: ' ' }],
    [{ ...comment, text: 'x'.repeat(3001) }],
  ]) {
    assert.throws(() => readFeedback(file({ a: { note: 'valid' }, b: { comments } }), options))
  }
  for (const bad of [
    '',
    'null',
    '[]',
    '{',
    file({ a: screen }, 1),
    file({ a: screen }, 3),
    file({ unknown: screen }),
  ])
    assert.throws(() => readFeedback(bad, options))
  assert.throws(() => readFeedback(file({ a: screen }), { ...options, project: 'other' }))
  assert.throws(() => readFeedback('{"a":{"changes":[]}}', options, true))
})

test('byte limit includes UTF-8 envelope on import, restoration and export', () => {
  const changes = Object.fromEntries(Array.from({ length: 615 }, (_, i) => ['k' + i, 'я'.repeat(400)]))
  const data = { a: { changes, note: 'x' } }
  const size = () => Buffer.byteLength(serialize('demo', data).file)
  data.a.note += 'x'.repeat(maxBytes - size())
  assert.equal(size(), maxBytes)
  const { local, file } = serialize('demo', data)
  assert.equal(readFeedback(file, options).a.note, data.a.note)
  assert.throws(() => readFeedback(file + ' ', options))
  data.a.note += 'я'
  assert.throws(() => serialize('demo', data), RangeError)
  assert.throws(() => readFeedback(local.replace('"note":"x', '"note":"яx'), options, true))
})

test('only an explicit decision for current edits and revision counts, imports invalidate all', () => {
  for (const value of [undefined, null, '', ' ', 1]) assert.throws(() => validateRevision(value))
  const mark = approval('r1', screen)
  const marks = readMarks(JSON.stringify({ a: mark, b: mark }))
  assert.equal(status(undefined, 'r1'), 'На проверке')
  assert.equal(status({ ...mark, fixed: true }, 'r1', screen), 'Исправлено, на проверке')
  assert.equal(status(marks.a, 'r1', screen), 'Утверждено')
  const stale = 'Утверждение устарело'
  assert.equal(status(marks.a, 'r2', screen), stale)
  for (const change of [{ note: '' }, { changes: {} }, { comments: [] }]) {
    assert.equal(status(mark, 'r1', { ...screen, ...change }), stale)
  }
  const edited = invalidate(marks, 'a')
  assert.equal(status(edited.a, 'r1', screen), stale)
  assert.equal(status(edited.b, 'r1', screen), 'Утверждено')
  assert.equal(status(invalidate(marks).b, 'r1', screen), stale)
  for (const raw of ['null', '[]', '{', '{"a":true}', '{"a":{"revision":" "}}'])
    assert.throws(() => readMarks(raw))
})
