# Athena project instructions

Athena is a static-first, local-first learning engine. `docs/ATHENA-SCOPE.md` is the product and acceptance source of truth; this file owns project-local engineering rules and links to the deeper owners.

## Sources of truth

| Area                                                        | Owner                                                    |
| ----------------------------------------------------------- | -------------------------------------------------------- |
| Product scope and acceptance criteria                       | [`docs/ATHENA-SCOPE.md`](docs/ATHENA-SCOPE.md)           |
| Purpose, setup, commands, limitations                       | [`README.md`](README.md)                                 |
| Academy contract, routes, data ownership, offline, security | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)           |
| Entity examples, ID strategy, editorial workflow            | [`docs/CONTENT-AUTHORING.md`](docs/CONTENT-AUTHORING.md) |
| Visual identity, tokens, RTL, states, accessibility         | [`docs/DESIGN.md`](docs/DESIGN.md)                       |
| Verification policy, commands, risk map                     | [`docs/QUALITY.md`](docs/QUALITY.md)                     |
| Latest executed evidence and residual gaps                  | [`docs/VERIFICATION.md`](docs/VERIFICATION.md)           |
| Actual demo inventory and source audit                      | [`docs/CONTENT-INVENTORY.md`](docs/CONTENT-INVENTORY.md) |
| Domain vocabulary                                           | [`GLOSSARY.md`](GLOSSARY.md)                             |

Do not create a second source of truth. When a contract changes, update its owner in the same change.

## Non-obvious rules

- One engine, many academies. Academy-specific nouns, routes, labels, colors, and content must come from `academies/<slug>/config.ts` and its content/assets. Do not add `if (academy === 'logos')`-style branches to the engine.
- Academy discovery is glob-based. The public release ships `academies/logos/` and `academies/midas/`; `academies/qa-fixture/` is the synthetic third academy and must stay behind `PUBLIC_INCLUDE_FIXTURE=true`. Do not hard-code any slug in the engine, and a public build must not contain QA routes, catalog entries, data namespaces, or offline manifests.
- One public academy means the root route redirects into it and the multi-academy chrome (hub, switcher, all-academy scopes) is hidden by data, never by per-slug branches.
- Only published content enters the public output. Draft content is allowed for authoring but must not be referenced by published paths/items.
- Persistence is local-first: IndexedDB via Dexie for personal data, localStorage only for theme and non-authoritative display mirrors. No backend, account, telemetry, runtime AI, or cloud sync.
- Review writes are transactional and idempotent. A rating must never be counted twice; a failed transaction must not advance the session or show success.
- Backups are untrusted input. Validate strictly before writing, replace rather than ambiguous merge, preview before import, and back up the current scope before replacing. Never weaken these paths to make a test pass.
- Offline readiness is proven by a verified, complete cache. Do not show “ready” after a partial or failed download. Keep the previous complete version until the new one is verified.
- Updates prompt; they never force a reload in the middle of a session. Preserve session state across activation.
- Content Markdown must not contain raw executable HTML. Sources must be real and checked; never fabricate citations, DOIs, statistics, or outcomes.
- Persian UI is native `lang="fa" dir="rtl"`. Use logical CSS properties, local Vazirmatn, Persian digits through `Intl`, and `bdi`/`dir="ltr"` for Latin terms, URLs, IDs, and DOIs. Do not apply letter-spacing to Persian text.
- Hydrate only real interactions. Keep first-load JS within the documented budget; lazy-load heavy storage/editorial tooling.
- Dependency and CI changes must keep the lockfile, compatibility notes, and pinned full-SHA GitHub Actions current. Least-privilege workflow permissions are mandatory.
- Do not commit, push, open a PR, deploy, or publish unless the owner explicitly asks.

## Commands

```sh
pnpm content:validate
pnpm check
pnpm lint
pnpm format:check
pnpm test
pnpm test:e2e
pnpm build
pnpm audit:bundle
pnpm audit:perf
```

`pnpm test:e2e` builds and serves the QA site automatically. `pnpm audit:perf` expects a production-style `dist/` (set `AUDIT_BASE`/`BASE_PATH` to match the base path). See the README for the full command table.

## Change discipline

- Keep one primary writer for the working tree. Delegate only independent research, isolated content batches, or fresh-context review.
- Prefer a tested domain function over component-local policy. Add a realistic negative test for storage, import/reset, offline, and content contracts.
- Verify each vertical slice before moving on; do not use simulated metrics, placeholders, or dead controls as completion evidence.
- Preserve unrelated user changes. Update docs and inventories when content or contracts change.
