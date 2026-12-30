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

## Coordination log

- V1–V5 verified · Studio session, package root on main, 9fe62e0 → 59587e4. [API and integration](../README.md) and [working example](../examples/reference-app/README.md). 32 tests passed, package dry run contained 16 files. Coordinator repeated Chromium checks at 320 and 1024 px. Review caught two comment attribution errors. Forward now preserves the edited context and a sample that has navigated away cannot open feedback for the starting scene.
- V6 verified · pilot session, React prototype, 6a2f791a → 378a5278, build c91fe8fda354445b using package revision 59587e4. Consumer review pending merge. Existing home explorations remain in their original scenario. The current editor exposes independent scale and access choices. Verified direct comparison links, retained draft, equal ratings and private defaults. Special fixtures isolate feedback and reject mismatched imports. Consumer checks passed with 26 matching captures and two detected negative controls. Additional suites captured 83 access and 96 editor views.
- Limits · Chromium only. Device and embedded browser checks remain open. No owner decision recorded. Keep a separate history export before changing revisions. Other consumers with older dependency pins were outside this pilot.
