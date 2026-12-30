# Review Studio · V7a

[Page and window map](../../plans/studio-design-variants.md#page-and-window-map) · [UI review guide](../../playbooks/ui-design-review.md) · [Baseline example](../reference-app/README.md)

From this directory run `python3 -m http.server 4207 --bind 127.0.0.1`.
Open the [study index](http://127.0.0.1:4207/) or start directly with
[A](http://127.0.0.1:4207/studio.html?study=A),
[B](http://127.0.0.1:4207/studio.html?study=B) or
[C](http://127.0.0.1:4207/studio.html?study=C).
Use browser Back to return to the index. The pages need no build or runtime dependencies.

## Review task

Compare train selection for the same day. Inspect one layout, add another,
find an archived layout, cancel a change and return from full screen.
Try an independent train choice, linked scrolling, a local note, a shared
initial state and a reset. On phones switch previews using the arrows or list.

All dates, fares and lifecycle labels are fixtures. The URL carries the study,
set, active preview, width limit, preset, focus and scroll mode. Individual
interactions and notes live in page memory. Reset restores the preset and
keeps notes. No history service, decision or owner approval is connected.

## Chromium self-check

With the server running, use the existing [comparison example](../compare/README.md)
installation (including Playwright Chromium) and run `node check.mjs` here.
It overwrites the paired [captures](captures) and exercises selection, archive
search, empty selection, cancellation, focus return, preview isolation, scroll,
notes, settings, reset, link copying, reload and overflow. Files use the study
letter and viewport width, with `-open` for the picker.

| Viewport | A | B | C |
| --- | --- | --- | --- |
| 320 × 568 | [closed](captures/A320.png) / [open](captures/A320-open.png) | [closed](captures/B320.png) / [open](captures/B320-open.png) | [closed](captures/C320.png) / [open](captures/C320-open.png) |
| 390 × 844 | [closed](captures/A390.png) / [open](captures/A390-open.png) | [closed](captures/B390.png) / [open](captures/B390-open.png) | [closed](captures/C390.png) / [open](captures/C390-open.png) |
| 1366 × 840 | [closed](captures/A1366.png) / [open](captures/A1366-open.png) | [closed](captures/B1366.png) / [open](captures/B1366-open.png) | [closed](captures/C1366.png) / [open](captures/C1366-open.png) |

The train illustration draws attention first in the closed views. A keeps
the picker near the task title but obscures one preview. B keeps both visible
on a wide desktop and consumes horizontal space. C keeps the toolbar short
but moves the previews down and relies on discovery of the header chevron.
Independent usability review, physical devices and other engines remain open.
The owner’s choice is pending.
