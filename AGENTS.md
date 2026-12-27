# App Master

Work directly on main. Keep the public Node 22 ESM package dependency-free.
Use synthetic examples and offline tests only. Never include application data,
credentials, private references, network clients or import-time patches.
Keep policy, storage, pricing and authorization in the caller.
Document API changes in README.md and review the package files allowlist.
Run npm test and npm pack --dry-run before handoff. Do not publish to npm.
