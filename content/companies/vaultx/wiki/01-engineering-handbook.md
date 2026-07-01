---
title: Engineering Handbook
order: 1
---

# Engineering Handbook

Welcome to VaultX engineering.

This is the first doc you should read. The other docs in the wiki assume you've read this one.

## What kind of company we are

VaultX is a regulated neobank. We are not a startup. We are a regulated financial institution that happens to ship software. We hold four regulated licences: RBI Digital Lending (India), DNB Crypto Custody (Netherlands), PSD2 e-money (EU), and SEBI RIA (in progress).

The company was founded in 2019 by an ex-HSBC head of compliance and an ex-Revolut staff engineer. We are 420 people across Mumbai, Bangalore, Amsterdam, and London. We serve 4M retail and SME customers. Every product surface we ship is auditable, reproducible, and recoverable.

## What kind of engineer we hire

We do not hire 10x engineers. We hire careful ones.

A VaultX engineer reads the regulation before writing the spec, writes the audit log before writing the feature, has a rollback plan before the PR is reviewed, rehearses the runbook before the deploy, and files the evidence at the time of PR — not at the time of close.

A VaultX engineer does not deploy on Friday, does not deploy to the ledger without a compensating-transaction pair, and does not let a customer-facing change leave the building without a control test by the second line.

## How we are organised

The engineering org has 5 pods. Each pod owns a set of services, a set of controls, and a set of regulator-facing flows.

- **Ledger Pod** (Priya, Vikram, 8 engineers) — core ledger, KYC service, AML pipeline, cross-border remittance
- **Security and GRC Pod** (Kabir, 5 engineers) — penetration testing, vulnerability management, control library, regulator evidence
- **Platform Pod** (Mihir, 7 engineers) — Kubernetes, Terraform, observability, internal tooling
- **Web and Mobile Pod** (Sneha, 9 engineers) — customer-facing web, customer-facing mobile, design system
- **Data and ML Pod** (Ravi, 4 engineers) — fraud detection model, credit decision model, regulatory reporting

Each pod has a weekly PRR (production-readiness review). The PRR is the meeting where the pod proves to itself that the controls still work.

## The three lines of defence

VaultX operates under the three-lines-of-defence model. We do not collapse the lines.

- **First line: Engineering.** Each engineer is the owner of the controls in the code they ship. They write the control tests, they rehearse the runbooks, they file the evidence.
- **Second line: Compliance.** Renu, Aanya, and the rest of the Compliance and Risk team. They review every regulated PR. They sign off on every P0 and P1 deploy. They are the regulator's voice inside the company.
- **Third line: Internal Audit.** The internal audit team, independent of engineering and compliance. They audit the controls. They audit the audit log. They audit the audit.

If the three lines are working, the regulator trusts us. If the three lines collapse, the regulator finds us.

## The deploy window

Production deploys happen Tuesday through Thursday, 10:00 to 14:00 IST / 05:30 to 09:30 CET.

We do not deploy on Monday (recovery from weekend), Friday (weekend risk), or the day before a public holiday. The deploy window closes at 14:00 IST. Anything not deployed by 14:00 is rolled forward to the next window.

The deploy window is hard. The deploy window is a control.

## The shadow-mode window

A new regulated feature is in shadow mode for 14 days. A new model is in shadow mode for 30 days. A new partner integration is in shadow mode for 60 days. A new region is in shadow mode for 180 days. The shadow mode is a real production deployment that nobody's money flows through, and the metrics are compared daily against the incumbent.

The shadow-mode window is hard. The shadow-mode window is a control.

## The on-call rotation

Every pod has 3 on-call slots: a primary, a secondary, and a compliance officer on call for regulated flows. The 5-minute acknowledgement SLA is hard. The 15-minute mitigation SLA is hard. The 24-hour postmortem SLA is hard. The 72-hour regulator-notification SLA is hard.

The on-call rotation is a privilege, not a punishment. We pay for being on call. We protect the on-call's time. We do not schedule the on-call for the day after a public holiday.

## What you do on day 1

1. Read this handbook.
2. Read the regulatory briefs for the controls you will be working on.
3. Read the runbooks for the services you will be on call for.
4. Meet your pod. Meet your compliance officer. Meet your risk lead.
5. Pick up a Low or Medium risk ticket from the backlog. Not a High or Critical. We earn the right to ship regulated software by first shipping the unre

[…truncated to fit context…]

## Glossary

**ship it** — passed review, tests green, security checks green. Then deploy via the regulated release train. We don't bypass the train for "small" changes.
**sort it before merge** — every commit addresses one concern. Security review must be able to read the diff top-to-bottom and verify each hunk.
**release window** — production deploys happen on Tuesday and Thursday only. Customer-facing fixes are the only Friday deploy. Compliance officer signs every production change.
**blameless** — incidents get postmortems, not blame. The person who pushed the bad config is not the cause; the missing lint rule is. We fix the system.
**async** — security-sensitive discussions go in writing by default. Decisions get a paper trail. If it's not in the channel, it didn't happen.
**on-call** — primary + secondary rotation. 24h shifts, handoff at 09:00 UTC. Pager → ack in 5 min, triage in 15, escalation per runbook.
**tech lead** — owns architecture, code-review standards, threat-model docs. Every PR they review is also security-reviewed.
**data classification** — Public, Internal, Confidential, Restricted. Determines handling, storage, retention, and who can see it.
**zero trust** — every request authenticated and authorized. No implicit "this came from inside the VPC, it's fine."
**audit trail** — every change is logged: who, what, when, why. Logs are append-only and retained per compliance.
