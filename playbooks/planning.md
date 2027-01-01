# Planning a change

Run in the project root with Node 22 and Git. Use the installed app-master
binary through npm scripts or node_modules/.bin. No network access is needed.
A standalone plan works without a roadmap.

```sh
app-master plan new export-list
# Fill in the draft, then check the structure.
app-master plan ready planning/plans/export-list.json
# After both reviews and the final report commit
app-master plan done planning/plans/export-list.json
```

Use `--dir path/to/plans` on new for another location. Names use lowercase
ASCII words or numbers separated by single hyphens. Existing files are safe.
Keep drafts out of the roadmap until ready passes. Replace all placeholders,
including the task checks. List source, scope, exclusions, owners, coordination,
dependencies, stop conditions and reproducible expected results.

1. Give each requirements task one unique ID such as R1. Reference every ID
   across implementation tasks, again in verification, and again in final
   independent review (owner `subagent`). Multiple implementation stages are
   allowed. Every stage needs tasks. Keep both review fields null initially.
2. Run ready. It checks structure and coverage and allows open tasks. Obtain
   an independent [pre-review](planning-review.md) before closing requirements
   or coding. Record BASE before changing the plan. Commit approval as PLAN
   with only this plan changed. Keep changes between BASE and first approval
   limited to this file, including intermediate commits. Link the roadmap in a
   later implementation commit and include that change in the map.
3. Implement and verify on IMPL. Preserve the approved contract including
   file checks. Only task completion flags and postReview may change. After
   independent review, record evidence, complete all tasks and commit the
   report separately. Run done on a clean tree with full history. It checks
   ancestry, historical snapshots, the BASE to IMPL file difference (including
   both names of a rename) and drift outside the plan since IMPL.
4. After a fix, clear postReview, test and review the new IMPL, then commit a
   replacement report. Revisit changed scope with the requester and repeat
   pre-review. Git history checks cannot authenticate reviewers or prove a
   written claim. Keep review and merge authority with the project.

## Specification review handoff

For changes to specs, decisions or observable contracts, include specification
review in the independent pre-review and repeat it on the implementation diff.
This also applies when code changes a guarantee without editing any spec.
For unrelated work skip this step. The same independent reviewer can cover
both checks within a stage.

1. Pass the original request, project rules, BASE, candidate, file map and
   relevant evidence. Give the reviewer the separate
   [specification guide](specification-review.md) as a file or pass the
   complete output of `app-master spec review --base <BASE>`. Use the full
   PR base for renewed scope and check the latest iteration as well.
2. Ask for the smallest contract that preserves important behavior and
   decisions. Require a regression example for a gap and a reason a cut is
   safe. Resolve findings before proceeding. Repeat review after fixes.
3. Include the outcome in existing pre-review risks or recommendations and
   post-review evidence for the affected requirements. Keep decision acceptance
   separate. No extra report file is required.

## Roadmap v1

Save this example as planning/roadmap.json.

```json
{
  "version": 1,
  "project": "Example",
  "milestones": [{"id":"m1","title":"First release"}],
  "items": [
    {"id":"list","milestone":"m1","module":"catalog","title":"List entries","dependsOn":[],"plan":null},
    {"id":"export","milestone":"m1","module":"files","title":"Export list","dependsOn":["list"],"plan":null},
    {"id":"help","milestone":"m1","module":"docs","title":"Help page","dependsOn":[],"plan":null}
  ]
}
```

IDs must be unique within their collection. Milestones organize items. Only
dependsOn edges impose order. Each non-null plan must point to a distinct
`plans/<slug>.json` beside the roadmap directory's other plans, relative to
the roadmap file. No traversal or symlinks. Validation checks linked plans,
unknown IDs, duplicate edges and cycles.

```sh
app-master roadmap validate
app-master roadmap status --base origin/main --json
app-master roadmap next --base origin/main
app-master roadmap parallel --base origin/main
app-master requirements search "export" --roadmap planning/roadmap.json
app-master requirements search R1 --plan planning/plans/export-list.json --json
```

