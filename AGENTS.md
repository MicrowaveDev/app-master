# App Master

Work directly on main. Keep the public Node 22 ESM package dependency-free.
Use synthetic examples and offline tests only. Never include application data,
credentials, private references, network clients or import-time patches.
Keep policy, storage, pricing and authorization in the caller.
Document API changes in README.md and review the package files allowlist.
Run npm test and npm pack --dry-run before handoff. Do not publish to npm.

For new mock-first applications follow [From a brief](playbooks/from-brief.md).
The [reference project](examples/reference-app/README.md) and
[comparison runner](examples/compare/README.md) have independent installs.
Keep review data out of application bundles. Run real browser checks against
the example when changing Studio. Never issue an owner approval during review.
