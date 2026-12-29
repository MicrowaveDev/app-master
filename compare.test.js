import test from 'node:test'
import assert from 'node:assert/strict'
import { comparePixels, compareScreens } from './compare.js'

const frame = { width: 2, height: 1, data: Uint8Array.of(0, 0, 0, 255, 1, 2, 3, 255) }
const reference = new Map([['home', frame]])

test('exact RGBA comparison counts pixels once and preserves inputs', () => {
  const copy = structuredClone(frame)
  const actual = { ...frame, data: Buffer.from(frame.data) }
  assert.equal(comparePixels(frame, actual).changed, 0)
  for (const channel of [4, 5, 6, 7]) {
    actual.data[channel] ^= 1
    const result = comparePixels(frame, actual)
    assert.equal(result.ok, false)
    assert.equal(result.changed, 1)
    assert.deepEqual([...result.diff.data.slice(4)], [255, 0, 128, 255])
    actual.data[channel] ^= 1
  }
  assert.deepEqual(frame, copy)
})

test('same byte count does not imply same dimensions', () => {
  const result = comparePixels(frame, { ...frame, width: 1, height: 2 })
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'size')
  assert.deepEqual(result.actualSize, { width: 1, height: 2 })
})

test('reject invalid and empty frames', () => {
  assert.throws(() => comparePixels(null, frame))
  for (const bad of [{ data: null }, { width: 0 }, { height: -1 }, { width: 0.5, height: 2 },
    { data: [] }, { data: new Uint8Array(7) }, { data: new Int8Array(8) }])
    assert.throws(() => comparePixels(frame, { ...frame, ...bad }))
})

test('manifest requires complete, known and distinct pairs', () => {
  assert.equal(compareScreens(['home'], reference, reference).ok, true)
  for (const ids of [[], [' '], ['home', 'home'], [1]])
    assert.throws(() => compareScreens(ids, reference, reference))
  assert.throws(() => compareScreens(['other'], reference, new Map()), /Unknown reference/)
  assert.throws(() => compareScreens(['other'], new Map(), reference), /Unknown case/)
  const report = compareScreens(['home', 'other'], reference, new Map())
  assert.equal(report.ok, false)
  assert.deepEqual(report.results.map(r => r.reason), ['missing-actual', 'missing-reference'])
})
