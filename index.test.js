import test from 'node:test'
import assert from 'node:assert/strict'
import { lookup, shouldBlock, summarize, runToolLoop, replay, record, createBudget } from '@microwavedev/app-master'

const key = { input: 'count', state: { items: [1] }, hash: 'v1', context: 'en' }
const row = { ...key, source: 'synthetic', response: { text: 'one' } }
const options = { valid: r => Boolean(r.text), variant: r => r.text }
const old = { ...row, hash: 'v0' }

test('selection respects source, deep keys, adapter equivalence and copy boundaries', () => {
  const other = { ...row, source: 'other', response: { text: 'two' } }
  const rows = [other, row, { ...row, response: { text: 'one', extra: true } }]
  assert.equal(lookup(rows, key, options).status, 'AMBIGUOUS')
  const result = lookup(rows, structuredClone(key), { ...options, source: row.source })
  assert.deepEqual(result, { status: 'MATCH', source: row.source, response: row.response })
  result.response.text = 'changed'
  assert.equal(row.response.text, 'one')
  for (const field of Object.keys(key)) {
    const expected = { input: 'MISS', state: 'STALE', hash: 'STALE', context: 'MATCH' }
    assert.equal(lookup([row], { ...key, [field]: 'changed' }, options).status, expected[field])
    assert.equal(lookup(rows, { ...key, [field]: null }, options).status, 'INCOMPLETE')
  }
})

test('historical lookup requires the same context and selects only valid candidates', () => {
  const history = { ...options, historical: true }
  assert.equal(lookup([old], key, options).status, 'STALE')
  assert.equal(lookup([{ ...old, context: 'other' }], key, history).status, 'STALE')
  assert.equal(lookup([{ ...old, state: {} }], key, history).status, 'STALE')
  assert.equal(lookup([old], key, history).status, 'HISTORICAL')
  assert.equal(lookup([row, old], key, history).status, 'MATCH')
  assert.equal(lookup([old], key, { ...history, source: 'other' }).status, 'MISS')
  for (const response of [null, '', {}, { text: '' }]) {
    assert.equal(lookup([{ ...row, response }], key, history).status, 'MISS')
    assert.equal(lookup([old, { ...row, response }], key, history).status, 'HISTORICAL')
    assert.equal(lookup([row, { ...row, response }], key, history).status, 'MATCH')
  }
  assert.equal(lookup([{ ...old, hash: undefined }], key, history).status, 'INCOMPLETE')
  assert.equal(lookup([old, { ...old, response: { text: 'two' } }], key, history).status, 'AMBIGUOUS')
  assert.throws(() => lookup([row], key, { ...options, variant: () => 1 }), /string/)
  assert.throws(() => lookup([old], key, { ...options, historical: 'true' }))
  assert.throws(() => replay([], options)(key), e => e.result.status === 'MISS')
})

test('errors block while warnings and historical gaps alone allow continuation', () => {
  const turns = [
    { status: 'MATCH', warnings: ['hint'] },
    { status: 'DIRECT' }, { status: 'HISTORICAL' },
    { status: 'HISTORICAL', errors: ['first', 'second'] },
    { status: 'MISS' }, { status: 'AMBIGUOUS' }, { status: 'INCOMPLETE' }
  ]
  assert.deepEqual(turns.map(shouldBlock), [false, false, false, true, true, true, true])
  assert.equal(shouldBlock({ status: 'UNKNOWN' }), true)
  assert.deepEqual(summarize(turns), { turns: 7, gaps: 5, blocked: 4, errors: 2, warnings: 1,
    counts: { MATCH: 1, DIRECT: 1, HISTORICAL: 2, MISS: 1, AMBIGUOUS: 1, INCOMPLETE: 1 } })
})

const call = (call_id, name = 'double') => ({ call_id, name, arguments: 2 })
const scenario = {
  maxSteps: 3, maxCalls: 3,
  request: steps => ({ ...key, state: steps.flatMap(s => s.outputs) }),
  calls: response => response.calls,
  tools: { double: async n => n * 2 }
}
const budgetFor = () => createBudget({ maxAttempts: 3, maxCost: 9 })
const recorder = { allowed: true, source: 'synthetic', ceiling: 3 }

