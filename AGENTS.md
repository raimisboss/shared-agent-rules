# shared-agent-rules

Shared rules for AI coding assistants, copied into each repository's `AGENTS.md` by `scripts/sync.mjs`.

## Checks
- `node --test` after every change.

## Rules
- Standard library only in `scripts/` and `test/`: no dependencies, no network access.
- Every user-visible change gets an entry under `## [Unreleased]` in `CHANGELOG.md`.
- Never commit real repository names, paths, tokens or personal details. Examples use `example-org/...`.
