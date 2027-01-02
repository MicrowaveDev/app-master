# Interface review templates

Copy the relevant sections into the project. Follow the [workflow](ui-design-review.md) and reserve [detailed checks](ui-checks.md) for the second pass.

## Brief and architecture

- User, moment, job and observable success —
- Local decision, source, rationale and regression check —
- Required scope, supported surfaces and exclusions —
- Assumptions and questions for the owner —
- First visible priority, predicted result and alternatives —
- Entry → screen IDs → result → return —
- State owner, service boundary, persistence and reset rules —
- Directions and structural difference to test —
- Shared fixture, revision, viewports, theme and starting state —

### Page and window map

Complete this map before the first mock. Keep it with the brief or plan and reuse its IDs in scenarios, reviews and implementation. List every user-facing function in scope, including what people can read or decide. Show the parent or entry point for each window and the destination after completion or dismissal. Split rows by role or state when the available functions differ.

| ID and type | Who, when and why | Entry or parent | Information and actions | Why this form | Result and return |
| --- | --- | --- | --- | --- | --- |
| S1 · Schedule page | Attendee planning a day | Home → Schedule | Browse dates, filter by topic, open a workshop | People revisit and compare several sessions | Open S2 or return home |
| S2 · Workshop page | Attendee checking a session before travelling | S1 or shared link | Read time, venue and booking details. Cancel a booking | The details need a shareable destination | Open W1 or return to the same date, filter and row in S1 |
| W1 · Cancel booking dialog | Booked attendee about to release a place | S2 → Cancel booking | Show the session and consequence. Keep or release the place | Another attendee may take the place immediately | Update S2 on success. On dismissal keep the booking and restore focus |

