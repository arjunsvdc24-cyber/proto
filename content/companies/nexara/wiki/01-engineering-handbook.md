---
title: Engineering Handbook
order: 1
---

# Engineering Handbook

Welcome to Nexara engineering. Read this on day 1. Re-read it on day 30. Re-read it before your first PR review with the EM.

## What we believe

- **Ship to production on day 1.** No 'ramp up' ticket that doesn't ship. Your first PR will be in production within your first week.
- **Own your stack.** If you ship it, you on-call it. If you on-call it, you fix it. If you fix it, you write the postmortem.
- **Async by default.** Slack threads, written docs, PR descriptions. No meetings unless they're sprint ceremonies, design reviews, or 1:1s.
- **Blameless postmortems.** We name systems, not people. We focus on what allowed the bug, not who introduced the bug.
- **Source of truth is the doc.** If it's not in a doc, it didn't happen. If it's not in a ticket, it's not getting done. If it's not in a test, it's broken.

## How we ship

The release window closes at 5 PM Bangalore time, every weekday. We don't ship after 5 PM unless it's a P0 incident. We don't ship on Friday unless it's a customer-facing fix. We don't ship on the last day of the month (settlement risk).

Every change goes through PR. Every PR is reviewed by at least one engineer other than the author. Approvals are real commitments. 'LGTM' means 'I would ship this to production myself'.

## How we write code

- TypeScript. Always.
- Tests. Always. Unit + integration + contract.
- Idempotency. Every endpoint that touches money is idempotent. Always.
- Observability. Every endpoint emits structured logs, metrics, and traces. Always.
- Rollback. Every deploy must be rollbackable. Migrations must be backward-compatible.

If you can't write the runbook, you don't understand the system well enough to ship it.

## The release train

We deploy to staging continuously (every merge to main). We deploy to production twice a day (11 AM and 4 PM, Monday-Thursday). The 4 PM production deploy is the last of the day. Friday deploys are customer-facing fixes only.

If your change isn't in the 4 PM train, it ships at 11 AM the next business day. Don't ask for an exception. The window exists so the on-call team can sleep.

## Where to ask for help

1. Read the docs in `/docs/`.
2. Search the issue tracker.
3. Post in #eng-help with a clear, specific question.
4. If still stuck, ping your EM directly on Slack.

Don't sit on a blocker for more than 4 hours. Ping someone. We'd rather answer a 'dumb question' than have you stuck for a day.

## Where NOT to ask for help

- Email. Email is for external (customer-facing) only.
- DMs to senior engineers without context. Always post in the channel first.
- 'Hey, can I get a quick code review?' — open the PR, link it, describe the change.

## Glossary

Quick reference. Hover any of these on the dashboard to see the one-line definition.

**ship it** — push to main, fix in the next commit. We prefer merged working code over perfect unmerged code.
**sort it before merge** — small focused diffs, not a 2-day storm. Reorder commits so the diff tells a story.
**release window** — twice-daily prod deploy at 11 AM and 4 PM Bangalore. Friday is fixes only.
**blameless** — when a thing breaks, we look at systems, not people. Theon-call is not at fault for the bug.
**async** — write it down, don't schedule a meeting. The default is async; meetings are the exception.
**on-call** — the rotation that carries the pager 24/7. We respect their sleep. Pager goes off → ack in 5 min, fix or roll back in 30.
**tech lead** — owns the architecture, code review standards, and unblocks the team. Not the same as EM.
