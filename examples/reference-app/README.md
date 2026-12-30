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

Both standalone entries mount the same React views and scoped CSS from `reader.jsx` and `reader.css`. The adapters in `mock.jsx` and `app.jsx` implement synchronous read, write and reset. Only the mock adapter simulates a network request. The app writes directly to browser storage. There is no remote synchronization.

Use a fresh browser context for each comparison. Start either entry at `#book`, `#edit` or `#saved` (a confirmation fixture). Try `/mock.html?network=error#edit` to simulate a network failure. The first valid save fails once. Retry without changing the draft. With `?network=slow#edit`, reset during save to cancel it. The default is instant. Stable selectors include `[data-scene="edit"]`, `#page`, `#save`, `#position` and `#reset`.

The Studio bridge registers the three scenes, reports navigation and network changes, and resets the mock on a jump. Pick static labels to edit copy. Dynamic page numbers are fixture data. Studio feedback uses a separate storage key. Vite hashes source files and package metadata at startup or build time for the revision. Restart the dev server after edits before reviewing a new revision.

## Verify

Use the Chromium version for the locked Playwright release. If missing, provision it with `npx playwright install chromium` before running offline checks.

```sh
npm test
npm run test:studio
npm run build
npm run preview
```

Each browser command starts and closes its own loopback Vite server. `npm test` exercises both standalone routes at 320×800, 390×800 and 1024×800, compares screenshots in memory for book, form and success, and checks validation, retry, cancellation, reset, persistence and storage failure. `npm run test:studio` also verifies the iframe deep link, save and hash navigation. The production build includes all three entries. The Studio checks and production build require the integrated root exports for `./studio` and `./studio.css`.

After building, run `node review-check.mjs` to exercise local decisions on a
disposable synthetic project. Use `npm run preview` to review the immutable
build. Development mode disables approval. With dependencies installed in
the sibling compare example, run `node compare.mjs` to compare book and edit
states at two widths using the packaged runner.

## Studio map for design review

At /?design&filters#edit a reviewer can change book layout or form actions
above the existing reader without leaving a partially typed bookmark. The
comparison workspace needs separate live readers to try validation and retry
side by side without changing that bookmark. Return to annotate a specific
combination in the existing notes dialog or inspect earlier combinations.
The book, edit form and confirmation keep their original tasks and IDs.
No extra product destinations or decisions are required.

Use `/?filters&design&am.v.actions=row&am.compare=book,cover,compact&am.state=selected#edit`
for a matched pair. Switch to the validation error and retry in just one
reader. Return to the primary task to annotate an alternative. The comparison
uses fresh bookmarks. The input state focuses the field, the selected state
enters 140 and the recovery state submits 313. Use `npm run test:studio` for
the live comparison, history navigation, sibling isolation and cleanup checks.

## Version comparison

Use `/?versions&filters&am.compare=book,cover@v4,cover@v3&am.state=selected#edit`
to compare the inline and wide covers of the same book with page 140 entered.
The toolbar picker changes the comparison set. The clock on either panel
opens that alternative’s version history without changing the product.
Expand the archive to compare v2 (a card) or inspect the unavailable v1.
Open notes on a panel to review that version in the primary task.
A bad primary link such as `/?versions&am.v.book=cover@missing#edit` offers
explicit recovery so a different version cannot be mistaken for the request.

The adapter retains three deterministic layouts in `mock.jsx` and `design.css`.
They share the same synthetic reader state. `?design` remains the unversioned
example and `/?filters#edit` omits design controls. The app entry has no
snapshot adapter, Studio metadata or feedback. Only the Studio entry enables
review controls.

After `npm run build`, run `node versions.mjs` for production Chromium checks
at 320×568, 390×844 and 1366×840. Set `AM_CAPTURE` to an output path prefix
to save paired views, picker and archive. The test verifies independent
drafts, exact inner widths, focus recovery, exports, stale imports, missing
references and a host rejecting the default. It issues no owner decisions.
