# Interface checks

Use the relevant checks from the [design and review workflow](ui-design-review.md) on the first layout and again before handoff.

## Start with a decision

Write one sentence describing the user, the moment and the intended result. For example, “On a phone, a returning customer needs to find a delayed order and see the next step.” Identify what should be noticed first, what can wait and what success looks like. On a reading or monitoring screen, the content itself may be the priority.

For each changed flow, fill in the relevant rows below. A few lines in the review are enough. Keep explicit requirements, later decisions and design suggestions separate.

| Starting state | Action | Expected change | Must stay stable | Evidence to collect |
| --- | --- | --- | --- | --- |
| Empty workspace | Create first item | Show the new item and how to edit it | No unrelated setup required | First-use walkthrough |
| File selected | Cancel replacement | Previous selection remains | No new permission or false success | Before and after values |
| Reading a message | A new message arrives | Show a way to jump to it | Current text, scroll and tab positions | Interaction test and paired views |
| Saving fails | Retry | Explain what was saved and what can be recovered | Prior valid destination and user input | Failure and recovery test |

Pick cases that fit the product. Include the normal path and the most consequential failure. Consider first use, partial setup, loading, no results, permission denied, retry, completion and reopening.

## Check each page and window against the map

After the unaided walkthrough, compare the actual path with the [page and window map](ui-templates.md#page-and-window-map). Check each role and relevant state. Can the user predict the destination from its label, find the promised functions and return without losing work? Flag missing functions, unplanned detours and duplicate destinations.

When a function moves or disappears, revisit its parent menu, page and entry points. Try removing each extra step. If a single remaining action works directly, expose it where needed. Keep a separate step when it still protects a decision or preserves context. Update the map and retest the shortened path before handoff.

## Give each control a reason to be here

| When the user needs it | Where it belongs | Example |
| --- | --- | --- |
| Every task | Near the content it affects | Date range above a report |
| Occasionally | Preferences or a secondary menu | Default currency |
| Only when enabled | Inside the relevant option | Repeat interval for a recurring event |
| Only to understand a term | Help available by hover, focus and tap | File format or shortcut |
| At completion | Beside the result | View order or download receipt |

- Where a decision is required, emphasize its primary action. Label it with the actual outcome. Show sample data, missing prerequisites and degraded behavior when they change expectations. Distinguish “Saved locally” from “Synced”.
- Show the scope of data collection, external transfers, costs, destructive effects and required consent before commitment. Keep errors and the next recovery action visible. Never hide these in a tooltip.

### Check copy with help closed

- At the narrowest supported size, close help and cover explanatory paragraphs. On first use with defaults, can someone identify the effective state and point to the action that changes it? Repeat after reopening with saved settings. Record what seemed active, the cue and the first action attempted in each state. If the only clue is “select the active option again”, expose the action beside the affected value.
- Restore the text and ask what decision each sentence changes here. Remove repetitions and move optional detail into nearby help. Keep material consequences visible before the action. Describe current behavior separately from what enabling an option would allow. Check that the summary still agrees with the controls.

### Keep labels readable

- Remove repeated headings and decorative containers. Use the product's typography, colors, spacing and icon language across menus, focus states, dialogs and help. Preserve contrast in each supported theme.
- Use the user's vocabulary. Prefer “Download invoice” to “Generate PDF artifact”. Give each field a persistent label (“Event date”). A placeholder may illustrate a format (“YYYY-MM-DD”). Keep required formats, limits and errors visible after typing and programmatically associated with the field. Offer choose, change, clear and cancel where relevant. A compact summary should expose missing setup and failures.

### Check saved and effective settings

- Verify that opening settings alone causes no unexpected capture, permission prompt, payment or network request. For long settings, group by user goal. An accordion suits independent tasks. Keep comparable choices together when users need to see them side by side. Open the relevant group from a setup prompt and focus its control. Preserve in-progress values across sections.
- Try changing, cancelling and saving a choice. Confirm when it takes effect. Force a failed save and retry. Keep unsaved input distinct from the last successful value.
- Compare the saved choice, the collapsed summary and what actually happens after reopening. Test a missing prerequisite, a pending check and recovery. Show the effective mode and a way to restore the preferred one. A file stored locally can still be sent to a service for processing. Check both claims against the actual data flow.

### Separate status and selection

- Place a status beside the item it describes. Deliver an update while someone is reading. Check for duplicate signals, movement and unexpected changes of selection.
- Give independent choices separate controls. Switching a gallery from grid to list should keep the current filter and selection. Make status indicators visually distinct from tabs and buttons.

### Check component reuse

- Capture original consumers before the change. Replay the same scenarios on each original and new consumer in mock and app with matching fixtures, permissions, container widths and devices. Compare against the map, including allowed differences. Try long translations, dates near midnight, keyboard and touch. Preload an offscreen item and verify it remains unread with no impression event until viewed. Render two instances together to catch ID collisions, misplaced focus and leaking styles.
- Switch role or revoke access while a request is pending. Resolve the old request and navigate Back. Check that restricted data and actions stay absent from view inputs, DOM, accessible names and analytics events. Verify forbidden controls never mount or trigger reads and only the permitted action runs on the intended item.

### Review an interactive mock

1. Run every React mock directly, including standalone previews. Repeat the same scenario in Studio when available. On mobile and desktop, open the profile, menus, dialogs and recovery states. Tab through the controls and inspect their accessible names. Flag reviewer instructions, test codes, environment notes or simulation controls inside the product, even if hidden in the initial screenshot.
2. Change the simulated participant or trigger a failure from the shell or launcher. Verify the user sees the appropriate data, error and recovery actions. Check that the product can complete its own steps without a Studio button.
3. For each action, name the user goal and verify the promised result. Save the second item in a filtered list, reopen it and check the first is unchanged. Back should restore the filter, scroll and focus. Remove dead links, empty destinations and buttons that only announce success without doing the work.
4. Repeat as a viewer and an editor. Check that the profile describes the active account and navigation reflects its permissions. Follow a deep link to the second item. Reject a generic dashboard, the first item or another role's controls in place of the requested detail or an access explanation.
5. Try a sensitive step with a synthetic marker. Verify typing, paste and autofill cannot populate a secret, and success and failure cause no external request. If a discard warning appears, cancel it and verify the draft survives.
6. Exercise optional effects separately. For example, save an event with “Notify guests” off by default, then repeat with it selected. Check both outcomes in the simulated recipient's view.
7. [Test composite rows and choice dialogs](ui-checks.md#inspect-controls-while-they-are-open). Check whole-row hover, pressed feedback, keyboard focus and selection. Try long dates and times at narrow widths, then Escape and focus return.
8. Capture the product viewport alone. Include a separate shell screenshot when reviewing Studio itself. Record the scenario and any [boundary violation](from-brief.md#keep-review-controls-outside-the-product-ui) before handoff.

### Walk through a multi-step form

- Inspect every rendered step in [map](ui-templates.md#page-and-window-map) order at actual supported viewport sizes, including the final question and review state. Compare empty, short and long answers side by side. Read each question with and without earlier context. Check that wrapping preserves the grouping and that progress never looks like a second input.
- Walk from entry to result at the narrowest supported width with the software keyboard open during input. Repeat by keyboard alone. Check that focus, the current question and the next action stay reachable.
- Skip each optional field independently. Where zero is valid, compare the saved result for zero with a skipped answer. Edit an earlier answer that changes a later question. Check that stale answers cannot reach the result and that the interrupted step retains valid input.
- Try Previous and Exit separately. Check their destinations and [draft protection](#test-interruptions-and-draft-loss). Pause mid-step and reopen. Check the restored position and contents against the draft policy. Try early completion separately.
- From the final step, review a skipped field and a zero where supported. Correct an answer and return. Verify that review and editing submit nothing and the updated answer appears on review. Force a submission error, retry and verify one result with the expected answers.

### Test interruptions and draft loss

- For each modal, compare the actual consequence of proceeding without it with the reason in the map. Flag interruptions that protect no decision.
- Try visible Back, system Back and Close separately with an untouched empty draft, one filled then cleared, and one still filled. Expect no prompt when nothing would be lost or the draft remains recoverable. At actual loss, verify one warning even when both the app and platform handle navigation.
- Check the dialog’s accessible name and action labels. Start focus on the safe choice. Keep Tab and Shift+Tab inside the modal. Enter must never delete by default. Try “Keep editing” (cancel), Escape and system Back separately on the warning. Each should dismiss only the warning, preserve input and restore focus to the initiating control.
- Choose “Delete draft” explicitly and verify removal without a second prompt. Reopen after safe return, reload and expiry. Compare contents with the promised lifetime and check that another account cannot see the draft.

### Inspect controls while they are open

- Inventory each affected picker, disclosure, selection list and scale. Exercise each distinct control in context, including a second surface for shared components. Capture the closed, open and committed states at the narrowest supported size and on desktop. Include long options, the last item, keyboard focus and the edge of the viewport.
- **One action per target.** For a composite row with one action, move the pointer across its title, details, icon and padding. Give the whole surface one subtle hover highlight. Reserve underlining for inline text links. No lines of text or icons should gain separate underlines or shift. Show pressed feedback only during activation. Keep keyboard focus visible even over a selected row. Mark selection persistently with a cue such as a checkmark that works without color.
- **Choice dialogs.** Present one list with consistent row padding and separators. Keep only details that help distinguish options. Let each row select its option and avoid a stack of identical action buttons. Keep navigation and Add outside the options. Provide visible, accessibly named Close and, for nested steps, Back controls.
- **Selection and return.** Try mouse, touch and keyboard. Navigate, add and cancel separately without accidentally selecting a row. Escape should dismiss only the top dialog and preserve prior input. Check that Back restores focus to the originating row and closing returns focus to the opener. Verify that an unset value, zero and clearing a value are distinguishable.
- **Narrow rows.** Try a long localized date alongside a time at the smallest supported width. Keep the time legible and intact as the date wraps. Check for clipping or overlap with the selection marker. Repeat on [existing consumers](ui-checks.md#check-component-reuse) of the shared row or dialog.

### Exercise contextual help

- For contextual help, give the trigger an accessible name and its own target outside any switch, label or menu button. Try hover, keyboard focus and tap. Move the pointer onto the explanation. If it can be pinned, test pinning and outside dismissal. Opening help must leave the adjacent value unchanged.
- Show a hint only once its target is visible. After scrolling or resizing, can someone point to the exact target and still use it? Reposition or dismiss the hint when the target moves or disappears.
- Open help near each edge of a scrolling panel. Check that the explanation fits above or below the trigger and remains readable. Escape dismisses help first and keeps the parent open. Tab away, open another hint, change sections and scroll the trigger out of view. Check for stray bubbles or lost focus.

### Check ordered scales

- On ordered scales, align each label with its tick or value, including wrapped endpoints. Check direction and midpoint. For dense discrete scales, try a tick per choice, clearly labeled bounds and one readable marker showing the current value at its position. Select both ends and an off-center value on each side. Check for clipping and overlap. In grayscale, can someone point to the selected position and name its label without confusing it with a neighbor?
- Move one increment by keyboard and select adjacent values by touch without precise dragging. Check that a screen reader conveys the question, bounds and current value or unanswered state. For optional scales, select a value (zero if valid), clear it and revisit. No marker or announcement should imply a selection after clearing.

### Check scope and native pickers

- For sensitive choices, show what changes and who is affected before commitment. The collapsed summary and icon must reflect the actual scope, including mixed or unavailable recipients.
- Browser and OS pickers can render outside the captured page. Inspect the open picker on each supported platform where possible and record any gaps. A screenshot of its trigger alone cannot verify the popup. Keep native controls where they serve the task. Replacements need equivalent keyboard access, accessible names, error recovery and dismissal.

### What does an empty screen mean?

| Condition | Message and next step |
| --- | --- |
| First visit | “No events yet” with “Create event” if allowed |
| Empty day | “Nothing scheduled for Tuesday” with “Next day” and the current date still visible |
| Search or filters exclude everything | “No matches for ‘studio’” with “Clear search” and separate active filters |
| Access denied | “You need calendar access” with the available request or account switch |
| Request failed | “Couldn’t load events” with “Retry”. Keep previous results marked stale if available |
| Loading | Announce progress, reserve space and avoid flashing a false zero |

### Can a new user finish without knowing the architecture?

Try the first visit with realistic defaults and no prior knowledge. Repeat with saved data or a connected account. At each step ask what the user must supply, where they can get it, what changes and how they know it worked. A clearer label on an unexplained file picker still leaves a novice stuck. Offer an example, a preview or a safe way to try the task when practical.

### Choose the checks that fit the surface

| Surface | Try this before approving |
| --- | --- |
| General help | Can a newcomer identify the purpose, first step and who sees their data? Keep urgent support directly reachable where relevant. |
| Content page or navigation | Enter through a deep link. Can the reader identify where they are, scan headings and return without losing their place? |
| Form or checkout | Submit incomplete data, fix one field and submit twice. Preserve valid input, associate errors with fields and prevent duplicate effects. |
| Table, chart or dashboard | Compare zero, missing, stale and filtered data. Check units, sorting, empty results and a way to clear filters. |
| Editor or canvas | Change selection, undo, interrupt a save and reopen. Check what persisted and how unsaved work is recovered. |
| Mobile or touch interface | Open the software keyboard, rotate and go back. Keep the focused field and next action reachable. Provide alternatives to hover and precision gestures. |
| Command-line interface | Check help, narrow terminals, invalid input and cancellation. Keep errors actionable and avoid relying on color or animation alone. |

### Make the visual hierarchy deliberate

At actual size, ask what looks interactive and what each icon will do before hover. Check the size and visual weight of icons beside text. Label ambiguous actions and remove misleading cues from decoration.

Glance at the screen without reading. Trace the order of attention, outline the groups and point to the primary action or content. Then read the copy and compare with the intended hierarchy. Reserve strong contrast for important content, actions and warnings. If a badge outweighs the result, reduce its emphasis.

Assign type roles for titles, section headings, values, body and supporting text. Check line height, line length, weight and truncation with real-length synthetic copy. Align comparable numbers and units. Check that headings stand out from body text and supporting text stays legible.

Use at least three visibly distinct gaps. Keep a caption closest to its field, allow more room between related fields and leave the largest break between independent groups. A scale of 4/8/16/24/32 CSS pixels is one example. Choose from the product’s tokens and judge the visible gaps after text wraps.

Use semantic controls with accessible names, roles and states. Check logical focus order and announcements for errors and asynchronous updates. Support text enlargement, sufficient contrast, usable touch targets and reduced motion where applicable. Test important distinctions without color. Check right-to-left layouts when supported.

### Compare screens and states

- **Resize the same screen.** Compare an empty view, one short item and a full view with long labels. On forms, repeat with short input and with all fields filled with long text, both with the software keyboard open and closed. Vary width and height independently just below and above each layout threshold. Measure the actual product viewport in the Studio iframe and standalone preview, including the visible area above the keyboard.
- **Check reflow.** Keep the title, selection and next step easy to locate. Check for stranded controls, excessive gaps and crowded groups. Does the empty view explain how to start? Once populated, does the content take priority over onboarding?
- **Check the usable height.** At the smallest supported height, enable compatible options together. Measure the primary action against the visible part of its scroll container, excluding sticky bars. Check both edges are reachable and clickable. Scroll a dialog to the end, close it and reopen it. Verify the intended reading position, heading, actions and focus, including after a saved choice changes the available actions.
- **Test the gain from compression.** Pair baseline and compact captures at identical viewport, scroll position, data and focus. Measure the change in scroll distance to reach Save with access details visible, or count additional complete rows. Identify the task step this improves. Flag compression that gains no useful content or undermines legibility, grouping or touch targets.

#### Illustrations and charts

- **Read the series in order.** View adjacent screens together. What does each repeated illustration do for orientation, meaning or continuity? Try reducing or removing it on one screen. If the steps become easier to distinguish or the next action comes into view, reconsider its prominence. Give informative images a text equivalent and hide purely decorative ones from assistive technology.
- **Check visual scenes.** Compare the same state at supported aspect ratios and actual display size. Check that cropping, image quality and scale preserve the target and communicate the outcome.
- **Read a chart aloud.** Identify the measure, units, range and time interval. Compare two known values against the fixture. Check that spacing and scale support that comparison and that changes of scale are explicit. Try zero, a missing interval and a single observation. Mark gaps without implying a measured zero or a continuous trend. Provide readable values without relying on color or hover.

### Check the moment of action

- **Audience and effect.** Fill in a draft and open the on-screen keyboard. Check that the recipient, shared content and consequences remain clear next to the submit control. Distinguish personal notes from shared input through persistent labels and grouping. If the destination can change, switch it and check those cues again. After submission, verify the sender's result and the recipient's view, including the absence of private text. Simulate participants only in the review shell.
- **Form and recovery.** Compare untouched, focused, filled, invalid, pending, failed and saved states. Can the user distinguish focus from selection and an unavailable action from one in progress without color? Complete the flow by keyboard alone. Check visible focus through Tab and Shift+Tab, especially near sticky bars. Force a failure, confirm the error is announced, reach the affected field, correct it and retry with other valid values intact. Verify the result is announced and focus remains useful.

### Inspect the whole screen before approving individual controls

Review the first working layout while it is still cheap to change. Repeat after adding features. For visual work, open the rendered screen at its intended size with the pointer away from controls. Inspect hover separately.

1. **Compare like with like.** Put the current screen beside the agreed reference at the same size, theme and state. If there is no reference, use the previous implementation or the stated task. Identify newly competing actions, missing context and deliberate deviations. Keep earlier feedback in scope.
2. **Read it cold.** Without the developer's explanation, name what draws the eye first, what the user can do now and what happens next. If several elements compete, defer decisions that only matter later. Keep consequential warnings visible at the point of decision. Check whether a returning user can skip setup.
3. **Trace alignment.** Follow the leading and trailing edges through headings, fields and actions. Inspect internal padding, baseline, icon spacing and the gap between groups. Check for an isolated button pushed to one side by inherited styles, a detached disclosure icon or a control that touches its border. Compare equivalent controls on adjacent screens.
4. **Review the result again.** For each material mismatch, fix and recapture it or explain the unresolved difference. During a review-only task, report the mismatch and proposed correction. Passing interaction tests and a lack of overflow do not establish visual quality.

## Decide what the interface remembers

Write the lifetime and reset event for each value. Test both preservation and intentional clearing. For example, in a synthetic schedule, use these rules.

| Value | On detail → Back or layout change | On reset or reopen |
| --- | --- | --- |
| Selected date | Keep Tuesday even if today changes | “Today” explicitly jumps to the current date. Fresh visits default to today |
| Filters and search | Keep both and show active restrictions | Clearing the query keeps filters. Restore only agreed preferences on restart |
| Focus and selection | Return to the triggering row by ID | If removed, focus the next row or list heading and announce the change |
| Scroll | Restore the visible row and offset after data loads | A new query starts at the top. Background refresh keeps the reading position |

Test Back, cancel, retry and reload separately. Ignore late responses for an earlier query. Keep account-specific state isolated and avoid persisting sensitive queries by default.

## Review the transitions

Run the relevant checks in the real component. Compare before and after at the same size. For small changes, focus on the affected control, its neighbors and the closest failure path.

Watch a cold entry and a return with slow fonts and images. Inspect intermediate frames for blank flashes, repeated placeholders and shifting controls.

### Compare equivalent destinations

In both the review environment and the standalone preview, follow real links and compare each step with the [navigation matrix](ui-templates.md#page-and-window-map).

- From the same filtered, scrolled task with a draft, try Profile → Back and Help → Back separately. Then try Profile → Help → Back → Back. Check each intermediate destination, filter, permitted draft, scroll and opener focus. Repeat with visible and system Back separately, with normal and reduced motion.
- Open each destination directly in a fresh tab. Follow the named fallback to an allowed page. Check for dead ends, loops and invented history. Repeat as a guest or restricted role and after switching accounts. Verify access, available exits and isolation of private drafts.
- Repeat on narrow and wide screens using only the keyboard. Check header and primary navigation independently, including any collapsed menu. Verify stable order, visible focus, the announced current section (or none) and the correct parent even when it differs from the previous page.

### Test controls across states

1. **Start from defaults.** Check the primary action with missing, partial and valid input. Exercise cancellation and a rejected action.
2. **Use both keyboard and pointer.** Tab to the first row, hover the last, move away, then press Enter. The keyboard target should remain identifiable. Open help with focus and click, dismiss with Escape and check focus returns. Replace distracting outlines only with an equally visible keyboard cue. Check that shortcuts leave text entry alone.
3. **Inspect boundaries.** Open a real menu, select an item and reopen it. Check the first and last options, scrolling, rounded corners and popovers near window edges. Look for clipped highlights, double borders and focus rings competing with selection. Test a long label, an empty value and a realistic localized string.
4. **Compare geometry.** Toggle disabled, enabled, checked and unread states. Compare tab positions, label baselines, button centers and checkbox alignment with wrapped text. Allow intentional reflow. Check minimum and typical sizes, supported themes and a fractional scale such as 150% for thin lines.
5. **Interrupt the flow.** Deliver a late result while reading, switch views, return and retry. Check selection, scroll, draft values and focus. Reopen the app to distinguish saved preferences from temporary secrets and permissions.
6. **Verify the target runtime.** A passing browser test can miss a collapsed menu in a desktop WebView. For engine-sensitive changes, check actual options and selection in the target runtime where possible. Record what remains untested. Use synthetic data and follow local limits on devices and external services.

## Verify reported issues after the independent review

After collecting first impressions, share explicit checks for a targeted second pass.

> Review [flow] as [user] trying to [outcome]. Compare the rendered screen with [reference or stated goal]. Identify the first thing you notice and which decisions could wait. Start at [smallest supported size] with [missing prerequisite]. Try [normal action], [interruption] and [recovery]. Verify [what must remain stable]. Use [local test command or evidence]. Report the highest-impact defect first, its reproduction, expected and actual behavior, and the smallest fix. Identify which claims the evidence cannot establish.

Prioritize misleading outcomes, privacy and lost work, then blocked tasks and accessibility, then visual polish. For repeatable failures add a focused regression assertion to the existing suite. Measure positions for layout shifts and inspect rendered pixels for clipping. A viewport overflow check alone misses a highlight clipped inside its parent.

At handoff, link the relevant evidence and identify the revision, viewport, theme, runtime and data source. Separate a mockup, a rendered UI with simulated services and a verified native interaction. State any gaps. A review-only request ends with findings and recommendations.

Keep product-specific examples, dimensions, test commands and regression history in the project's own documentation. Link to this guide from local instructions when a project also runs standalone.
