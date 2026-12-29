# Interface review templates

Copy the relevant sections into the project. Follow the [workflow](ui-design-review.md) and reserve [detailed checks](ui-checks.md) for the second pass.

## Brief and architecture

- User, moment, job and observable success —
- Required scope, supported surfaces and exclusions —
- Assumptions and questions for the owner —
- First visible priority, predicted result and alternatives —
- Entry → screen IDs → result → return —
- State owner, service boundary, persistence and reset rules —
- Directions and structural difference to test —
- Shared fixture, revision, viewports, theme and starting state —

| Screen and start | Action or interruption | Expected result | Must stay stable | Evidence |
| --- | --- | --- | --- | --- |
| Schedule, Tuesday, topic filter active | Open workshop and go back | Schedule returns | Date, filter, query, row focus and scroll | Paired captures and focus assertion |

## First pass assignments

Send each reviewer only their assignment, neutral builds or captures, audience, starting context, target sizes and synthetic data access. Give UX tasks one at a time. Reset between directions. Keep review controls outside the product view.

**Visual reviewer**

> Inspect each version at [sizes] as [audience]. Before interacting, record the first three things you notice and the action or content you think matters most. Then compare hierarchy, typography, visual weight, grouping, alignment, rhythm and consistency across screens. Point to a specific element and describe its effect at each size. Record observations before suggesting changes.

**UX reviewer**

> Start at [entry] as [user] with [context]. Your goal is [outcome]. Describe what you expect before acting and how you know you have finished. Record first action, alternatives noticed, hesitation, detours, help needed and final result. If stuck, record where and why before asking for help.

Example task cards for a synthetic workshop schedule

1. You have Tuesday afternoon free. Find a ceramics workshop you could attend and tell me when it ends.
2. That time no longer works. Find another option and compare it with your first choice.
3. Your connection failed while checking availability. Find out whether there is still space.

## Second pass and handoff

Reveal the expected outcomes and stability rules. Run [targeted checks](ui-checks.md) and reproduce issues. Record a row per task and direction, including unsuccessful attempts.

| Task / direction / size | First impression or action | Outcome and help needed | Evidence and limitations |
| --- | --- | --- | --- |
| | | | |

- Finding — severity, impact, screen/element ID, starting state and steps
- Expected / observed — include lost context, recovery and smallest correction
- Evidence — revision, runtime, viewport, theme, fixture, capture with step description, test or recording
- Verification — retest result, gaps and unresolved risks
- Owner handoff — runnable link or artifact, matched views, tradeoffs and recommendation
- Direction decision — pending until the owner records a choice, revision, scope and conditions
- Approval for implementation — track separately for the reviewed scope and revision