For repeated tasks or entities, add one [reuse decision](ui-design-review.md#decide-component-reuse) beside the affected IDs before layout. Use this pattern and revisit it at implementation.

> IDs, task and entity → approved component, owner and source (or no match) → shared content and behavior → differences in data, actions and permissions by role → reuse unchanged, parameterize, extract a shared part or keep separate, and why.

Add a navigation matrix to the map. Group equivalent pages by ID and split rows when role, entry path, task or width changes the behavior. Record the reason for each exception. Distinguish the structural parent from the actual return target.

| Context and entry | Header | Primary navigation | Current section | Parent | Return or fallback | Reason for exception |
| --- | --- | --- | --- | --- | --- | --- |
| Attendee · S1 → S2 | Shared | Visible | Schedule | S1 | Back to S1 with date, filter, scroll and row focus | — |
| Attendee · shared link → S2 | Shared | Visible | Schedule | S1 | “View schedule” opens S1 | No prior screen |
| Attendee · S2 → W1 | Page behind dialog | Inert behind dialog | Schedule | S2 | “Keep booking” restores focus to the trigger in S2 | Resolve booking cancellation first |
| Guest · direct link to private profile | Public | Public links only | None | Home | “Home” or sign in | Account details require authentication |

Keep urgent help reachable without a blocking sign-in where available. Never expose protected data or restore private input across accounts.

For multi-step forms, give each step an ID even when the route stays the same. Record its question, required and optional fields, earlier answers shown, dependencies to recheck on edit, and where users land after skipping, editing, resuming or finishing early.

For each modal ID, record the trigger, consequence of skipping it, why inline handling or undo falls short, action labels, default focus and dismissal result. For private drafts, include access, storage, expiry and the exact step that loses work.

Record simplifications beside the map. For example, remove the “Options” menu when its only remaining action is “Copy address”. Put that action beside the venue in S2. Retain W1 because skipping the decision risks losing a booking.

### Scenario checks

| Screen and start | Action or interruption | Expected result | Must stay stable | Evidence |
| --- | --- | --- | --- | --- |
| S1, Tuesday, topic filter active | Open S2 and go back | Schedule returns | Date, filter, query, row focus and scroll | Paired captures and focus assertion |

For draft flows, add rows for empty, filled then cleared and filled input. Record the exit path, warning count, focus and contents on return using the [interruption checks](ui-checks.md#test-interruptions-and-draft-loss).

## First pass assignments

Send each reviewer only their assignment, neutral builds or captures, audience, starting context, target sizes and synthetic data access. Give UX tasks one at a time. Reset between directions. Keep review controls outside the product view.

**Visual reviewer**

> Inspect each version at [sizes] as [audience]. Glance without reading. Mark the first three things you notice in order and draw boundaries around items that belong together. Then read the screen and name the action or content you think matters most. Compare hierarchy, typography, visual weight, grouping, alignment, rhythm and consistency across screens. Point to a specific element and describe its effect at each size. Record observations before suggesting changes.

**UX reviewer**

> Start at [entry] as [user] with [context]. Your goal is [outcome]. Describe what you expect before acting and how you know you have finished. Record first action, alternatives noticed, hesitation, detours, help needed and final result. If stuck, record where and why before asking for help.

### Example task cards for a synthetic workshop schedule

1. You have Tuesday afternoon free. Find a ceramics workshop you could attend and tell me when it ends.
2. That time no longer works. Find another option and compare it with your first choice.
3. Your connection failed while checking availability. Find out whether there is still space.
4. Keep a detailed workshop note for yourself. When you finish, tell me who can read it and how you know.
5. Look at [unmarked grayscale capture of a completed survey]. What rating did you give the workshop? Point to the evidence.

## Second pass and handoff

Only after recording unaided first impressions, reveal the local product decisions, expected outcomes and stability rules. Keep independent visual and UX reports separate. Label a self-check and record any missing independent review.

For shared views, [check component reuse](ui-checks.md#check-component-reuse) across original and new consumers, including access changes.

Run [targeted checks](ui-checks.md) on first use and return with saved state. For each task and size record the starting state, action, expected result and actual observation with evidence, or an explicit gap and reason. Include revision, runtime, failed attempts and recovery. Separate browser evidence, native verification and observed user comprehension.

| Task / direction / size / state | First impression and action | Expected vs observed, help needed | Evidence or gap |
| --- | --- | --- | --- |
| | | | |

### Record a visual finding

Use one entry per affected screen, state and product viewport (width × height in CSS pixels). Identify the reviewer and pass (author self-check, independent visual or UX). Keep first impressions separate from later checks. Order findings by [impact on the task](ui-checks.md#verify-reported-issues-after-the-independent-review) and explain why each matters.

Synthetic example for an independent visual pass

| Screen / state / size | Intended priority → first noticed | Impact and priority | Evidence and retest |
| --- | --- | --- | --- |
| Schedule / first visit / 360 × 640 | Find the next workshop → introductory image | Fix before extending the layout. The only date selector sits below the fold with no visible cue to scroll. | Open the first-visit fixture at scroll top. Attach the initial viewport and repeat at the same size after the change. Check the populated view too. |

### Layout evidence for the second pass

- First-pass marks — attention order, perceived groups, reported audience or rating and the cue used
- Surface — Studio iframe or standalone, measured product and visible width × height, threshold tested, keyboard state, focus and input length
- Matched captures — baseline and compact links, scroll offset, measured gain with units, task benefit and readability or interaction costs
- Copy and help (when relevant) — after reopening with help closed, what appeared active and what did the reviewer try first? Record any action discoverable only through prose, what stayed visible or moved, and whether opening and dismissing help preserved the choice.
- Scale — selected value and matching label, reviewer reading without color, mismatch or ambiguity

### Handoff details

- Finding — severity, impact, screen/element ID, starting state and steps
- Expected / observed — include lost context, recovery and smallest correction
- Evidence — revision, runtime, viewport, theme, fixture, capture with step description, test or recording
- Verification — retest result, gaps and unresolved risks
- Owner handoff — runnable link or artifact, matched views, tradeoffs and recommendation
- Direction decision — pending until the owner records a choice, revision, scope and conditions
- Approval for implementation — track separately for the reviewed scope and revision
