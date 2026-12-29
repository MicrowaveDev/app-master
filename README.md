# @microwavedev/app-master

Dependency-free Node 22+ ESM primitives for offline dialogue tests. Importing the
package does no I/O. Applications own normalization, authorization, storage,
cost estimates and tool implementations. Use plain structured-cloneable data.

## Select and report

```js
import { lookup, shouldBlock, summarize } from '@microwavedev/app-master'

const key = { input: 'count', state: [1], hash: 'request-v1-en', context: 'en' }
const rows = [{ ...key, source: 'synthetic', response: { text: 'one' } }]
const options = {
  source: 'synthetic',
  historical: false,
  valid: response => typeof response.text === 'string' && response.text.length > 0,
  variant: response => response.text
}
const turn = lookup(rows, key, options)
console.log(shouldBlock(turn), summarize([turn]))
```

Supply all four key fields. Use a hash covering the entire request including
context. Normalize state before lookup. Keys use deep strict equality.
The optional source filter is exact. Each row needs a nonblank source.
The two synchronous callbacks check response completeness and return a stable
string for equivalent responses respectively.

- No valid response for the input after filtering gives `MISS`.
- Matching input, state and hash gives `MATCH`. Only when no exact candidates
  exist can `historical: true` accept the same input, state **and context**
  with a different hash, yielding `HISTORICAL`. Otherwise the result is `STALE`.
- Missing key data on the request or in the selected group gives `INCOMPLETE`.
  Multiple distinct variants in that group give `AMBIGUOUS`.
- Success returns `{ status, source, response }` with the first equivalent
  response copied. Failure returns only `{ status }`. No fallback is generated.

Attach arrays of effect `errors` and advisory `warnings` to turns.
`shouldBlock(turn)` allows MATCH, HISTORICAL and caller-supplied DIRECT only
when there are no errors. Warnings alone allow continuation.
`summarize(turns)` returns turns, counts by status, gaps (everything except
MATCH and DIRECT), blocked turns, total errors and total warnings.
Check the turn count separately to detect empty runs.

## Record and replay

```js
import { createBudget, record, replay, runToolLoop } from '@microwavedev/app-master'

const rows = []
const budget = createBudget({ maxAttempts: 2, maxCost: 6 })
const send = record({
  allowed: true, source: 'synthetic', budget, ceiling: 3,
  transport: async ({ state }) => ({
    response: state.length
      ? { calls: [], answer: state[0].output }
      : { calls: [{ name: 'double', arguments: 3, call_id: 'a' }] },
    cost: 1
  })
})
const scenario = {
  maxSteps: 2, maxCalls: 1,
  request(steps) {
    const state = steps.flatMap(step => step.outputs)
    return { input: 'double three', state, hash: 'demo-en-' + steps.length, context: 'en' }
  },
  calls: response => response.calls,
  tools: { double: async (value, id) => value * 2 }
}
await runToolLoop({ ...scenario, transport: async request => {
  const result = await send(request)
  rows.push({ ...request, ...result })
  return result
} })
const transport = replay(rows, {
  source: 'synthetic', valid: r => Array.isArray(r.calls), variant: JSON.stringify
})
const { response, steps } = await runToolLoop({ ...scenario, transport })
console.log(response.answer, steps.length, budget.snapshot()) // 6, 2, two units spent
```

`runToolLoop` passes previous steps to request, then passes its result to
transport. Each step stores the transport's source, response, optional metadata
and ordered outputs of the form `{ call_id, output }`. The synchronous calls
adapter returns an array. An empty array ends the loop. Each batch must use
unique nonblank IDs across the run and own callable entries of tools. Handlers
run sequentially with (arguments, call_id). The last allowed response must be
terminal. The call limit covers all steps. Errors propagate without retries.
Replay still executes tools, so isolate effects. `replay(rows, options)` throws
with `error.result` for a blocking lookup.

`record` requires explicit `allowed: true` and an injected transport. It returns
a function yielding `{ source, response, cost, estimated }`. Save the request
and result in your own adapter. Share one in-memory budget per run. Use safe
nonnegative integer units for all limits and charges. The caller must enforce
the ceiling at the provider. The budget reserves an attempt and the ceiling
before dispatch, including concurrent sends. Known charges release unused units.
Missing cost retains the ceiling, marks the result estimated and stops future
sends. Transport failure, missing response or invalid cost retains the ceiling,
stops future sends and throws. Already dispatched work can still finish.
`budget.snapshot()` reports attempts, spent (including reservations) and stopped.
Durable accounting and recovery belong in the adapter.

