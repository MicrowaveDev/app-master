import test from 'node:test'
import assert from 'node:assert/strict'
import { screenIndex, stepScreen, parseFeedback } from '@microwavedev/app-master/review'

test('late registry, cyclic navigation, duplicate keys', () => {
  assert.equal(stepScreen(screenIndex([]).ids, 'b', 1), undefined)
  assert.deepEqual(screenIndex([["A", { 5: "five" }], ["B", { 1: "one" }]]).ids, ["5", "1"])
  const { ids } = screenIndex([['Main', { a: 'A', b: 'B' }]])
  assert.equal(stepScreen(ids, 'a', -1), 'b')
  assert.equal(stepScreen(ids, 'b', 1), 'a')
  assert.throws(() => screenIndex([['A', { a: 'A' }], ['B', { a: 'X' }]]))
})

test('validate every entry before accepting a review', () => {
  const options = { project: 'demo', version: 1, ids: ['a'] }
  const parse = screens => parseFeedback(JSON.stringify({ project: 'demo', version: 1, screens }), options)
  assert.deepEqual(parse({ a: { note: 'ok' } }).a, { note: 'ok', changes: {} })
  for (const bad of [null, [], 0, 'x']) {
    assert.throws(() => parse(bad))
    assert.throws(() => parse({ a: bad }))
    assert.throws(() => parse({ a: { changes: bad } }))
  }
  for (const bad of [{ note: 'a'.repeat(3001) }, { changes: { label: 'x'.repeat(401) } },
    { changes: { ['__proto__']: 'x' } }, { changes: { key: 1 } }])
    assert.throws(() => parse({ a: bad }))
  assert.throws(() => parse({ b: {} }))
  assert.throws(() => parseFeedback('{"project":"other","version":1,"screens":{}}', options))
  assert.throws(() => parseFeedback('"é"', { ...options, maxBytes: 3 }), /size/)
})
