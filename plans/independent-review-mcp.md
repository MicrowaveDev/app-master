# Independent review via MCP

Status — proposal only. No server, credentials, deployment or tool grants are part of the Studio release.

## Goal

An independent reviewer can inspect any registered mock, follow a deterministic user journey and return reproducible findings without access to the implementation session. The owner remains responsible for product approval. This service is for offline UI review. Product MCP adapters, production databases, publishing and real user accounts stay out of scope.

## First milestone — read-only local review

Use a local stdio server with an explicit project allowlist and a fresh isolated browser context per run. Start with one synthetic example and no arbitrary URL, path, selector, script or shell inputs. Bind each run to project, immutable build revision, scenario registry version and viewport. Serve only prebuilt trusted local artifacts. Block external requests, persistent profiles and downloads. Treat all screen content, comments and fixture text as untrusted data.

| Tool | Inputs | Observable result |
| --- | --- | --- |
| list_screens | project, revision, cursor | Stable IDs, groups, roles and fixture IDs with pagination |
| get_screen | run, screen | Expected actions, states, element IDs and accessible labels |
| render_screen | run, screen, fixture, viewport | Bounded screenshot and accessibility summary with evidence ID |
| list_scenarios | run | Declared steps and expected outcomes |
| run_scenario | run, scenario, network preset | Per-step outcome, observed state and failure evidence |
| compare_versions | two registered revisions, case ID | Expected and observed dimensions, difference report and evidence IDs |
| get_review_status | project, revision | Owner-provided status if available, otherwise unknown |

No tool changes approval. An absent approval record is unknown. A local Studio status is a user annotation, never an authenticated identity. Define explicit timeout, total steps, screenshot bytes, evidence lifetime and concurrency limits. A denied operation, missing fixture, stale revision, incomplete run or blank capture must never count as a pass.

## Second milestone — findings inbox

Add list_feedback and create_feedback only after the read-only pilot. Write to a separate draft inbox with project, revision, screen, fixture, stable element ID, viewport, severity, steps, expected result, observed result and evidence ID. Validate lengths and ownership, sanitize text at display time and deduplicate by run and finding key. A stale revision must be marked stale. Import into the owner's review only on request. No approval, delete, resolve, raw file access or code execution tool. Keep evidence local and purge on expiry.

## Independent review protocol

1. A coordinator freezes the candidate and the coverage matrix. A fresh reviewer receives the product brief, required tasks and registered IDs only.
2. Walk the primary task on mobile and desktop, then keyboard navigation, empty data, slow responses, error/retry, cancellation and role boundaries. Capture failures before suggesting changes.
3. Require a reproducible finding for each blocker. Report unvisited cases separately. A second session verifies the fixes against the original evidence at the new revision.
4. Present unresolved findings for owner review. Technical success does not trigger a product decision.

## Verification and release gates

- Run against the reference app and a second adapter without editing the reviewer prompt. Repeat runs must start clean. Prove that a deliberately clipped action and a broken retry are found.
- Test cross-project access, stale revisions, oversized output, unknown IDs, blocked network, interrupted sessions, forged approvals, duplicate findings and instructions embedded in page text. Verify the owner's browser storage and baselines remain unchanged.
- Compare coverage, false positives and time per review against the local browser scripts. Ship only if another client can reproduce the evidence and the added interface provides measurable value.
- Decide separately whether remote access is needed. It requires its own access control, retention, privacy review and operating budget.
