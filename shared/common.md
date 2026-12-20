## Shared rules for our repositories

These apply in every repository listed in the shared rules manifest. If this file's own rules are stricter, they win.

- **Approval:** work on a branch and open a pull request. Never push to `main` or `master`, deploy, write to production data, publish, tag or release without explicit approval from the repository owner for that action.
- **Facts:** never invent facts, figures, customers, testimonials, results, citations or test outcomes. Say what you checked and what you did not.
- **Secrets:** never commit, log or print tokens, keys, passwords or `.env*` files.
