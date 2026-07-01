---
title: Code Review Guide
order: 2
---

# Code Review Guide

A VaultX PR review has four comment types, clearly labeled:

- `nit:` — non-blocking. Address if you want. Won't block merge.
- `question:` — non-blocking but answer expected. Usually about intent or a control.
- `blocking:` — must address before merge. Usually a correctness, control, or production-safety issue.
- `control:` — must address before merge, AND must be reviewed by a second-line approver. The control comment is a control failure if not addressed.

The `control:` comment is the one that matters most. A `control:` comment on a KYC, AML, or ledger-touching change means the second line of defence (Compliance) must comment approving the resolution before merge. The PR template auto-routes to a Compliance approver if any file in the diff is tagged `controls/`.

## What we look for in a review

1. **Correctness** — does it do what the ticket says?
2. **Control integrity** — does it preserve the control? Is the audit log written? Is the compensating transaction paired?
3. **Regulation** — does it comply? If a clause applies, link to it (RBI Master Direction Digital Lending 2024 §7.3, PSD2 Article 28, DPDPA Section 8, etc.).
4. **Tests** — is the new behavior covered? Are the tests meaningful? Are the control tests there?
5. **Production safety** — feature flag? Rollback plan? Idempotency? Shadow-mode window?
6. **Evidence** — has the engineer attached the evidence (logs, dashboards, control test output) at the time of PR, or before close?
7. **Code clarity** — will the next person (and the regulator's auditor in 3 years) understand this?

## Tone

Formal, precise, kind. We never say "you should know this". We never moralize. We don't review people's English. We review their code. We assume good intent. We give actionable feedback. We link to the regulation, not to our opinion.

## Approvals

A "LGTM" is a real commitment. It means "I would stake my licence on this". A "control-approved" is a separate approval from a Compliance person. The two are not the same. A Critical-risk PR needs three LGTMs (engineering + compliance + risk) before merge.
