# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- `scripts/sync.mjs`: copies shared rule blocks into each repository's `AGENTS.md`, creates a `CLAUDE.md` that imports it, and reports drift with `--check`.
- Three shared blocks: `common`, `how-to-work` and `changelog-releases`.
- `git-hooks/pre-push`: blocks pushes to `main` and `master`.
- Example security workflow (secret scan and dependency audit) and Dependabot configuration.
- `.github/workflows/security.yml`: this repository now runs the gitleaks secret scan on its own full history, on every push and pull request.

### Changed
- Example secret scan: the gitleaks container now has no network access, reads the repository read-only and can't see the checkout token, and the job stops after 10 minutes.
- README: "What it does not do" now says that the drift check runs only when someone runs it, and that a secret on any branch fails the example secret scan on every pull request until the secret is changed and the branch is deleted or rewritten.
- `git-hooks/pre-push` no longer prints its override command when it blocks a push, so an AI assistant reading the output isn't shown how to get past it. The override still works and is documented in the hook's header comment and the README.
- README: "What it does not do" now explains that a global `core.hooksPath` stops Git running other hooks in each repository's `.git/hooks`, and how to use a repository's own hooks instead, including in a linked worktree.

### Fixed
- `scripts/sync.mjs` exits with 2 (configuration error) when the manifest is missing, isn't valid JSON or has no valid `repos` list. It used to crash with exit 1, which looked like drift.