All roadmap commands accept a file argument or `--roadmap file`. Status,
next and parallel accept a local Git ref via `--base`. Refresh remote refs
yourself. A missing ref fails. Status reports the resolved SHA or null, each
item and blockedBy. Unlinked items are unplanned. Linked ones are planned,
approved (pre-review), changes_requested, reviewed, landed or stale (see
reason). Only a verified report commit reachable from the supplied base counts
as landed. Later commits do not invalidate that historical check. Without a
base, reviewed work remains reviewed only while live completion checks pass.
Squash merges and rebases can lose ancestry. Verify again on preserved history.

Next lists actions. Use ready for approved implementation or research, parallel
for a greedy subset with disjoint module IDs and mapped files, review for
pre-review, post-review and repair, breakdown for epics without children.
This also narrows parallel on old graphs. Verify real write scope before assignment.
Stale and requested changes require repair. Only landed dependency chains unblock.
The status command also shows tracking groups, waiting and completed items.
Search includes requirement text, checks, evidence, file paths and item metadata,
including unplanned items and registered records.

## Specification Core

Opt in from the repository root with modules.json. Keep existing module IDs
(case sensitive, letters first, then letters, numbers, underscores or hyphens).
Use distinct directories and spec folders. A missing spec folder is fine.
Discovery only suggests package or default specs directories.

```json
{"version":1,"modules":[{"id":"catalog","path":"."}]}
```

In specs/export.json (or override the module's specs directory with a relative
`specs` field), match the filename to the lowercase slug. Keep IDs stable.

```json
{"version":1,"id":"export","title":"Export list","status":"accepted","requirements":[
  {"id":"R1","text":"Write a CSV header","check":"Read the first row","links":["catalog/decisions/D1"]}
]}
```

In specs/decisions.json record the rationale, even while a choice is open.

```json
{"version":1,"decisions":[
  {"id":"D1","status":"proposed","text":"Use UTF-8","rationale":"Interoperability"}
]}
```

Specs and decisions use proposed, accepted, rejected or superseded. Only record
acceptance with project authority. Preserve old records. For a replacement,
mark the old decision superseded and use `"supersedes":"catalog/decisions/D1"`
on its successor. Git preserves prior text. Optional links are prerequisites
on either row type. Use supersedes for history, never a dependency on a retired
decision. Commit criteria before approving delivery. Keep drafts off the graph
and fill spec new placeholders before validation.

```sh
app-master modules discover
app-master modules list
app-master modules validate
app-master spec new catalog/import
app-master spec validate
app-master spec list
app-master spec search CSV
app-master spec context catalog/export/R1
app-master spec impact catalog/decisions/D1
app-master roadmap context export --base origin/main
app-master roadmap ready --base origin/main
app-master roadmap review --base origin/main
app-master roadmap breakdown --base origin/main
app-master roadmap diff --base origin/main
app-master roadmap coverage --base origin/main
```

Optional item fields are kind (task by default, research or epic), parent
(an epic ID), issue (string) and refs (full requirement and decision IDs).
Epics have null plans and no dependencies or parents. Put dependencies on
leaves. Group metadata is descriptive. Link prerequisites on each affected
leaf or import them in its plan. Unaccepted references block delivery but
allow separately reviewed research. For imported criteria replace a first-stage
task with `{"refs":["R1"],"spec":"catalog/export/R1","done":false}`.
Keep local R1 for stage coverage and evidence. Use the standard
planning/plans layout for imports. Context resolves imported requirements
at the reviewed BASE. Renew pre-review after drift. Keep historical IDs for
live roadmap refs even if an old plan can resolve from Git.

Run diff and coverage from a clean full-history checkout of the candidate
head, with the target branch fetched. Coverage requires one linked approved
report spanning the complete merge-base diff, including docs and deletions.
For a replacement plan on an existing branch record the full merge base
as preReview.prBase alongside the new preReview.base. Independently review
the entire earlier diff before approval. Map the union of both diffs to IMPL
and explain every deviation. Never reuse approval on a revised contract.
Coverage checks committed changes and cannot authenticate reviewer identities.
