# Module contracts and delivery checks · #14

[Goal](#goal) · [Interfaces](#interfaces) · [Sequence](#sequence) · [Evidence](#evidence)

## Goal

Start at main 4ab3fb3. Maintain one searchable source for product criteria independent of delivery plans. Keep Node 22 ESM offline, synthetic fixtures, no external dependencies, UI, publishing or product policy. Existing v1 plans and roadmaps must still load and retain landed history. No automatic migration or inferred approval.

## Interfaces

Use an optional modules.json v1 registry, slug IDs and relative directories. Read one JSON per spec plus optional decisions.json in each spec directory. A requirement has stable module/spec/Rn identity and a check. Decisions have module/decisions/Dn identity, state, rationale and links. Keep history in Git and explicit supersession links. Reject ambiguous paths, symlinks, duplicate IDs and dangling references. Discovery suggests candidates only.
Keep roadmap v1 additive. Epics group leaf tasks and research. Only explicit dependencies order work. Typed next actions distinguish breakdown, planning, review, repair and execution. Only approved actionable leaves can execute in parallel. Keep legacy graphs readable but require approval even for parallel work. Proposed decisions may inform research without authorizing implementation.
Allow a local Rn to import a criterion by reference. Freeze resolution at preReview.base and compare live criteria through review, using historical snapshots once landed. Require independent approval and per-ID evidence as before. Use merge-base diff and an isolated reviewed plan covering the entire candidate PR. No special file exemptions or embedded per-project SHAs.

## Sequence

Coordinator owns edits, integration and push. Independent reviewers return findings only.

1. Registry owner, planning/specification.js and synthetic tests. From interface above build loader, discovery, queries and safe creation. Verify missing registry, root, nested paths and negative references.
2. Git owner, planning/plan.js and git.js. In parallel with graph work after loader, resolve imported criteria, verify review snapshots and compare complete PR path sets. Test uncovered code and changed criteria.
3. Graph owner, planning/roadmap.js. From loader and v1 fixtures derive actions, blockers, reverse impact, task context and unplanned search. Verify cycles, blocked dependencies, stale and requested changes.
4. Coordinator after 1–3 integrates CLI, exports, allowlist, playbook and README. Review combined diff independently. Run npm test, pack dry run and install real archive in empty directory. Check legacy consumer read-only. Push main only after validation.
5. Downstream adoption follows pushed SHA in a separate repository. Preserve historical reports and open decisions, replace project-specific test assumptions with the same generic coverage gate. Require a new isolated approval for revised scope. Check locked install and CI. No product implementation.

## Evidence

Initial inspection found plan-only search, unrestricted parallel selection and no candidate-wide coverage command. Existing history checks already verify separate PLAN, IMPL and report commits. Retain them. Open limitation: Git cannot authenticate independent review or judge evidence quality.

Pre-review follow-up. For renewed approval require an explicit preReview.prBase equal to the merge base if BASE is later. Review the entire prBase..IMPL diff, including existing edits to mapped paths, and also the BASE..IMPL delta. Reject silent carry-over. Disallow epic edges, require explicit leaf dependencies. Only accepted decisions allow linked delivery work. Resolve imported criteria via historical registry at BASE with identical content through IMPL. Keep landed evidence tied to that snapshot even after live edits. Change the old parallel test to assert execution semantics for all schemas.

Implementation notes. Spec status is mandatory. Stable module IDs may retain mixed case. Explicit supersedes preserves historical decisions without making them prerequisites. Advisory discovery never edits the registry. Independent review identified missing imported decision gates, renewed scope drift, dangling standalone imports, unverified approval revisions and symlinked search inputs. Added guards, increased the history read buffer and covered the principal regressions. Use Git history for record evolution. A future improvement is streaming large trees. No external runtime dependencies.

Validation on Node 22.21.1 included synthetic renewed-scope and uncovered product diffs, stale imports, supersession, unplanned search, blocked execution, package dry run and archive installation. The installed binary validated an unchanged 27-item legacy graph.

Final review reconciled pending decisions with the landing action. All 65 tests passed again, including installation checks run separately.
