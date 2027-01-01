# Compare local synthetic pages

Run from `examples/compare` with Node 22+, the locked dependencies and the
Chromium build for this Playwright version. With a populated npm cache and
browser cache the entire check runs offline.

```sh
npm ci --offline --no-audit --no-fund
node cli.js --help
npm run match
npm run regression
npm run check
```

On an unprovisioned machine, provision the npm cache and Chromium first
(`npm ci` and `npx playwright install chromium` require network access on
a cold machine). The bundled demos serve HTML in memory. Both exercise
an initial view and a click using the same synthetic book title.
`match` exits 0. `regression` changes the button color and deliberately
exits 1. `check` asserts both outcomes and tests local HTTP captures,
different heights, missing pages, redirects and invalid input.

## Compare mock and app or two builds

Start the local synthetic preview separately. Substitute its port below.
The first URL is the reference. Two builds can use different loopback ports.

```sh
node cli.js http://127.0.0.1:5173/mock.html http://127.0.0.1:5173/app.html reader-cases.json
node cli.js http://127.0.0.1:5173/app.html http://127.0.0.1:5174/app.html reader-cases.json
```

Pass a third argument, the path to a non-empty JSON array like
[cases.json](cases.json). Give each case a unique `id` and a visible,
unique `ready` CSS selector specific to the expected state. Optional `fixture`
JSON is exposed as `window.compareFixture` before either page starts.
Both pages must read it or already use the same deterministic synthetic
data. Optional `click` selects one element to click before waiting for
`ready`. Each case starts fresh. Use explicit selectors to distinguish a
real screen from a server returning a generic fallback with HTTP 200.

Only use trusted, self-contained synthetic pages. HTTP hosts are restricted
to 127.0.0.1, localhost and [::1]. Each capture permits same-origin GETs,
rejects redirects, blocks service workers and intercepts WebSockets.
This is not a sandbox for untrusted scripts. Avoid live APIs, secrets,
random data, clocks, video and continuous JS animation.

Each pair uses fresh Chromium contexts at 390×844 and 1280×800 CSS pixels,
DPR 1, light theme, en-US, UTC and reduced motion. The runner waits for
fonts, disables CSS motion and captures the full page with the caret hidden.
Keep OS and fonts consistent. A viewport size alone does not emulate touch.

## Check, inspect or export

The CLI now writes one JSON line to stdout instead of a report path.
No result directory is created by default. Each result includes a public
case ID and viewport, changed pixel count or reason, and failing sides in
`errors`. Use non-sensitive IDs. URLs, fixtures and raw exceptions are omitted.
Exit 0 requires every pair to match. Exit 1 means different pixels, sizes
or capture failure. Exit 2 means invalid setup, including export conflicts.

Append a single result ID to either invocation to narrow the check.
Review and export require that selection.

```sh
node cli.js --demo match --pair initial@390x844
node cli.js --demo regression --pair read@390x844 --review
node cli.js --demo regression --pair read@390x844 --export ./new-pair
```

Review opens one offline Chromium window to inspect A and B at the same
scale outside the product. Escape or closing the window returns to the
terminal with the comparison result. Export creates a new directory under
an existing parent with reference.png, actual.png and (for equal sizes)
diff.png in pink on gray. Existing destinations stay untouched. Neither
action updates a baseline or records approval.

Local Node tools can import `comparePair(reference, actual, { review, directory })`
from this example’s `pair.js` with two PNG Buffers and optional settings.
Await the compact result. Missing or invalid images return a side-specific
reason. Setup and output errors throw. Install this example separately.

## Dependency-free API

The package subpath `@microwavedev/app-master/compare` exposes
`comparePixels(reference, actual)` and `compareScreens(ids, references, actuals)`.
The example imports the source directly. Frames are objects with positive
integer `width`, `height` and packed RGBA `data` (Uint8Array or Uint8ClampedArray).
Pixel results contain `ok`, dimensions, `changed` count and a `diff` frame,
or `ok: false`, `reason: "size"` and both sizes. Pass a non-empty array of
unique string IDs and two Maps keyed by those IDs to compareScreens.
It returns `{ ok, results }` in manifest order. Missing frames fail with
`missing-reference` or `missing-actual`. Unknown keys, malformed frames
and invalid manifests throw. Run `node --test compare.test.js` from the
repository root without installing demo dependencies.