## Verify locally

Run `npm test` and `npm pack --dry-run`. All tests use synthetic data.

## React previews

Create the hooks once in a shared module with the application's React instance.
Each factory owns one context. The caller supplies screens, styles, navigation,
translations and a pure seed function that returns fresh synthetic data.

```jsx
import React from 'react'
import { createMockReact } from '@microwavedev/app-master/react'

const { NetworkProvider, useNetwork, usePreview, useRead, useSave, useAction } =
  createMockReact(React)

export function Preview() {
  const net = useNetwork({ initialMode: 'normal' })
  const view = usePreview({ ids: [0, 'summary'], initialId: 0, seed: () => ({ count: 0 }) })
  return <>
    <button onClick={() => net.select('error')}>Fail next request</button>
    <button onClick={() => view.select(view.id === 0 ? 'summary' : 0)}>Switch screen</button>
    <button onClick={() => view.reset(0)}>Restart</button>
    <NetworkProvider request={net.request} key={view.revision}>
      <Screen {...view} />
    </NetworkProvider>
  </>
}

function Screen({ id, data, setData }) {
  const read = useRead(id)
  const wrap = useSave(id, data)
  const action = useAction('Could not update the count.')
  const add = wrap(() => setData(prev => ({ count: prev.count + 1 })))
  const { pending, ...button } = action.bind(0, add)
  if (read.error) return <button onClick={read.retry}>Retry loading</button>
  if (!read.ready) return <p>Loading…</p>
  return <>
    <p>Count: {data.count}</p>
    {id === 0 && <button {...button}>{pending ? 'Saving…' : 'Add one'}</button>}
    {action.error && <p role="alert">{action.error}</p>}
  </>
}
```

- `usePreview` accepts string and numeric IDs. It falls back to the first
  registered ID and returns `undefined` while the list is empty. `select(id)`
  keeps data. `reset(id)` reseeds and increments `revision` to allow a remount.
  Omit the ID to keep the current screen. Both reject unknown IDs with `false`.
- `useNetwork({ initialMode, onModeChange, errorMessage })` exposes `mode`,
  `select(mode)` and a stable `request(signal, count = 1)`. Delays per unit
  are 0, 180, 800 and 2000 ms for `instant`, `normal`, `slow` and `very-slow`.
  `error` fails once after 180 ms per unit and selects `normal` on dispatch.
  Selections call `onModeChange(mode)` and leave in-flight delays intact.
  The standalone `./mock` exports `isNetworkMode(mode)` and
  `simulateRequest(mode, signal, count, errorMessage)` for a single timer.
- `useRead(key, count = 1, cached = false)` returns `ready`, `loading`, `error`
  and `retry`. Use stable keys. A null key or disabled provider leaves all
  flags false. Initial caching skips only the first active read.
- `useSave(...deps)` wraps a synchronous commit. Pass a fixed list of values
  identifying the draft. A new call, changed dependencies, a changed request
  or unmount cancels the pending save. Disabled saves reject with AbortError.
- For application code, import `createUseAction` from
  `@microwavedev/app-master/action` and define `const useAction = createUseAction(React)`
  once. `useAction(defaultMessage)` exposes `busy`, `activeKey`, `error`,
  `run(action, { key, message })` and `bind(key, action, disabled)`.
  One action runs at a time per hook. Keys can include 0 and false.
  AbortError is silent. Other failures show `userMessage`, then the supplied
  message or the default in order of preference.

### Review adapters

Import `screenIndex`, `stepScreen` and `parseFeedback` from
`@microwavedev/app-master/review`. Use string IDs for this JSON registry.

```js
const { titles, ids } = screenIndex([['Demo', { list: 'List', edit: 'Edit' }]])
const next = stepScreen(ids, 'list', 1)
const screens = parseFeedback(
  '{"project":"demo","version":1,"screens":{"list":{"note":"Shorten","changes":{"Add item":"Add"}}}}',
  { project: 'demo', version: 1, ids }
)
```

Wait for registration before validating. Parse the entire document before
replacing existing edits. The default limit is 500000 UTF-8 bytes, notes are
limited to 3000 UTF-16 code units and replacements to 400. Treat edits as plain
text. The caller owns persistence, navigation, confirmation and rendering.
