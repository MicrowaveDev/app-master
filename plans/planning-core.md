# Planning core and roadmap · #11

[Scope](#scope) · [Workstreams](#workstreams) · [Evidence](#evidence)

## Scope

Deliver standalone JSON plans with mandatory requirement coverage, independent
review records and Git evidence, plus a v1 roadmap with dependency queries and
search. Preserve Node 22 ESM, offline operation and zero dependencies. Exclude
publishing, product data, owner approval and project migration.

## Workstreams

1. Plan validation and Git checks own planning/plan.js, git.js and template.
   Input is the four-stage contract. Verify negative coverage, separate commits,
   drift and file deviations with a temporary repository.
2. Graph validation can proceed in parallel in planning/roadmap.js from the v1
   schema. Integrate with step 1 for status. Verify cycle, missing link, search,
   blocking and parallel cases. Assume milestones organize display, only explicit
   dependencies block work and landing needs the review report in a base ref.
3. Coordinator integrates both through planning/index.js, CLI and package
   metadata. Own planning.test.js, README and playbooks. Check JSON output,
   package contents, installed CLI, npm test and npm pack --dry-run. Hand off
   to the coordinator for separate review and downstream adoption.

## Evidence

Starting revision 148fc0a. Keep historical landed reports usable as later
items change the repository. Standalone completion must still check live HEAD.

Implemented the planning export, binary, template, graph queries and two
review guides. Listed each shipped path explicitly for downstream checks.
Independent review found a transitive scheduling gap and coercion of non-string
slugs. Fixed both with regression tests for reversed item order and absent
filesystem side effects. Landing uses report ancestry. Parallel selection
is advisory when maps are incomplete. Rewritten history requires fresh review.

Node 22.21.1 passed all 54 tests including 17 planning tests. npm pack
--dry-run listed 24 files. Installed a local tarball offline in an isolated
directory, created a draft through the installed binary and read all four
stages via the public export. Downstream pins and product rollout remain
with the coordinator.
