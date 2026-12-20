## How to work

- **Routine work:** for a clear, low-risk fix, make the smallest complete change, verify it and run the checks. Then stop: no research, extra agents, planning documents or unrelated improvements.
- **"Evaluate" or "review"** means findings, evidence and a recommendation. Edit only if also asked to.
- **Parallel work:** one writer per file; agree a handover before editing another agent's file.
- **Report:** lead with the result. Name the checks run and anything failed, skipped, pending or unmet.

### Reviews

- A model never reviews its own work. If one assistant built the change, a different model or a person reviews it.
- Check each review finding against the files. Fix every high-severity finding or say on the pull request why not.
- No review means no merge: tell the owner.

## Code review rules

Flag these as high severity.

- **Secrets:** a token, key, password or `.env*` file is committed, logged or sent in an error message.
- **Invented facts:** a figure, customer, testimonial, result, citation or test outcome with no source in the repository or the pull request.
- **Approval gates:** automation that deploys, publishes, tags, releases, sends email or writes to production data with no step where a person approves it.
- **Weakened checks:** a test or check skipped, deleted or loosened so that it passes.
