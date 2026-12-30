# Design variants in Review Studio

Owner request · implement V1–V5 in one Studio session, verify, then migrate an existing journal prototype in a second session. Coordinator maintains this plan. No production services, npm publication, automatic design acceptance or PR merges.

Starting point at ccbc352 on main · Studio filters select subsets of screen IDs. Existing feedback and approval are revision and screen based. Pixel comparison works on captures. The pilot at 04d4ed4 uses separate query flags and galleries. Keep screen IDs, role filters and the no-variants contract stable. Use synthetic data only.

## Studio map and decisions

- Index/header — discover applicable groups for this role and screen, switch designs without losing the task. Hide irrelevant controls. No extra product UI or duplicate screen IDs.
- Comparison workspace — inspect two or more live alternatives at matched size and state, focus one, return to the same task. On narrow screens switch between alternatives at readable scale. Keep all other groups fixed. No Cartesian gallery.
- Feedback and decisions — anchor notes to the actual alternative and element, inspect history and export decisions. Preserve the existing approval path separately. Only the owner chooses a design. Open decisions include the winning alternatives and final product sign-off.

## Delivery gates

Studio session owns package, tests, reference example and playbooks on main. Each step builds on the previous one. Follow [UI review](../playbooks/ui-design-review.md).

1. **V1 · Contract and navigation.** Optional designVariants with stable group/option IDs, labels, baseline and scope (global, flow/screen set, component). Validate configuration. Provide a host adapter to apply compatible changes in place, retaining draft, date, ratings, scroll and compatible open state. Deep links restore selection. Test invalid links, rejection, role and screen changes, independent groups and legacy use.
2. **V2 · Interactive comparison.** Pick alternatives, render isolated interactive frames with equal synthetic input, independent interactions, responsive focus/fullscreen and return. Share a comparison URL. Test sibling isolation and cleanup.
3. **V3 · Reproducible states.** Named states, shared viewport controls, optional synchronized scrolling. Repeat open, selected and recovery states across alternatives. Test reset, unsupported states and sizes.
4. **V4 · Feedback and lifecycle.** Scope comments and decisions by project, revision, screen and design combination. Preserve legacy feedback. Distinguish current, proposed, chosen, implemented and archived options. Support history and export. Verify imports, edits, stale revisions and switching cannot transfer approval. No real owner decision in tests.
5. **V5 · Adoption.** Document API, reference implementation, agent workflow, matched comparisons, explicit decisions, archive and removal of experimental paths. Run npm test, npm pack --dry-run, real browser checks at mobile and desktop, verify no review code leaks. Return commit, evidence and limitations.
6. **V6 · Pilot session, only after V5 verification.** Update the journal React mock and its dependency, page map, tests and instructions in the consumer repository. Expose existing home directions, rating scales and whole-entry access alternatives in Studio within compatible scenarios. Preserve historical links, privacy and defaults. Verify role filters, draft retention, independent groups, open/selected comparison, direct links and standalone UI. Run consumer gates and provide runnable preview and PR. No live product changes.

## V7 · Simplify comparison controls

The current comparison repeats option names, mixes checkboxes with focus buttons and offers a redundant side-by-side action when all panels are visible. The first viewport should show what is compared and how to change the selection without scanning three toolbars.

**V7a · Design review, completed.** One new session owns three runnable, isolated studies in the examples directory. Compare A (one compact toolbar with a dropdown), B (a collapsible side panel) and C (selection from the panel headers or canvas). Keep the existing Studio as a baseline. Use the same synthetic screen, seven alternatives, starting selection, dates, statuses, copy and sizes throughout. No public API or default Studio changes. The coordinator verifies results and records the owner's choice separately. The owner selected A from revision 4b12ced for the comparison interface.

### Page and window map

- Comparison canvas — identify the screen, inspect matched interactive previews, focus one and return to the same selection. Use an automatic layout and remove the redundant «Рядом» control. On narrow screens retain readable previews with an explicit switcher.
- Alternative picker — change the set without crowding the canvas. Allow one or several items, distinguish preview selection from owner decisions, prevent an empty result, support search, dated status rows, collapsed archive and cancel. Use illustrative timestamps only.
- View settings — adjust device width, state and linked scrolling. Keep reset and link sharing discoverable with clear names and feedback. Preserve the active comparison on return.
- Panel actions — reach feedback and inspect a version from its own panel. Keep full-screen access visible. Do not issue real decisions or expose review controls inside the product.

Verify direct URLs, controls, keyboard dismissal and focus return, overflow, one and several selections, open and closed states at 320, 390 and desktop widths. Provide runnable links and matched screenshots. **V7b · Approved direction A.** Implement the compact toolbar and dropdown picker in the shared shell and run V1–V6 regression checks, including old links, independent frames, feedback scope and no-variant mode.

## V8 · Version history per alternative

**Authorized for implementation.** Keep a stable alternative ID across revisions. Define immutable version IDs, timestamp with timezone, lifecycle status and a reference to a reproducible snapshot supplied by the host. Distinguish the version timestamp from build time and decision time. Render missing dates honestly. Keep lifecycle, comparison selection and approval separate. The host supplies and retains available snapshots. Studio must report unavailability explicitly and avoid falling back to a different version.

