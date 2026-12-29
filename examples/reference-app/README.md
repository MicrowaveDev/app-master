# Reading bookmark

A reader wants to mark the last page on a phone and recover from a failed save without retyping the number. The book, author and progress are synthetic. No API, accounts or external assets are needed.

## Run locally

Use Node 22.12+ from a checkout containing App Master and its Studio exports. Run these commands in `examples/reference-app`. The package links to the repository root with `file:../..`. Vite resolves one React instance for both packages.

```sh
npm ci
npm run dev
```

Open the loopback address printed by Vite.

| Path | What to try |
| --- | --- |
| `/#edit` | ReviewStudio with the mock in a trusted same-origin iframe. Select the one-shot network error, save, then retry. |
| `/mock.html` | In-memory bookmark. Reload to restore page 86. |
| `/app.html` | Browser storage adapter. Save page 140 and reload to see it again. “Сбросить пример” removes just `reference-reader.page` and restores page 86. |

Both standalone entries mount the same React views and scoped CSS from `reader.jsx` and `reader.css`. The adapters in `mock.jsx` and `app.jsx` implement synchronous read, write and reset. The shared form uses App Master’s simulated request before writing. There is no remote synchronization.

Use a fresh browser context for each comparison. Start either entry at `#book`, `#edit` or `#saved` (a confirmation fixture). Try `/mock.html?network=error#edit` and `/app.html?network=error#edit` with the same viewport and input. The first valid save fails once. Retry without changing the draft. With `?network=slow#edit`, reset during save to cancel it. The default is instant. Stable selectors include `[data-scene="edit"]`, `#page`, `#save`, `#position` and `#reset`.

The Studio bridge registers the three scenes, reports navigation and network changes, and resets the mock on a jump. Pick static labels to edit copy. Dynamic page numbers are fixture data. Studio feedback uses a separate storage key. Vite hashes source files and package metadata at startup or build time for the revision. Restart the dev server after edits before reviewing a new revision.

## Verify

Use the Chromium version for the locked Playwright release. If missing, provision it with `npx playwright install chromium` before running offline checks.

```sh
npm test
npm run test:studio
npm run build
npm run preview
```

Each browser command starts and closes its own loopback Vite server. `npm test` exercises both standalone routes at 320×800 and 1024×800, compares screenshots in memory for book, form, failure and success, and checks validation, retry, cancellation, reset, persistence and storage failure. `npm run test:studio` also verifies the iframe deep link, save and hash navigation. The production build includes all three entries. The Studio checks and production build require the integrated root exports for `./studio` and `./studio.css`.

After building, run `node review-check.mjs` to exercise local decisions on a
disposable synthetic project. Use `npm run preview` to review the immutable
build. Development mode disables approval. With dependencies installed in
the sibling compare example, run `node compare.mjs` to compare book and edit
states at two widths using the packaged runner.
