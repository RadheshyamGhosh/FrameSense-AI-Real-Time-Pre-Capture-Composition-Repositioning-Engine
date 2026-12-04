# Contributing

Contributions to FrameSense AI should keep changes focused, well-typed, and aligned with the layered monorepo architecture documented in [AGENTS.md](./AGENTS.md) and [docs/architecture.md](./docs/architecture.md).

## Local Setup & Verification

```sh
npm install
npm run typecheck
npm run lint
npm run test
npm run build
npm run benchmark
npm run format:check
```

## Guidelines

- Preserve architectural boundaries: keep React UI (`apps/web`), vision adapters (`packages/perception`), composition scoring (`packages/composition`), guidance (`packages/guidance`), feedback (`packages/feedback`), and camera/worker ingestion (`packages/camera`) decoupled.
- Keep expensive pixel inference off the main browser thread inside the Web Worker pipeline.
- Preserve strict TypeScript types and add deterministic unit tests for non-trivial domain or adapter behavior.
- Avoid unnecessary third-party runtime dependencies and do not commit generated `dist/` build artifacts or local `.env` files.

## Commit Hygiene

Use clear, imperative commit messages describing the engineering or user-facing outcome (`feat:`, `fix:`, `docs:`, `ci:`, `test:`), and keep unrelated changes in separate commits.
