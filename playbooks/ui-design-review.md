# Designing and reviewing interfaces

Use this guide before layout and again on the working result. Follow the product’s design system, platform conventions and supported sizes. Copy only the relevant [templates](ui-templates.md) into the destination project. Use [interface checks](ui-checks.md) for detailed inspection.

## Check local product decisions

Read the destination project's instructions, affected flow, decision records and regression tests. Cite the accepted behavior, its reason and the check that protects it. Before layout, [decide component reuse](ui-design-review.md#decide-component-reuse) by task, entity and permissions. Inspect approved sources and existing consumers. Pass only permitted data before render. Separate approved decisions from proposals and unmerged work. Flag conflicts or missing evidence for the owner.

Trace first use with defaults and a return with saved state. Name the next action, promised result, nearest failure and what must survive recovery. Use synthetic fixtures and the project's supported sizes and runtimes. Plan to record observed states or an explicit gap for each check.

## Choose the scope

- **New product or redesign** — compare directions on a small working slice before expanding. Respect any direction the owner has already fixed.
- **Single control or targeted fix** — start with the affected task, keep the existing system, inspect neighbors and test the nearest failure and return path. Skip unrelated exploration.
- **Concepts or screenshots only** — deliver the requested views and list interactions still unverified. **Review only** ends with findings and recommendations. Stop at any earlier boundary in the brief.

## 1. Turn the brief into an architecture

Describe who arrives, what they already know, what they need now and how they recognize success. Separate requirements, assumptions, open decisions and exclusions. Include first use and return visits.