The history view should sort newest first, show date and time in the viewer's locale, expose archived versions on request and compare two revisions of the same alternative. Preserve version-specific links, feedback and exports. Never transfer approval to a newer version. Support legacy configurations, missing snapshots and stale imports. Test time zones, identical timestamps, removed revisions, archive recovery and cross-version isolation. V7a simulates this metadata without introducing storage or historical claims.

## V8.1 · Consistent single selection

The owner requested a shared StudioSelect based on the active preview switcher at 57bcf9f. The Studio session owns implementation, guidance and regression tests in this repository. Preserve historical V7a studies, product controls and the multi-selection picker.

- Header — filter screens by role and choose a dependent scenario. Retain the current draft and the empty “all” value.
- Design bar and recovery — choose a version with status, keep unavailable rows disabled and preserve the applied value on rejection.
- Screen index and comparison dialogs — select network mode, named state and viewport width. Keep empty initial state and automatic width (zero). Preserve apply and cancel semantics.
- All seven sites and the original switcher share keyboard and touch behavior, selected mark, wrapping labels, viewport-aware placement and focus return. Reserve the count for preview switching. Escape dismisses the list before its parent dialog.
- Document the Studio-only rule against native single selects and enforce it in automated checks. Verify at 320, 390 and desktop widths with actual open menus, including disabled rows and nested dialogs. Run package, reference and consumer smoke checks.

## Coordination log

- V1–V5 verified · Studio session, package root on main, 9fe62e0 → 59587e4. [API and integration](../README.md) and [working example](../examples/reference-app/README.md). 32 tests passed, package dry run contained 16 files. Coordinator repeated Chromium checks at 320 and 1024 px. Review caught two comment attribution errors. Forward now preserves the edited context and a sample that has navigated away cannot open feedback for the starting scene.
- V6 verified · pilot session, React prototype, 6a2f791a → 378a5278, build c91fe8fda354445b using package revision 59587e4. Consumer review pending merge. Existing home explorations remain in their original scenario. The current editor exposes independent scale and access choices. Verified direct comparison links, retained draft, equal ratings and private defaults. Special fixtures isolate feedback and reject mismatched imports. Consumer checks passed with 26 matching captures and two detected negative controls. Additional suites captured 83 access and 96 editor views.
- Limits · Chromium only. Device and embedded browser checks remain open. No owner decision recorded. Keep a separate history export before changing revisions. Other consumers with older dependency pins were outside this pilot.
- V7a verified · design session, 5e6f375 → 4b12ced. [Run all three studies and inspect the paired captures](../examples/studio-studies/README.md). Passed Chromium checks for A, B and C at 320×568, 390×844 and 1366×840. Coordinator verified picker dismissal and focus return and checked corrected button orientation in B. Package checks passed (32 tests, 16 packaged files). The existing Studio remains unchanged. The subsequent owner decision is recorded below.
- Owner decision · A from 4b12ced selected for V7b. Continue V7b and V8 in the same design session. This selects the comparison layout only. Individual product screens and versions still require their own decisions.
- V7b and V8 verified · same Studio session, 8a1d793 → 435ce68. [Run the reference](../examples/reference-app/README.md) and [inspect the version checks](../examples/reference-app/versions.mjs). Compact A toolbar, multiselect and host-provided versions shipped on main. Independent review identified loss of the active mobile version on fullscreen return and a dead end for an unavailable default. Both have regression coverage. Chromium version checks passed at 320, 390 and 1366 px, Studio regressions at 320, 390 and 1024 px. 35 package tests passed and the package dry run included 16 files.
- Coordinator repeated version tests and V6 scenarios in an isolated consumer build with updated test selectors for the new controls. Existing deep links, drafts, role filters, comparison, standalone mode, feedback and special fixture isolation passed. No consumer pin or snapshot catalog changed. Hosts remain responsible for retaining immutable snapshots and serving the corresponding builds. Cross-engine and physical-device verification remain open.
- V8.1 verified · same Studio session, 0cafd8d → 1ec169f. All seven native single selects and the original switcher now use StudioSelect. [Regression check](../studio-select.test.js) and [browser checks](../examples/reference-app/select.mjs) cover the shared rule and interactions. 36 tests passed. Chromium reference checks covered 320, 390, 1024 and 1366 px. The isolated journal build passed role, scenario, network, draft, design and settings checks at 320, 390 and 1280 px. Follow-up fixes preserved short field labels on mobile and removed the selection mark from unavailable snapshots. Consumer pins and historical studies remain unchanged.
- V9 · [#9](https://github.com/MicrowaveDev/app-master/issues/9). One type selector and one option selector preserve independent selections in a single row. The comparison action opens the existing multiselect. The baseline stays first and other proposals follow their introduction dates. Existing links keep explicit panel order. Checked ordering, undated fallback, type changes, comparison and return in the reference app.
