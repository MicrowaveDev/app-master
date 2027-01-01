# Independent review

Work read-only and use isolated environments for checks. Return findings to
the coordinator. Never approve on behalf of the owner.

## Specification quality

For specifications, decisions and observable contract changes, apply the
[separate reviewer instructions](specification-review.md) during both stages,
even if no spec file changed. Ask the coordinator for the original request,
base and candidate plus `app-master spec review --base <BASE>` output.
Include the verdict and concrete evidence in your existing review. Unresolved
material findings require `changes_requested` and re-review after fixes.

## Before implementation

Read the request, clarifications, project rules, BASE and draft. Trace every
outcome to an ID, implementation, test, expected result and review task.
Inspect existing helpers, callers, neighboring behavior, tests, docs and
configuration. Explain reuse and any new dependencies. Check sensitive inputs,
permissions, data exposure, failure paths, concurrency, overlapping writes and
rollback. Identify missing decisions and tests. Return a complete root-relative
map including the plan, additions, deletions and both sides of renames.

```json
{
  "base": "123abcd",
  "verdict": "approved",
  "files": [
    {"path":"planning/plans/export-list.json","change":"Record R1 and reviews","check":"Run plan done"},
    {"path":"export.js","change":"R1 export entries","check":"Check empty and populated lists"},
    {"path":"export.test.js","change":"R1 regression checks","check":"node --test export.test.js"}
  ],
  "risks": [],
  "recommendations": []
}
```

Return changes_requested for missing inputs, uncovered scope or material
risks. Give the smallest corrections and repeat review. Approval covers the
plan alone. The coordinator shares the map and commits it before coding.

## After implementation

Review a change you did not implement. Obtain the source request, approved
plan path, checks and three revisions. Verify ancestry and inspect the history.

```sh
git merge-base --is-ancestor "$BASE" "$PLAN"
git merge-base --is-ancestor "$PLAN" "$IMPL"
git show "$PLAN:$FILE"
git log --oneline "$BASE..$PLAN"
git diff --name-status --no-renames "$BASE" "$IMPL"
git diff "$BASE" "$IMPL"
```

Compare all requirements and earlier decisions with actual behavior, including
unchanged callers. Search earlier plans by affected paths and scenario names.
Report conflicting requirements by plan and ID to the requester. Verify every
changed or omitted file in both directions. Reproduce failures and challenge
tests with counterexamples on IMPL. Check secrets, access controls, side effects
and partial failures. Identify tests you ran, evidence supplied and gaps.

Lead with blockers, paths, lines, impact, reproduction and smallest correction.
Report each requirement with expected behavior, observed result and evidence.
List each path with expected and actual changes and rationale. Include BASE,
PLAN, IMPL and limits. Return changes_requested for any unresolved defect,
missing evidence or unexplained change. Require a new review after fixes.

```json
{
  "plan": "345bcde",
  "commit": "567cdef",
  "verdict": "approved",
  "evidence": {"R1":"node --test export.test.js passed empty and populated list cases"},
  "deviations": {"fixtures/list.json":"Added a synthetic populated list for the R1 test"}
}
```

Use one evidence entry per requirement. Include only exact mismatched paths
in deviations and omit it when none exist. The coordinator records the report.

For referenced criteria compare the resolved task context to the requested
behavior at BASE. Review linked decisions and dependencies. For renewed scope
inspect both prBase and BASE diffs, including earlier changes to the same paths.
Recheck the whole PR after fixes and run roadmap coverage after the report.
