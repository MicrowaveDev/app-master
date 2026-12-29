import test from 'node:test'
import assert from 'node:assert/strict'
import { createMockReact } from './react.js'
import { createUseAction } from './action.js'
import { simulateRequest } from './mock.js'

// Minimal hook slots for deterministic offline tests. Effects can be replayed
// with state preserved, or cleaned up before a pending timer completes.
function fixture() {
  const slots = []
  let index, request
  function slot(init) {
    return slots[index++] ??= init()
  }
  const React = {
    createContext: value => ({ value }),
    useContext: () => request,
    useRef: current => slot(() => ({ current })),
    useState(initial) {
      const state = slot(() => ({ value: typeof initial === 'function' ? initial() : initial }))
      return [state.value, next => {
        state.value = typeof next === 'function' ? next(state.value) : next
      }]
    },
    useCallback(fn, deps) {
      const memo = slot(() => ({}))
      if (!memo.deps || deps.some((d, i) => !Object.is(d, memo.deps[i])))
        Object.assign(memo, { fn, deps })
      return memo.fn
    },
    useLayoutEffect(setup, deps) {
      const effect = slot(() => ({}))
      if (!effect.deps || deps.some((d, i) => !Object.is(d, effect.deps[i]))) {
        effect.cleanup?.()
        Object.assign(effect, { setup, deps, cleanup: setup() })
      }
    },
  }
  React.useEffect = React.useLayoutEffect
  const hooks = createMockReact(React)
  return {
    ...hooks,
    useAction: createUseAction(React),
    render(fn, ...args) {
      index = 0
      return fn(...args)
    },
    provide(next) { request = next },
    cleanup() { for (const effect of slots) effect.cleanup?.() },
    replay() {
      this.cleanup()
      for (const effect of slots) if (effect.setup) effect.cleanup = effect.setup()
    },
  }
}

test('standalone timer follows mode, count and cancellation', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const [mode, ms] of Object.entries({ instant: 0, normal: 180, slow: 800, 'very-slow': 2000 })) {
    let done = false
    const task = simulateRequest(mode, new AbortController().signal, 2).then(() => { done = true })
    if (ms) t.mock.timers.tick(ms * 2 - 1)
    await Promise.resolve()
    assert.equal(done, false)
    t.mock.timers.tick(ms ? 1 : 0)
    await task
  }
  const controller = new AbortController()
  const pending = simulateRequest('slow', controller.signal)
  controller.abort()
  await assert.rejects(pending, { name: 'AbortError' })
})

test('mode changes affect only future calls and skip pre-aborted requests', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const f = fixture()
  const modes = []
  const { request, select, mode } = f.render(f.useNetwork, { initialMode: 'constructor' })
  assert.equal(mode, 'normal')
  const next = f.render(f.useNetwork, { onModeChange: m => modes.push(m), errorMessage: 'offline' })
  assert.equal(next.request, request)
  select('slow')
  let done = false
  const slow = request().then(() => { done = true })
  select('error')
  await assert.rejects(request(AbortSignal.abort()), { name: 'AbortError' })
  const failure = assert.rejects(request(), /offline/)
  const normal = request()
  t.mock.timers.tick(180)
  await Promise.all([failure, normal])
  assert.deepEqual(modes, ['slow', 'error', 'normal'])
  assert.equal(done, false)
  t.mock.timers.tick(620)
  await slow
})

test('effect replay preserves cache and one-shot failure, then retry succeeds', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const net = fixture()
  const { request } = net.render(net.useNetwork, { initialMode: 'error' })
  const f = fixture()
  const read = key => f.render(f.useRead, key, 2, true)
  assert.equal(read(0).loading, false)
  f.provide(request)
  assert.equal(read(null).ready, false)
  assert.equal(read(0).ready, true)
  f.replay()
  await Promise.resolve()
  assert.equal(read(0).ready, true)
  assert.equal(net.render(net.useNetwork).mode, 'error')
  assert.equal(read(1).loading, true)
  f.replay()
  await Promise.resolve()
  t.mock.timers.tick(360)
  await Promise.resolve()
  assert.equal(read(1).error, true)
  read(1).retry()
  assert.equal(read(1).loading, true)
  await Promise.resolve()
  t.mock.timers.tick(360)
  await Promise.resolve()
  assert.equal(read(1).ready, true)
  assert.equal(read(0).loading, true)
  assert.equal(read(1).loading, true)
  f.cleanup()
})

test('save only commits latest arguments even if transport ignores abort', async () => {
  const f = fixture()
  const commits = []
  f.provide(async () => {})
  const save = f.render(f.useSave, 0)(value => commits.push(value))
  const first = save(1)
  const second = save(2)
  await assert.rejects(first, { name: 'AbortError' })
  assert.equal(await second, 1)
  const third = save(3)
  f.render(f.useSave, 1)
  await assert.rejects(third, { name: 'AbortError' })
  const fourth = f.render(f.useSave, 1)(() => commits.push(4))()
  f.cleanup()
  await assert.rejects(fourth, { name: 'AbortError' })
  assert.deepEqual(commits, [2])
})

test('action lock handles false and zero, cancellation and message precedence', async () => {
  const f = fixture()
  const action = () => f.render(f.useAction, 'fallback')
  for (const key of [false, 0]) {
    const button = action().bind(key, async () => { throw { userMessage: 'detail' } })
    let calls = 0
    const task = button.onClick()
    const other = action().run(() => calls++)
    assert.equal(action().busy, true)
    assert.equal(action().bind(key).pending, true)
    await Promise.all([task, other])
    assert.equal(calls, 0)
    assert.equal(action().error, 'detail')
    assert.equal(action().busy, false)
  }
  const fail = () => { throw new Error() }
  await action().run(fail)
  assert.equal(action().error, 'fallback')
  await action().run(fail, { message: 'override' })
  assert.equal(action().error, 'override')
  await action().run(() => AbortSignal.abort().throwIfAborted())
  assert.equal(action().error, '')
})

test('selection preserves drafts, invalid operations are atomic, reset reseeds', () => {
  const f = fixture()
  const seed = () => ({ value: 0 })
  const preview = (ids = [0, 'next']) => f.render(f.usePreview, { ids, initialId: 'next', seed })
  assert.equal(preview([]).id, undefined)
  assert.equal(preview().id, 'next')
  preview().setData(prev => ({ value: prev.value + 1 }))
  preview().select(0)
  const draft = preview().data
  assert.equal(draft.value, 1)
  assert.equal(preview().select('0'), false)
  assert.equal(preview().reset('missing'), false)
  assert.equal(preview().data, draft)
  assert.equal(preview().revision, 0)
  preview().reset()
  assert.equal(preview().id, 0)
  assert.deepEqual(preview().data, seed())
  const fresh = preview().data
  preview().reset('next')
  assert.notEqual(preview().data, fresh)
  assert.equal(preview().revision, 2)
  assert.equal(preview().id, 'next')
})
