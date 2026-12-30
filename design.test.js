import test from 'node:test'
import assert from 'node:assert/strict'
import { readDecisions, chosen, choiceKey, invalidateDesign, recordChoice, applyDesign, designFile, link, readDesign, readLink, scope, selection, validateDesign } from './design.js'
import { approval, invalidate, status } from './studio-state.js'

const ids = ['viewer', 'editor']
const layout = { id: 'layout', label: 'Layout', baseline: 'a', options: [
  { id: 'a', label: 'A', status: 'current' },
  { id: 'b', label: 'B', status: 'proposed' },
  { id: 'c', label: 'C', status: 'archived' },
] }
const field = { ...layout, id: 'field', label: 'Field', component: 'Rating', screens: ['editor'] }
const config = { groups: [layout, field], states: [{ id: 'open', label: 'Open', screens: ['editor'] }] }
const url = 'http://localhost/?role=demo#editor'
const values = { layout: 'b', field: 'a' }

test('stable scopes, active baseline, screens and lifecycle are validated', () => {
  validateDesign(config, ids)
  for (const patch of [
    { id: 'layout' }, { id: '__proto__' }, { component: '' }, { baseline: 'c' }, { label: ' ' },
    { screens: ['missing'] }, { screens: [] }, { options: [] }, { options: [...layout.options, layout.options[0]] },
    { options: [{ id: 'a', label: 'A', status: 'approved' }] },
  ]) assert.throws(() => validateDesign({ groups: [layout, { ...field, ...patch }] }, ids))
  assert.throws(() => validateDesign({ ...config, states: [config.states[0], config.states[0]] }, ids))
  assert.equal(scope(undefined, 'viewer', values), 'viewer')
  assert.deepEqual(selection(config, 'viewer', values), { layout: 'b' })
  assert.equal(scope(config, 'viewer', values), scope(config, 'viewer', { ...values, field: 'b' }))
  assert.notEqual(scope(config, 'editor', values), scope(config, 'editor', { ...values, field: 'b' }))
})

test('links keep independent groups, unrelated flags and compatible fixtures', () => {
  const comparison = { group: 'field', options: ['a','b'], state: 'open', width: 390, sync: true }
  const href = link(url, config, values, comparison)
  assert.equal(new URL(href).searchParams.get('role'), 'demo')
  assert.equal(new URL(href).hash, '#editor')
  assert.deepEqual(readLink(href, config, 'editor'), { values, comparison })
  assert.deepEqual(readLink(href, config, 'viewer'), { values })
  for (const options of [['a'], ['a','a'], ['a','c'], ['b','missing']])
    assert.equal(readLink(link(url, config, values, { ...comparison, options }), config, 'editor').comparison, undefined)
  const bad = link(url, config, { layout: 'c' }, { ...comparison, width: 9999, state: 'x' })
  assert.deepEqual(readLink(bad, config, 'editor'), {
    values: { layout: 'a', field: 'a' }, comparison: { ...comparison, width: 0, state: '' },
  })
})

test('only explicit synchronous success applies the requested set', () => {
  for (const apply of [undefined, () => {}, () => false, () => { throw Error() }, async () => true])
    assert.equal(applyDesign({ applyDesign: apply }, config, 'editor', values), false)
  const host = { applyDesign(request) {
    assert.deepEqual(request, { screen: 'editor', values, comparison: true, state: 'open' })
    return true
  } }
  assert(applyDesign(host, config, 'editor', values, true, 'open'))
})

test('portable feedback rejects stale, unknown and noncanonical scopes and never grants a decision', () => {
  const key = scope(config, 'editor', values)
  const other = scope(config, 'editor', {})
  const entry = { note: 'Review', changes: {} }
  const records = { [key]: entry, [other]: entry }
  const marks = { [key]: approval('r1', entry) }
  const file = JSON.stringify({ ...JSON.parse(designFile('demo', 'r1', records)), decisions: marks })
  const restore = raw => readDesign(raw, 'demo', 'r1', config, ids)
  assert.deepEqual({ ...restore(file) }, records)
  assert.throws(() => readDesign(file, 'other', 'r1', config, ids))
  assert.throws(() => readDesign(file, 'demo', 'r2', config, ids))
  for (const bad of [key.replace('editor', 'other'), key.replace('"b"', '"c"'), 'editor', '[]'])
    assert.throws(() => restore(designFile('demo', 'r1', { [bad]: entry })))
  assert.equal(status(marks[other], 'r1', entry), 'Нужны изменения')
  assert.equal(status(invalidate(marks, key)[key], 'r1', entry), 'Утверждение устарело')
  assert.equal(status(invalidate(marks)[key], 'r1', entry), 'Утверждение устарело')
})

test('historical defaults do not replace the baseline or override an explicit URL', () => {
  const legacy = { ...config, initial: { layout: 'b' } }
  validateDesign(legacy, ids)
  assert.equal(readLink(url, legacy, 'viewer').values.layout, 'b')
  const baseline = link(url, legacy, { layout: 'a' })
  assert.equal(readLink(baseline, legacy, 'viewer').values.layout, 'a')
  assert.throws(() => validateDesign({ ...config, initial: { layout: 'c' } }, ids))
})

test('synthetic design choice is separate from approval and revoked by edits or import', () => {
  const key = scope(config, 'editor', values)
  const other = scope(config, 'editor', {})
  const slot = choiceKey('editor')
  const marks = recordChoice({}, key, 'r1', {})
  assert.deepEqual(readDecisions(JSON.stringify(marks), config, ids), marks)
  assert.throws(() => readDecisions(JSON.stringify({ [slot]: { revision: 'r1' } }), config, ids))
  assert.equal(marks[key], undefined)
  assert(chosen(marks[slot], key, 'r1', {}))
  assert(!chosen(marks[slot], other, 'r1', {}))
  assert(!chosen(marks[slot], key, 'r2', {}))
  assert(!chosen(marks[slot], key, 'r1', { note: 'new' }))
  for (const id of [key, undefined]) {
    const stale = invalidateDesign(marks, id)
    assert(!chosen(stale[slot], key, 'r1', {}))
    assert.equal(stale[slot].events.length, 1)
  }
  const revoked = recordChoice(marks, key, 'r1', {}, true)
  assert.equal(revoked[slot].events.length, 2)
  assert(!chosen(revoked[slot], key, 'r1', {}))
})
