---
title: Code Review Guide
order: 2
---

# Code Review Guide

A good code review is a gift. A bad code review is a waste of everyone's time. This guide is for both authors and reviewers.

## For the author

### Before you open the PR

- [ ] Your branch is up to date with main
- [ ] Tests pass locally
- [ ] Lint passes locally
- [ ] You've read your own diff. Twice.
- [ ] The PR title is a one-line summary of the change
- [ ] The PR description answers: **what** changed, **why**, and **how to verify**

A PR description that says 'fixes the bug' will be closed. A PR description that says 'Fixes the JWT refresh loop on /api/auth. Refresh was retrying on 401 because the retry helper didn't check the status code. Adds a status check in the retry middleware. Verify by hitting /api/auth/refresh with an expired token — should return 401, not 500.' is approved in 10 minutes.

### Size matters

A 50-line PR is reviewed in 20 minutes. A 500-line PR is reviewed in 'LGTM with one nit'. Don't ship 500-line PRs.

If your PR is over 200 lines, ask: can this be split? Refactor + feature, schema + handler, types + implementation, etc.

### The 24-hour rule

Open PRs older than 24 hours block the release train. If your PR is open for more than 24 hours, ping the reviewer on Slack. If the reviewer doesn't respond in 4 hours, ping their manager. Don't sit on a stale PR.

## For the reviewer

### The three prefixes

Every review comment starts with one of these:

- `nit:` — non-blocking. Address if you want. Won't block merge.
- `question:` — non-blocking but answer expected.
- `blocking:` — must address before merge.

No 'just one small thing'. No 'minor comment'. No 'this is fine but...'. Use the prefix.

### What to look for

1. **Correctness** — does it do what the ticket says?
2. **Tests** — is the new behavior covered? Are the tests meaningful?
3. **Production safety** — feature flag? Rollback plan? Idempotency?
4. **Observability** — can we see this working in production? Logs, metrics, alerts?
5. **Code clarity** — will the next person understand this in 6 months?

### What NOT to do

- Don't review style when prettier will fix it on save.
- Don't ask the author to refactor unrelated code in the same PR.
- Don't approve with 'LGTM' if you haven't read the diff.
- Don't approve your own PR.
- Don't write a 3-page review. If the change is that bad, ask the author to re-design.

### Tone

Direct, professional, kind. We never say 'you should know this'. We never moralize. We don't review people's English. We review their code. We assume good intent. We give actionable feedback.

If you can't review it well, say so. 'I don't have context on this service, can someone else review?' is a valid response.