Before designing any mock, write or update the [page and window map](ui-templates.md#page-and-window-map) in the project. Include every proposed page, dialog, sheet, menu and popover in scope. For each, explain what the user needs, which functions belong there and what the user would lose if the step disappeared. A familiar label, an existing route or a matching screen for another role is insufficient justification.

Try the shortest path first. Can a direct action, an inline section or a state of the current page do the job? Keep a separate page when the task needs its own context or a destination people return to. Use a dialog for a decision that must interrupt work and a menu when people need to choose among actions. Give loading, empty and error states their own mock scenarios where useful without automatically adding destinations.

### Decide component reuse

Before drawing a mock and again when moving it into the application, search the approved UI by user task and entity. Inspect the source, owner and current consumers. Record the decision in the [page map](ui-templates.md#page-and-window-map). Reuse unchanged when meaning and interaction match. Parameterize small differences in content or actions. Extract a shared part when existing flows repeat it but surrounding tasks differ. Keep lookalikes separate when their meaning or behavior conflicts. Wait for actual reuse before building a library.

Have each caller enforce its role's business rules and authorize actions. Pass the view the minimum permitted fields and callbacks needed for this task. Filter before rendering, including derived text, tooltips, accessible names and analytics payloads. Permission to view a summary does not authorize mounting an editor or fetching its data. Omit forbidden subtrees entirely. Hiding them with CSS leaves their data and effects in the page. Count a view only when the user sees the content. Mounting alone must never mark it read or emit an impression.

Share localized copy, date and time formatting with explicit time zones, keyboard behavior and accessible semantics. Give each instance unique IDs for labels and descriptions. Scope styles to the component so one consumer cannot restyle another. [Check all consumers](ui-checks.md#check-component-reuse) when adapting a view.

### Multi-step forms

Give each step one decision or topic. Lead with the current question and its controls. Keep the form title and progress secondary. If a progress bar could be mistaken for an answer scale, try a compact step count. Group fields people answer together and let them skip each optional field independently. Keep an explicit zero distinct from a skipped answer. Omit routine hints repeated across steps.

Show only earlier answers needed for the current decision. Place each beside the question it informs, label its source and keep it distinct from the current input. For free text, use a self-contained question and a separately labeled, verbatim answer. This keeps the question grammatical even when the answer is a fragment or several sentences. Omit the reference when the answer is absent.

Distinguish leaving the form from returning to the previous step through labels and placement. Keep one primary action in a consistent position. When available, give pause and early completion less visual weight and say what each saves or submits. After a pause, resume at the interrupted step with the permitted draft. Keep deletion separate from routine navigation and apply the draft safeguards below.

Let people review and correct answers before submission. An inline summary may suffice. Make the final action name the outcome. When an answer changes, recheck dependent answers, preserve unrelated work and return to the interrupted step or review once conflicts are resolved. [Test the whole form](ui-checks.md#walk-through-a-multi-step-form).

### Justify every modal interruption

Record the trigger, the decision that cannot wait and why an inline action or undo would be insufficient. Let people go back without confirmation whenever return is safe and reversible.

For a private draft, specify who can access it, where it lives, how long it survives and which events erase it. Tell users what they can recover and until when. Warn once, immediately before the action that would actually lose work. Name what will be lost. Give “Keep editing” clear priority and make “Delete draft” a distinct, deliberate choice. [Test dismissal and recovery](ui-checks.md#test-interruptions-and-draft-loss) against those promises.

### Keep navigation predictable

Keep the shared header and primary navigation available in consistent positions and order across ordinary pages, including Profile and Help. Adapt the layout to the available width while preserving access. Decide separately whether to show the header, whether to show primary navigation, which section is current (if any) and which page is the parent. A Back button alone is no reason to hide navigation. Mark the current section visually and programmatically. Leave unrelated sections unselected.

For a focused task or restricted access, record in the [page and window map](ui-templates.md#page-and-window-map) what changes, for whom, why and how to leave safely. Give equivalent destinations the same header layout, transition and return behavior. Respect reduced motion. With a valid origin, both visible and system Back should restore the task, permitted draft, scroll and opener focus. For direct entry without an origin, offer a named link to an accessible parent or other safe destination. [Check real navigation paths](ui-checks.md#review-the-transitions).

### State and services

Trace one task through its data, state owner, service boundary, pending state, result and recovery. Specify what persists, resets or must never be stored. Use synthetic fixtures. For React wiring follow [From a brief](from-brief.md).

### First viewport test

At the smallest supported size, without scrolling, hovering or coaching, can someone name the current context, the next useful action and its likely result? Can they find a meaningful alternative such as changing the date, cancelling or continuing without optional setup? Make the primary path easy to distinguish. Keep alternatives discoverable with less visual weight. Explain blocked actions and show a way forward. On a reading or monitoring screen, prioritize the content or signal. Keep consequential details visible before commitment.

Let longer content scroll naturally. Give a clear cue when the task continues below the fold. Avoid shrinking text, fields and spacing together to fit everything in the first viewport. Keep the current access setting visibly grouped with Save, even when Save is sticky. [Compare layouts](ui-checks.md#compare-screens-and-states) before keeping a denser version.

### Make the task clear with help closed

Let labels, values and actions show what is active and how to change it. If a paragraph teaches someone where to click, [fix the control first](ui-checks.md#give-each-control-a-reason-to-be-here). Remove copy that repeats the controls. Keep essential prerequisites, consequences and recovery beside the decision in the shortest clear wording. Move optional definitions and technical details into [contextual help](ui-checks.md#exercise-contextual-help). Use an expandable section for longer instructions and copyable examples.

## 2. Compare two or three compositions

Pick the same few decisive screens for each direction, including the result or recovery. Hold tasks, copy, fixtures, viewport, theme, state and fidelity constant. Vary information order, grouping, navigation or interaction model. Palette swaps do not test a different composition. For a redesign, include the current experience as a baseline and preserve known constraints.

For example, compare these ways to find a Tuesday workshop and inspect its details. Render **both** the schedule and selected workshop in each direction.

| Direction | Mobile | Desktop | Question to test |
| --- | --- | --- | --- |
| Agenda first | Date strip above chronological rows, detail opens full screen | Agenda with adjacent detail pane | Can a visitor compare nearby times and return to the same row? |
| Calendar first | Week grid above the selected day, detail in a sheet | Month grid with a day panel and drill-down | Can a visitor spot another available day without losing the selection? |
| Search first | Search above matching sessions, detail on a separate route | Filter column beside results with expandable detail | Can someone with only a topic find a session? |

Keep the questions with the coordinator. Give reviewers neutral identifiers and equivalent starting points. Check the first rendered layout early, while revisions are cheap.

Before expanding the slice, [inspect the composition](ui-checks.md#compare-screens-and-states) yourself at actual size, even when pixel tests pass. For each key screen, write down the intended first impression and what caught your eye first. Compare the sequence with empty and populated data. Judge differences by their effect on the task. Leave room for different visual styles.

## 3. Review independently before choosing

Use the [review assignments](ui-templates.md) with separate visual and UX reviewers when authorized. Keep their observations independent of the author and each other until recorded. Withhold walkthroughs, preferred directions, design rationale, expected controls and prior verdicts. Rotate order when possible. Capture first impressions before revealing acceptance checks. If independent review is unavailable, label a self-check as such and record the gap.

### Report the choice

Compare observations per task and viewport. Reproduce blockers, fix within scope and rerun affected tasks. Show the owner matched views, task outcomes, tradeoffs, unresolved risks and a recommendation. Record the owner's explicit choice, revision and scope, or mark it pending. Silence, test results and reviewer preferences cannot select a direction. A choice authorizes only the work it covers.

## 4. Establish the system and expand

After selection, document the chosen layout rules, responsive changes, type scale, spacing, color and contrast, iconography, content conventions and component states. Reuse existing tokens. Choose an existing component when its meaning and interaction fit the task and its touch targets remain large enough and well spaced at the intended size. Show a dense and a sparse example, keyboard focus, disabled controls and recovery. Apply the system to remaining in-scope screens in flow order. Recheck the whole journey, including deep links and return visits. Bring material departures back to the owner.

## 5. Verify the result

Run the [state and transition checks](ui-checks.md) on the actual surface. A pixel comparison detects visible drift against a matched reference. Identical images can preserve confusing copy or a hidden action. Interaction assertions establish specific outcomes. Observe unprompted task attempts to assess discoverability, comprehension and recovery. Report each kind of evidence separately.

For every cited capture, open the linked file, match its description to the promised step, verify the rendered state and check all required viewports. Record missing coverage. Hand off the revision, runnable path where applicable, findings and decision status using the [templates](ui-templates.md). Keep product-specific evidence in the destination project.
