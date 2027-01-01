# App Master

Work directly on main. Keep the public Node 22 ESM package dependency-free.
Use synthetic examples and offline tests only. Never include application data,
credentials, private references, network clients or import-time patches.
Keep policy, storage, pricing and authorization in the caller.
Document API changes in README.md and review the package files allowlist.
Run npm test and npm pack --dry-run before handoff. Do not publish to npm.

Before designing, implementing or reviewing an interface, use the
[UI design and review guide](playbooks/ui-design-review.md). Include the
guide and affected flows in implementation handoffs. Share the guide and
flow checks with reviewers after their unaided first pass.

Before designing mocks, write or update the [page and window map](playbooks/ui-templates.md#page-and-window-map)
in the destination project. Justify each page and window and list its functions.
For new mock-first applications follow [From a brief](playbooks/from-brief.md).
For every mock, including standalone previews, [keep reviewer controls outside
the product UI](playbooks/from-brief.md#keep-review-controls-outside-the-product-ui).
The [reference project](examples/reference-app/README.md) and
[comparison runner](examples/compare/README.md) have independent installs.
Keep review data out of application bundles. Run real browser checks against
the example when changing Studio. Never issue an owner approval during review.

Use the controlled StudioSelect in design.jsx for every single-choice list
in Review Studio. Keep the counter exclusive to active preview switching.
Preserve empty IDs, numeric zero, status and disabled rows. Check both
opening directions, keyboard and touch, and Escape inside the parent dialog.
The Studio rule excludes product controls, multi-selection and historical
studies. Run npm test and the reference-app Studio and production checks.

For planning work follow [planning](playbooks/planning.md) and
[independent review](playbooks/planning-review.md). For spec, decision or
contract changes, give the independent reviewer the separate
[specification review guide](playbooks/specification-review.md) via
`app-master spec review --base <BASE>`. Check missing guarantees and
redundancy before approval and again on the final candidate.
Discover modules, validate specs and inspect impact before changing criteria.
Read roadmap context and verify ready against the target base before coding.
Preserve decisions and independent reviews. Check the entire candidate diff
and coverage with full history. Never infer acceptance from a plan.
