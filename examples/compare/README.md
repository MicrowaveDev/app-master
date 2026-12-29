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

The final output line points to a new temporary directory's `report.json`.
Keep that directory for evidence. It contains numbered reference and actual
PNGs plus a diff highlighting changed pixels in pink on gray for equal
dimensions. Different dimensions are reported without rescaling. Exit 0
requires every pair to match exactly. Exit 1 indicates changed pixels,
different dimensions or failed captures. Check `errors` for the failing
side. Exit 2 indicates setup or input errors. No baseline is updated and
no approval is recorded.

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
