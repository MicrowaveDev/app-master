# @microwavedev/app-master

App Master provides [offline UI guidance](#ui-guidance-offline),
[React previews](#react-previews), [dialogue tests](#select-and-report) and
[project planning](#planning-core-and-roadmap). The dependency-free ESM package
requires Node 22+. The CLI works without React or Review Studio.

**Working on an interface?** From this checkout, run
`node planning/cli.js ui context settings` to see what to check before
changing a preference. [Choose a topic or add the workflow to AGENTS.md](#ui-guidance-offline).

## Select and report

Importing the package does no I/O. Applications own normalization, authorization,
storage, cost estimates and tool implementations. Use plain structured-cloneable data.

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

## UI guidance offline

Use `context` before proposing a change and `review` to check the result.
Both print short excerpts from the [design guide](playbooks/ui-design-review.md),
[checks](playbooks/ui-checks.md) and related playbooks. You or your agent
inspect the product, run tests and record the evidence.

| Topic | Use it for |
| --- | --- |
| `settings` | Saved preferences, actual behavior and recovery after a failed save |
| `navigation` | Back, deep links, focus and retained state |
| `forms` | Multi-step input, interruptions and draft loss |
| `help` | Explanatory copy, hints and keyboard access |
| `layout` | Visual hierarchy, spacing and comparisons at different sizes |
| `mocks` | Shared React views and separation of preview controls from the product |

From the App Master checkout, use `node planning/cli.js`. For a local
installation, run `npm pack` in the checkout, then install the resulting
archive in your project with `npm install --save-dev <path-to-tarball>`.
The installed binary is available as `app-master` in npm scripts.

For example, run the settings check from your project root before editing.

```sh
./node_modules/.bin/app-master ui context settings
```

Then check the setting with help closed, change it and reopen the screen.
Compare the displayed value with what actually takes effect. Use the review command for the second pass.

```sh
./node_modules/.bin/app-master ui review settings
```

For automation, append `--json` to get an array of `{ source, heading, body }`.
Missing or unknown topics return usage and a nonzero exit status.

### Instructions for coding agents

Put this near the top of your project's `AGENTS.md` and link to your local
design decisions and test commands. Adapt the binary path to your installation.

```md
For independent review, record unaided first impressions before reading
guidance or expected behavior. Then follow the steps below.

1. Choose one of settings, navigation, forms, help, layout or mocks.
   Run `./node_modules/.bin/app-master ui context <topic>` before proposing
   or editing. Look for existing product decisions and the tests that protect them.
2. Before handoff, run `./node_modules/.bin/app-master ui review <topic>`.
   Check first use and return with saved state. Record what you expected,
   what you observed and any unverified behavior.

Run each command separately and read its full output. Avoid piping through
head or combining it with large file reads.
```

For independent reviewers, start with a [neutral assignment](playbooks/ui-templates.md#first-pass-assignments).
Keep [observations and gaps](playbooks/ui-templates.md#second-pass-and-handoff)
with the affected project. A passing test alone cannot establish that a new
user understands the screen.

## Build from a brief

Before designing mocks, write a [page and window map](https://github.com/MicrowaveDev/app-master/blob/main/playbooks/ui-templates.md#page-and-window-map)
in the destination project. For each page, menu or dialog, list its user, purpose,
functions, entry and return path. Explain why a simpler interaction would fall short.
Revisit the map when features change.

Start with the [UI design and review guide](playbooks/ui-design-review.md)
for new products, redesigns and focused fixes. Copy the
[brief and review templates](playbooks/ui-templates.md) and run the
[interface checks](playbooks/ui-checks.md) on the affected flows.

Use the [agent workflow](playbooks/from-brief.md) and [runnable reference](examples/reference-app/README.md).
The [visual comparison runner](examples/compare/README.md) checks two revisions
or matching preview and app states. The [independent review MCP plan](plans/independent-review-mcp.md)
is a proposal. No server starts with the package.

### Review Studio

Use a JSX-aware bundler and the host's React. Import Studio only in the review
entry. The package root stays dependency-free. The preview must be trusted
same-origin content controlled by the developer. It has access to its host.
Do not embed third-party pages or user-supplied HTML.

```jsx
import React from 'react'
import { ReviewStudio } from '@microwavedev/app-master/studio'
import '@microwavedev/app-master/studio.css'

export function Review({ buildRevision }) {
  return <ReviewStudio title="Reading list" project="reading" revision={buildRevision}
    storageKey="reading.feedback.1" fileName="reading-feedback.json" src="./mock.html" />
}
```

Pass a nonempty content revision generated at build time. For a standalone HTML
artifact use srcDoc instead of src. The iframe calls parent.register with an
array of [group title, object mapping stable IDs to screen titles], consumes
the returned hash ID with a safe fallback, then reports each parent.scene(id).
Expose jump(id) for reset and navigation and setCopy(changes, editing) for
plain-text overrides. Report parent.pick(text) when a label is selected and
parent.exitEdit() on cancel. Expose selectNetwork(mode) and report
parent.networkChanged(mode) or disable network controls with network={false}.
Use data-review-id for stable comment targets across markup changes.

Approval is a local annotation tied to a project, screen, build revision and
feedback snapshot. It cannot authenticate the reviewer. Protect owner records
separately where identity matters. A changed revision or edited feedback needs
a new decision. Portable feedback does not grant approval. Keep separate storage
keys per project. Download feedback before moving a standalone file or clearing
browser data. Text and note files use v1, element comments require v2.

For a DOM-based preview call `installTextReview(root)` from
`@microwavedev/app-master/text-review` once inside the iframe to install setCopy
and the picker. Call the returned cleanup function on teardown. Matching text
nodes on a screen receive the same replacement. For selective editing use
explicit React labels as in the reference project.

Set `allowApproval={false}` in live development mode. Review the immutable
build in preview mode. Two open tabs cannot silently replace a detected newer
feedback snapshot. Export pending notes before refreshing a conflicted tab.

### Comparing rendered states

The `@microwavedev/app-master/compare` entry exports comparePixels for two
decoded RGBA frames and compareScreens for a list of expected case IDs and
two maps of frames. The example runner prints JSON and offers selected pair
review and explicit PNG export. Use the same browser build and fonts for both sides. A difference
is evidence to review. It does not update the baseline.

### Optional Studio filters

Pass `filters` to ReviewStudio to add a selector next to «Макеты». Omit it for
the original header. Studio supplies «Все». Each option needs a distinct label
and a nonempty subset of registered IDs. Use disjoint variants for a second
selector. Registration order determines the first screen and navigation order.

```jsx
<ReviewStudio {...props} filters={[
  { label: 'Reading', ids: ['book', 'edit'] },
  { label: 'Progress', variants: [
    { label: 'Draft', ids: ['edit'] },
    { label: 'Complete', ids: ['saved'] },
  ] },
]} />
```

The counter, arrows, list and search use the visible subset. Selecting a filter
keeps a matching screen or opens the first match via the iframe's optional
`selectScreen(id)` method. Implement it for continuous preview state, report
the resulting `parent.scene(id)` as usual, and return false to reject a switch.
Without it Studio uses `jump(id)`. Index selections, arrows and explicit restarts
still call `jump`. Links and notes can open hidden screens, clearing an incompatible
filter. Feedback, approval totals and exports always cover the full registry.

### Live design variants

Pass an optional static `designVariants` object to ReviewStudio. Omit it to
keep the original bridge, URLs, feedback files and storage. See the
[reference entry](examples/reference-app/index.jsx) and [preview adapter](examples/reference-app/mock.jsx).

```jsx
const designVariants = {
  groups: [
    { id: 'scale', label: 'Rating', baseline: 'dots',
      component: 'Rating', screens: ['edit', 'retry'],
      options: [
        { id: 'dots', label: 'Dots', status: 'current' },
        { id: 'steps', label: 'Steps', status: 'proposed' },
      ] },
  ],
  states: [{ id: 'selected', label: 'Rated', screens: ['edit'] }],
  initial: { scale: 'steps' },
}
<ReviewStudio {...props} designVariants={designVariants} />
```

- IDs use letters A–Z, digits, hyphens and underscores. Keep IDs and labels
  unique among peers. Supply a live baseline and a status for each option
  (`current`, `proposed`, `chosen`, `implemented` or `archived`). Archived
  options with no version catalog remain in history only. A single live
  option needs no switcher unless version history is available. Lifecycle metadata comes from the caller.
- When several groups apply, choose a type once in the toolbar. Changing
  type only changes the controls on display. The current baseline heads
  the list. Supply an optional ISO timestamp with offset in `option.at`
  for plain options or `version.at` for retained versions. Newer proposals
  come first, undated entries follow dated ones. Use the actual introduction
  time, never the build time. Equal option dates retain catalog order.
- Compare opens the multiselect for that type. Studio preselects the
  baseline and the previewed alternative, or the newest available proposal
  when viewing the baseline. Explicit comparison URLs retain the requested
  order and open directly without interrupting the preview.
- Omit `screens` for global groups or list registered IDs in a flow or role.
  `component` documents the control the adapter changes on these screens.
  Studio retains other groups while switching, projecting only applicable
  values onto each scene. Use existing screen filters for roles.
- Optional `initial` maps group IDs to live option IDs. Translate historical
  query flags here after validation. The explicit Studio query takes priority.
  Keep `#screen` for navigation and reserve `am.*` for Studio. For example
  `?am.v.scale=steps&am.compare=scale,dots,steps&am.state=selected&am.width=390&am.sync=1#edit`.
  Unknown choices fall back to baseline, invalid comparisons close and
  unsupported state or width falls back to initial or auto. The link carries
  no edited text, draft fields, feedback, scroll offsets or owner decisions.
- Install synchronous `window.applyDesign({ screen, values, comparison, state })`
  inside the preview **before** calling `parent.scene(screen)`. Validate the
  whole request first. Return true for a supported update, including an
  unchanged selection. Return false without mutation for an incompatible
  combination. Never call scene recursively from this handler. Keep draft,
  selected date, rating, scroll and compatible overlays in stable host state.
  Avoid remounting forms on a design update. Studio keeps the primary frame
  alive through comparison. An explicit jump still resets the scenario.
- Each comparison panel runs the same src or srcDoc behind a private parent
  bridge. Use `parent`, never `top`. Use deterministic, per-frame in-memory
  data. Same-origin frames share browser storage and are not security
  boundaries. Named states seed fresh comparisons only, with an empty string
  for ordinary starts and later navigation. Reset recreates samples. An
  adapter refusal makes the affected sample unavailable. Use «Варианты» to
  search, preview one or compare several options in a single group. Cancel
  or Escape discards the draft selection. «Настройки вида» controls width,
  named state and scroll sync. Focus one on narrow displays, expand it within Studio
  or scroll horizontally at fixed 320, 390, 768 or 1280 px. Auto uses up to
  390 px with room for canvas margins. Scroll sync mirrors vertical window offsets, excluding nested lists.
- «Правки и выбор» applies that panel's option to the original task and opens
  notes. It requires the starting scene. Reproduce any desired element state
  in that task before commenting. Private interactions stay in each sample.
  The owner can separately confirm «Выбрать вариант» or revoke it in an
  immutable build. One combination per screen may be selected. This action
  neither updates lifecycle metadata nor approves the screen. Both decisions
  require the exact project, revision, screen, applicable IDs and feedback.
  `allowApproval={false}` disables both. Local confirmations cannot verify identity.
- Use a new revision for changed content or configuration. Each revision has
  isolated storage. The v3 JSON wraps v1/v2 feedback with project and revision,
  using JSON keys of the form `[screen, sortedGroupOptionPairs]`. Import replaces
  this revision's feedback across combinations and invalidates decisions.
  Stale or incompatible files are rejected. Standalone legacy storage stays
  untouched. Export the current revision's history separately before updating.
  It includes lifecycle metadata, feedback, choice events and latest screen
  marks. History is evidence only and cannot be imported as authority.

### Retained design versions

An option may supply a static version catalog and explicit default. Keep the
option ID stable and the version ID immutable within that option. Changing a
rendering, fixture or snapshot binding requires a new version ID. Rebuild
with a new Studio revision for any changed code or metadata. The host owns
retention and the complete rendering implementation, including compatible
states. Studio neither stores nor fetches snapshot content.

```js
const option = {
  id: 'cover', label: 'Обложка', status: 'current', defaultVersion: 'v4',
  versions: [
    { id: 'v4', at: '2026-12-01T10:15:00Z', status: 'current', snapshot: 'reader-cover-inline' },
    { id: 'v3', at: '2026-11-18T16:30:00+01:00', status: 'proposed', snapshot: 'reader-cover-wide' },
    { id: 'v1', status: 'archived' },
  ],
}
```

- Use the same ID alphabet and lifecycle statuses as options. An active option
  requires a non-archived default. Supply an ISO calendar date and time with
  UTC or an explicit offset in `at`, or omit it when unknown. This is the
  version timestamp, independent of the build revision and decision event.
  Studio shows local dates and times, newest first within each option,
  breaking ties by ID and placing undated entries last. Expand «Архив» to
  inspect retained versions. A missing snapshot reference marks a version
  unavailable. Include public metadata only and use opaque string references.
- Install synchronous `window.applyDesignVersion(request)` before registration.
  It receives the usual screen, stable option IDs in `values`, comparison
  flag and state, plus e.g. `versions: { book: { id: 'v3', snapshot: 'reader-cover-wide' } }`.
  Validate **every** binding and state before mutation. Render the exact retained
  view and return true, or reject atomically. Requests with no versioned
  options still call `applyDesign`. A missing version, reference, adapter or
  rejection must never silently select the latest rendering. The failed
  panel cannot accept feedback. On a rejected primary snapshot select another
  combination explicitly. See the [working adapter](examples/reference-app/mock.jsx).
- Open a panel’s clock button to restrict selection to versions of that
  alternative. The toolbar picker covers the whole group. Old bare IDs
  resolve to the default. Studio pins versioned options as `option@version`
  in both `am.v.GROUP` and `am.compare`. A single preview uses `am.single=1`.
  Example: `/?versions&am.compare=book,cover@v4,cover@v3&am.state=selected#edit`.
  URLs never carry snapshot references. Serve the matching immutable build
  for links to retired versions.
- The same pinned IDs scope feedback keys, design choices and screen marks.
  Neither switching versions nor changing defaults transfers approval.
  Export before retiring a build. History includes public version metadata,
  declared availability, scoped feedback and decision records. It excludes
  host references and arbitrary host fields. Only the feedback file can be
  restored. Unknown, unpinned or removed version keys in a versioned catalog
  and wrong revisions fail validation. Legacy configurations retain the old
  key format. Use a distinct storage key for independent catalogs on one build.

## Planning core and roadmap

Use [standalone plans and roadmaps](playbooks/planning.md) with the
[independent review checklist](playbooks/planning-review.md). The installed
`app-master` CLI provides the planning commands `plan new|ready|done`, `roadmap validate|status|next|parallel`
and `requirements search`. Add `--json` to any command for compact JSON on stdout,
including `{"error":"..."}` with exit code 1 on failure. Use an explicit
`--base origin/main` for landing checks. A reviewed item alone cannot unblock work.

```js
import { roadmapStatus, nextItems, searchRequirements } from '@microwavedev/app-master/planning'

const file = 'planning/roadmap.json'
const options = { base: 'origin/main' }
console.log(roadmapStatus(file, options), nextItems(file, options))
console.log(searchRequirements('export', file))
```

The synchronous ESM API throws on invalid inputs. Use `createPlan(slug, directory?)`
for a new draft path, `readJson(file)` to load JSON, `validatePlan(data, { complete })`
for structural checks and `checkDone(file)` for completion with Git history.
Validators return the validated input. `validateGraph(data)` checks the graph
alone and `validateRoadmap(file?)` includes linked plans. `roadmapStatus` returns
project, resolved base and items. `nextItems` and `parallelItems` accept the
same arguments and return item arrays. `searchRequirements(query, file?)`
returns matching requirements from a roadmap or standalone plan. Roadmap paths
default to planning/roadmap.json.

### Specification Core and delivery checks

Run `app-master spec review` to print the packaged
[reviewer instructions](playbooks/specification-review.md). Use
`app-master spec review --base <commit> --json` for a handoff containing
`guide`, `instructions` and `delta`. Without a base, `delta` is null.
The comparison uses the exact Git revision and the current working tree,
including uncommitted registered specs. Each changed ID has before and after
records. A null side means addition or removal. Use a clean checkout of the
candidate for final review. Pass the request, code changes and test evidence
separately. This command prepares input for an independent reviewer. It never
issues a verdict or writes files.

See [registry examples and CLI workflow](playbooks/planning.md#specification-core).
The `/specification` and `/planning` exports include `listModules(root?)`,
`discoverModules(root?)`, `createSpec("module/slug", root?)` and
`loadSpecifications(root?)`. Pass the resulting Map to `context(records, ref)`
or `searchSpecifications(records, query)`. The planning API adds
`impact(ref, file?)`, `taskContext(id, file?, options?)`, `checkReady(target)`,
`diffBase(base, cwd?)` and `checkCoverage(file, {base})`.
Use `readyItems`, `reviewItems` and `breakdownItems` with the same arguments
as `nextItems`. Parallel now selects execution-ready leaves only.
