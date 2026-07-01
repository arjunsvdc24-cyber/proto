---
title: Engineering Glossary
order: 5
---

# Engineering Glossary

The terms we use. If a term isn't in this glossary and isn't in a doc, it didn't happen.

## Sprint

A 2-week iteration. We don't do 1-week sprints. We don't do 4-week sprints. The sprint starts on a Monday and ends on a Friday, 2 weeks later.

## Ticket

A unit of work in our issue tracker. Shaped like a Jira ticket:

- Title: verb + object + scope
- Priority: P0 / P1 / P2 / P3
- Type: Bug / Feature / Research / Improvement
- Description: context, acceptance criteria, out of scope
- Estimate: story points or hours

If a piece of work doesn't have a ticket, it's not getting done.

## PR

Pull request. The unit of code change. Every change to main goes through PR. Every PR is reviewed by at least one other engineer. Every PR has tests. Every PR has a description that answers what, why, and how to verify.

## Release train

The twice-daily production deploy. 11 AM Bangalore time and 4 PM Bangalore time, Monday-Thursday. Friday deploys are customer-facing fixes only. The 4 PM production deploy is the last of the day.

If your change isn't in the 4 PM train, it ships at 11 AM the next business day. Don't ask for an exception. The window exists so the on-call team can sleep.

## Feature flag

A runtime switch that turns a feature on or off without a deploy. Every non-trivial change goes out behind a feature flag. Flags are owned. Flags get cleaned up. The flag dashboard is a tracked artifact.

## P0 / P1 / P2 / P3

Priority levels.

- **P0** — customer-impacting outage, money leaking, security incident. Drop everything.
- **P1** — major functionality broken, significant customer impact. Fix in <4 hours.
- **P2** — minor functionality broken, small customer impact. Fix in <1 business day.
- **P3** — cosmetic, internal, or improvement. Backlog. Fix in <2 weeks.

## On-call

The engineer who is paged when production breaks. 1-week rotations, Monday to Monday. Primary + secondary + manager escalation. You get paged, you acknowledge within 5 minutes.

## Runbook

The doc that tells the on-call engineer how to fix a thing when it breaks. Every service has a runbook. The runbook includes: what it does, common alerts, common failure modes, how to roll back, who owns it.

## Postmortem

A doc written within 48 hours of any P0 or P1 incident. Blameless. The follow-ups get owners and dates. The doc is shared with the whole engineering team. The doc is a learning artifact, not a punishment.

## MECE

Mutually exclusive, collectively exhaustive. The standard for breaking down a problem or a list. From McKinsey. Used at Nexara for priority queue decomposition, retro action items, and design doc structure.

## OKR

Objectives and key results. The standard for setting and measuring goals. Set quarterly. Owned by the EM. Reviewed monthly.

## DORA

DevOps Research and Assessment. The four metrics Google uses to measure engineering performance: deploy frequency, lead time for changes, mean time to recovery, change failure rate. We track all four on the engineering dashboard.

## WCAG

Web Content Accessibility Guidelines. The standard for web accessibility. We target WCAG 2.1 AA for all public-facing surfaces.

## SLO / SLI

Service-level objective / service-level indicator. The metric we promise to maintain (SLO) and the underlying measurement (SLI). E.g. '99.9% of /api/payments requests return <500ms' is an SLO; the p95 latency of /api/payments is the SLI.

## Idempotency

The property that a request produces the same result no matter how many times it's sent. Critical for any endpoint that touches money. Implemented via idempotency keys (UUID sent in the request header, stored with the result, replay returns the stored result).

## Blameless

The standard for incident response and postmortems. We name systems, not people. We focus on what allowed the bug, not who introduced the bug. We assume good intent.
