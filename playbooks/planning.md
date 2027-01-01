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

Next returns all unblocked items needing work in document order, including
stale reviews needing attention. Only landed dependencies with all ancestors landed unblock work.
Parallel returns one greedy subset with unique modules and no shared mapped
paths. Confirm actual write boundaries before assigning work, especially
when plans are absent. Search uses case-insensitive substring matching on
requirement IDs, text, checks, evidence and associated plan and item metadata,
including mapped paths. A path match returns all requirements for that plan.
