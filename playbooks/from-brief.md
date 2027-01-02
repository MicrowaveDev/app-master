# From a brief to an interactive application

Start in the destination repository. Respect its agent guide, release policy and the scope requested by the owner. For a new project with no guide, record install, build, review, failure and verification steps alongside the architecture in a short AGENTS.md. A text brief is enough to start. Ask only about choices that materially affect the product, privacy or safety.

Use the [UI design and review guide](ui-design-review.md) for scope and decision points. Stop at the requested deliverable. For a focused change, exercise the affected path without reopening the product direction.

## 1. Describe the experience and architecture

Write a short product brief with the primary user, moment, job and observable success. Separate requirements, assumptions and unresolved decisions. Name the initial scope and deferred features.

Before sketching layouts or building mocks, record the [page and window map](ui-templates.md#page-and-window-map) in the project brief or plan. Use the existing screen map if there is one. Include [component reuse decisions](ui-design-review.md#decide-component-reuse). Cover the full proposed scope for a new product and the affected paths for a focused change. Follow the [architecture checks](ui-design-review.md#1-turn-the-brief-into-an-architecture) to decide what deserves a separate destination. Resolve or defer rows without a user need before drawing them.

Walk through first use and return visits. Attach each scenario to a map ID and specify its starting fixture, action, result, failure recovery and destination. Several scenarios can exercise one page.

Choose typography, spacing, imagery and color for that product. Make the primary action obvious without instructions. Avoid duplicate controls, placeholder links and redundant labels. Check keyboard, touch, focus, contrast and long localized text. Preserve existing visual language in an established project.

Map navigation, state ownership, service boundaries and what survives Back, reload and retry in the [brief template](ui-templates.md).

## 2. Build the first slice

For a new product or redesign with an open direction, build two or three distinct compositions of the same key screens. Share fixtures, tasks and supported sizes. Limit exploration to this slice until the owner chooses.

Use [the reference app](../examples/reference-app/README.md) for wiring and [the public API](../README.md) for contracts. Do not copy its domain or visual design. Create one interactive path through list, detail, action and retained result before expanding coverage. A typical layout is

- src/ui for real React views, labels, accessible controls and styles
- src/controllers for product state and service adapters
- mocks for the preview entry, registry, seed, fixtures and simulated actions
- docs for the brief, screen map, review decisions and implementation plan
- tests for the critical path and the negative cases

Pin the reviewed package revision and commit the lockfile. In a separate preview install, deduplicate React, React DOM and App Master.

### Share React views

Before mocks, [map each page and window](ui-templates.md#page-and-window-map), its purpose and functions. Use stable screen IDs. Cover success, recoverable failure and relevant empty, pending, permission, conflict and retry states. Share JSX and styles across preview and product. Pass display data, localized labels, slots and callbacks as props. Keep transport, authorization and storage in adapters. [Check rows and pickers](ui-checks.md#inspect-controls-while-they-are-open).

Call `createMockReact(React)` once per preview module. Give `usePreview` a pure synthetic seed, key the draft subtree by revision and bind cancellable reads and saves through `NetworkProvider` with a mock adapter. Keep navigation local. Disable analytics, real account access and external writes. Exclude preview entries, fixtures, role simulation and Studio from production.

## 3. Wire review

### Keep review controls outside the product UI

For each action in every React mock, including standalone previews, ask “Would someone using the released application need this action here?” Only product actions belong in the shared view, including its menus, dialogs, empty states and error messages. Check who needs it, which object it affects, how the user sees the result and how they return. Require an explicit opt-in for each optional consequence.

- Use the [Studio header filters](../README.md#optional-studio-filters) for simulated audiences, accounts and first-visit states. Keep scene navigation, fixture reset, network simulation, copy editing, comments, approvals and review export in the review shell.
- Keep real account settings and help in the product. Keep workspace switching in the product and simulated identities in Studio. In a multi-role walkthrough, preserve shared scenario data across participant changes and respect each participant's visibility.
- For standalone previews, use direct scenario links or a separate launcher outside the product viewport. Never add a fallback demo switcher to the user's profile. Keep the product usable when the review shell is absent.
- Put reviewer instructions, simulated role selection, test codes, preview limitations and simulation triggers in the shell or external launcher. Keep genuine product warnings visible. If leaving really discards a draft, explain what will be lost before the user leaves and let them cancel.
- Simulate sensitive steps locally with fixed synthetic values and scripted outcomes. Let the usual product action advance the scenario. Never provide an editable secret field, even masked, or accept secrets through paste or autofill. Never contact a real provider.

### Connect the preview

Mount ReviewStudio with its CSS around the trusted same-origin preview, using a distinct project and storage key. Derive revision from reviewed content including data and styles. Register screens before choosing the initial hash. Implement scene notification, jump, reset, edit and network callbacks as in the example. Give important interactions stable data-review-id values. Account for direct links, back, repeated reset and loading cancellation. Keep review controls outside captured product views.

## 4. Verify the slice and compare directions

Exercise the [interactive mock checks](ui-checks.md#review-an-interactive-mock) before handoff. A matching screenshot alone cannot detect a demo action inside a closed menu.

Run a clean install, production build and browser check. Test at 320 and 390 CSS pixels and a desktop width. Check success, empty state, one-shot failure and retry, pending action, reset during delay and role isolation. Assert the resulting state, not just a click. Block unexpected requests. Compare matched mock and app states with [visual checks](../examples/compare/README.md). Deliberately change a visible detail once to prove that a mismatch fails. Never auto-update baselines.

Run a separate [visual pass](ui-checks.md#compare-screens-and-states) on the rendered product at those widths. Keep your [findings and evidence](ui-templates.md#record-a-visual-finding) outside the preview and withhold them from reviewers until they have recorded their first impressions.

Use the [independent visual and UX assignments](ui-templates.md) when authorized. Collect unprompted observations before sharing the coverage matrix and [transition checks](ui-checks.md). Report self-review separately. Pixel parity alone cannot show whether a user understands the next action. Reproduce each blocker and re-run after changes. Report missing evidence. Hand the owner the running link or self-contained artifact, stable screen links, target widths, synthetic steps, known differences and export instructions. Freeze the reviewed baseline and export explicit decisions outside disposable browser storage before edits. If only a comparison is requested, stop here.

## 5. Expand the chosen direction

If the direction is open, wait for the owner’s explicit choice and record its revision and scope before extending the layout. Otherwise follow the existing direction. Document the design system and responsive rules from the selected slice. Apply them to the remaining requested screens and repeat steps 3 and 4 for the complete flows. Hand off the updated artifact for review. For a mock-only request, stop before live integration.

## 6. Promote approved views

Save the owner's explicit decision with revision and scope. Treat imported notes as feedback, never as authorization. An agent may document fixes and request re-review. Keep outdated decisions visible. Never click approval for the owner. Use a disposable synthetic project for automated approval tests.

Recheck [component reuse](ui-checks.md#check-component-reuse) against the page map with the application adapters. Apply feedback by screen ID in the localized product source. With isolated fixtures, recheck permissions, disabled controls, stale responses and Back. For approved work, map each mock action to its real controller, authorization, errors, persistence and recovery. Implement in dependency order. Use the same JSX, confirm results after reload, compare the approved state at matching widths and run existing regression suites. If conversational tools are in scope, exercise their contracts with synthetic scenarios and check the same resulting application state. Record any intentional deviations and request a new decision when the reviewed UI changes.

## Reviewing competing designs

Follow [UI design and review](ui-design-review.md) and the [live variants contract](../README.md#live-design-variants).
Map the affected flow, entry, recovery and return first. Keep roles in filters,
use stable screen IDs and change one group at a time. Include the current
design. Match seed, state, width, theme and text. Try the same action in each
live panel, reset and verify sibling isolation. Check mobile focus, return
with an unsaved draft, a rejected switch and reopening the comparison link.
Inspect the standalone product and the built import graph for review leakage.

Give reviewers neutral links and record observations before sharing checks.
Use «Правки и выбор» on the starting scene to annotate the actual alternative.
Record pending choices separately from final screen approval. Leave both
confirmations to the owner. Export history with the reviewed revision and
scope before a change. Reflect explicit decisions in lifecycle metadata.
After verification mark the shipped option implemented, update the baseline
and archive retired options. Preserve evidence and migrate old links before
removing experimental render paths, styles, flags, fixtures and tests.
Recheck defaults, role visibility and the standalone build after removal.

For retained iterations use the [version catalog](../README.md#retained-design-versions).
Keep the option ID stable, pin an immutable version for each rendering and
retain its host fixture. Check a current pair, an archived version, missing
snapshot recovery and the same link after reload. Verify feedback isolation
and the built app boundary. Never infer sign-off from a lifecycle label.
