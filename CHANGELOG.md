# Changelog

All notable changes to this project are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- `scripts/sync.mjs`: copies shared rule blocks into each repository's `AGENTS.md`, creates a `CLAUDE.md` that imports it, and reports drift with `--check`.
- Three shared blocks: `common`, `how-to-work` and `changelog-releases`.
- `git-hooks/pre-push`: blocks pushes to `main` and `master`.
- Example security workflow (secret scan and dependency audit) and Dependabot configuration.
