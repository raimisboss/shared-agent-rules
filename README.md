# shared-agent-rules

One set of rules for the AI coding assistants on your team, copied into every repository's `AGENTS.md`, with a drift check and a pre-push guard.

Rules in a file are advice: an assistant can still skip them. So this starter pairs the rules with checks that run outside the assistant: a git hook that refuses pushes to `main`, a drift check you can run on a schedule, and example security scans for pull requests.

## Who it's for

Small teams that use an AI coding assistant across several GitHub repositories and want the same rules everywhere, without copying them by hand.

## What's in it

| Path | What it does |
|---|---|
| `shared/*.md` | The rule blocks. Edit them here, never in the repositories. |
| `manifest.json` | Which repositories get which blocks. The examples use `example-org/...`; replace them with yours. |
| `scripts/sync.mjs` | Copies the blocks into each repository's `AGENTS.md` between markers, creates a `CLAUDE.md` that imports `@AGENTS.md`, and reports drift. Node.js standard library only, no network access. |
| `git-hooks/pre-push` | Blocks pushes to `main` and `master` from any repository on the machine. |
| `examples/github/` | A security workflow (gitleaks secret scan of the full history, `npm audit`) and a Dependabot configuration to copy into `.github/`. |

## Quick start

1. Clone this repository next to your other repositories, so the folder looks like `work/shared-agent-rules`, `work/web-app`, `work/cli-tool`.
2. Edit `manifest.json` to list your repositories and their blocks, and edit `shared/*.md` to say what your team wants.
3. Check, then write:

   ```sh
   node scripts/sync.mjs --check   # exit 0 in sync, 1 drift, 2 configuration error
   node scripts/sync.mjs --write   # update the local clones
   ```

4. In each repository, commit the changed `AGENTS.md` and `CLAUDE.md` on a branch and open a pull request. The script never commits or pushes.
5. Turn on the push guard for every repository on your machine:

   ```sh
   git config --global core.hooksPath "$PWD/git-hooks"
   ```

   To allow one repository to push to `main`, add its absolute path to `git-hooks/allow-main-push`. To allow one push, run `ALLOW_MAIN_PUSH=1 git push ...`.

Pass `--root <folder>` if the clones live somewhere else.

## How the markers work

In each repository, a block sits between `<!-- BEGIN shared-rules:NAME -->` and `<!-- END shared-rules:NAME -->`. Text outside the markers is the repository's own and is never touched. An edit inside the markers counts as drift, and the next `--write` puts the shared text back. A block removed from the manifest is removed from the repository.

## What it does not do

- It doesn't sandbox assistants or keep secrets away from them. For that, see [agent-cage](https://github.com/raimisboss/agent-cage).
- The push guard runs on your machine only. Protect `main` on GitHub too, with branch protection or a ruleset where your plan allows it.
- The drift check doesn't run by itself. It finds drift only when someone runs `node scripts/sync.mjs --check`, so run it before a release or add it to a scheduled job of your own.
- The example secret scan reads every branch, not just the pull request. It checks out the full history (`fetch-depth: 0`), so a secret committed to any branch fails the scan on every pull request, including ones that don't touch it. Treat the secret as exposed: revoke or change it first, then delete the branch or rewrite its history. Deleting the branch alone doesn't make the secret safe.
- The push guard doesn't print its override when it blocks a push, because an assistant reads that output and could copy it. The override is documented only here and in the hook's header comment.
- A global `core.hooksPath` stops Git running the hooks in each repository's own `.git/hooks`. The guard chains only the repository's own `pre-push` hook. Any `pre-commit`, `commit-msg` or other hook there no longer runs until you copy it into `git-hooks/`. Unsetting `core.hooksPath` in one repository doesn't help, because Git falls back to the global setting. To use a repository's own hooks instead, run `git config core.hooksPath "$(git rev-parse --path-format=absolute --git-common-dir)/hooks"` in it, which also works in its linked worktrees. That also switches off the push guard there.
- It doesn't write tool-specific files such as Cursor rules or Copilot instructions. Several assistants read `AGENTS.md`; check whether yours does.

## Tested with

Claude Code, on the author's own repositories. Other assistants that read `AGENTS.md` should work, but they haven't been tested with this starter.

## Checks

```sh
node --test
```

## Want it set up for your team?

[AI Coding Team Setup](https://raimisboss.com/ai-coding-team-setup/): a fixed-price setup of these rules, gates and scans across your repositories.

## Licence

MIT. See `LICENSE`.
