# Glossary

Domain vocabulary for Athena. This file names concepts; it does not own contracts.
Routes, data ownership, and invariants stay in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md),
and product scope stays in [`docs/ATHENA-SCOPE.md`](docs/ATHENA-SCOPE.md).

- **Session** — A persisted, ordered queue of review cards or exercises with a
  cursor, counts, and a status. Created when a review or practice run starts and
  resumed from its saved cursor.
- **Session stage** — The phase of the current session item: `item`,
  `awaitingRating`, or `summary`. Derived from the session and its attempts; it
  is not persisted, so the backup format does not change.
- **Session outcome** — The domain event that advances a session: a review
  rating, an objective result, a self-assessment rating, or a reflection. Cursor,
  counts, and completion are derived from outcomes in one place.
- **Content graph** — The indexed, published-only view of one academy's content:
  lists by kind, lookups by id or slug, and relation and path-order edges. It
  replaces raw per-kind arrays at the UI seam.
- **Page model** — A data-only projection of a content graph for one route
  (concept, path, evidence, playbook, comparison), including resolved joins and
  a typed not-found result. Rendering stays in the route.
- **Publication selection** — The one pure decision about what enters the
  public content set: published status, the holdout partition, and
  feature-disabled collections. It reports a published row in a disabled
  feature instead of dropping it silently.
- **Academy chrome** — The pure model behind every academy navigation surface:
  labels, grouped items, active state, mobile items, the more panel, and the
  one-vs-many-academy switcher. The document layout renders it.
- **Restore plan** — The validated summary and target of one backup restore.
  `planRestore` decides whether a file fits the selected target and
  `applyRestore` is the only writer.
- **Download status** — The derived offline state of one academy:
  `absent`, `ready`, `stale`, or `evicted`. It combines the stored record with
  cache verification and the manifest content hash; it is never persisted as
  its own source of truth.
- **Practice plan** — The selected exercises for one practice run: an explicit
  exercise, a focus subset, the assessment bank, or a deterministic mixed run
  sampled across exercise types for the local day.