test('record and replay three responses with multiple tools and ordered IDs', async () => {
  const rows = []
  const batches = [[call('a'), call('b')], [call('c')], []]
  const budget = budgetFor()
  const send = record({ ...recorder, budget, transport: async input => {
    const response = { calls: batches[rows.length] }
    rows.push({ ...input, source: 'synthetic', response })
    return { response, cost: 1 }
  } })
  const live = await runToolLoop({ ...scenario, transport: send })
  assert.deepEqual(rows[2].state, ['a', 'b', 'c'].map(call_id => ({ call_id, output: 4 })))
  assert.deepEqual(budget.snapshot(), { attempts: 3, spent: 3, stopped: false })
  const transport = replay(rows, { valid: r => Array.isArray(r.calls), variant: JSON.stringify })
  const offline = await runToolLoop({ ...scenario, transport })
  assert.deepEqual(offline.response, live.response)
  assert.deepEqual(offline.steps.map(s => s.outputs), live.steps.map(s => s.outputs))
  rows.pop()
  await assert.rejects(runToolLoop({ ...scenario, transport }), /STALE/)
})

test('reject invalid batches before effects, including inherited tool names', async () => {
  let effects = 0
  for (const [calls, limits, error] of [
    [[call('a'), call('a')], {}, /duplicate/],
    [[call('a'), call(' ')], {}, /Missing/],
    [[call('a'), call('b', 'toString')], {}, /Unknown/],
    [[call('a')], { maxSteps: 1 }, /Step limit/],
    [[call('a')], { maxCalls: 0 }, /Call limit/],
    [null, {}, /array/]
  ]) {
    await assert.rejects(runToolLoop({ ...scenario, ...limits, tools: { double: () => effects++ },
      transport: () => ({ source: 'synthetic', response: { calls } }) }), error)
  }
  assert.equal(effects, 0)
  await assert.rejects(runToolLoop({ ...scenario, transport: () => ({
    source: 'synthetic', response: { calls: [call('a')] }
  }) }), /duplicate/)
})

test('permission and safe integers required before invoking the transport', () => {
  const config = { ...recorder, budget: budgetFor(), transport: () => assert.fail() }
  for (const allowed of [undefined, false, 1, 'true']) assert.throws(() => record({ ...config, allowed }))
  for (const value of [-1, 0.1, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '3']) {
    assert.throws(() => record({ ...config, ceiling: value }))
    assert.throws(() => createBudget({ maxAttempts: value, maxCost: 1 }))
    assert.throws(() => createBudget({ maxAttempts: 1, maxCost: value }))
  }
})

test('reserve before concurrent calls, release known change, charge unknown cost', async () => {
  const budget = createBudget({ maxAttempts: 2, maxCost: 4 })
  let calls = 0
  const send = record({ ...recorder, budget, transport: () => ({
    response: 'ok', cost: ++calls === 1 ? 1 : undefined
  }) })
  const first = send(key)
  assert.equal(budget.snapshot().spent, 3)
  await assert.rejects(send(key), /Budget/)
  await first
  assert.equal((await send(key)).cost, 3)
  await assert.rejects(send(key), /Budget/)
  assert.equal(calls, 2)
  assert.equal(budget.snapshot().spent, 4)
})

test('unknown cost stops even with capacity left and attempt limits apply to free calls', async () => {
  const unknown = budgetFor()
  const send = record({ ...recorder, budget: unknown, transport: () => ({ response: 'ok' }) })
  assert.equal((await send(key)).estimated, true)
  assert.deepEqual(unknown.snapshot(), { attempts: 1, spent: 3, stopped: true })
  await assert.rejects(send(key), /stopped/)
  const budget = createBudget({ maxAttempts: 1, maxCost: 0 })
  const free = record({ ...recorder, ceiling: 0, budget, transport: () => ({ response: 'ok', cost: 0 }) })
  await free(key)
  await assert.rejects(free(key), /Budget/)
})

test('unknown outcome or invalid charges stop further sends without retry', async () => {
  for (const outcome of [undefined, {}, { response: 'ok', cost: 4 }, { response: 'ok', cost: -1 }]) {
    const budget = budgetFor()
    let calls = 0
    const send = record({ ...recorder, budget, transport: async () => {
      calls++
      if (!outcome) throw new Error('lost')
      return outcome
    } })
    await assert.rejects(send(key))
    await assert.rejects(send(key), /stopped/)
    assert.equal(calls, 1)
    assert.deepEqual(budget.snapshot(), { attempts: 1, spent: 3, stopped: true })
  }
})
