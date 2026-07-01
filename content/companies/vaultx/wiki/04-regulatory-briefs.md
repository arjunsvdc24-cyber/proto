---
title: Regulatory Briefs
order: 4
---

# Regulatory Briefs

Every non-trivial feature at VaultX ships with a regulatory brief. The brief is a 1-2 page document that names the regulation, names the clauses, names the controls, and links to the runbook. The brief is reviewed by the second line (Compliance and Risk) before the feature is approved for the RFC.

## Why we write them

A regulatory brief is the first artifact a regulator asks for when they come in. The brief is the second artifact a new engineer reads when they join the pod. The brief is the third artifact the internal audit team uses to plan the next audit cycle.

A feature without a regulatory brief is a feature we cannot ship. A feature with a stale regulatory brief is a control failure. A feature with a current, peer-reviewed regulatory brief is the kind of feature VaultX is known for.

## What goes in a regulatory brief

1. **Regulation name and version** — "RBI Master Direction — Digital Lending 2024", not "the digital lending thing"
2. **Clauses that apply** — "§7.3 (daily limit cap on UPI autopay), §9.1 (regulator notification SLA)"
3. **Controls the feature touches** — CONTROL-AML-014, CONTROL-KYC-008, CONTROL-LEDGER-022
4. **Data residency** — "Customer PII must remain in India (RBI). DPDPA consent must be obtained before cross-border transfer."
5. **Audit log requirements** — "Every UPI autopay mandate must write an audit log line with: customer_id (hashed), mandate_id, amount, control_id, evidence_url"
6. **Compensating transactions** — "Every ledger write must have a paired reversal. Reversal must be tested."
7. **Shadow-mode window** — "14 days for a regulated flow change, 30 days for a new model"
8. **Evidence required at deploy** — "Control test output (CONTROL-AML-014), regulator-ready export, on-call notification"

## The regulatory brief template

```
# Regulatory Brief: [Feature Name]

**Ticket:** [TICKET-ID]
**Regulation:** [Regulation name and version]
**Clauses:** [List of clauses]
**Controls:** [List of control IDs]
**Data residency:** [Country / region / cross-border]
**Audit log:** [What gets logged]
**Compensating transactions:** [Paired reversals]
**Shadow-mode window:** [Days]
**Evidence at deploy:** [List of evidence]
**Regulator notification SLA:** [Hours]
**Reviewers:** [Compliance + Risk + Tech Lead]
**Date:** [YYYY-MM-DD]
**Version:** [1.0]
```

## Examples of regulatory briefs

- **UPI Autopay Daily Limit Cap** — RBI Master Direction Digital Lending 2024 §7.3, CONTROL-LIMIT-001, India data residency, 14-day shadow mode
- **OFAC Sanctions Screening** — OFAC SDN list 50 CFR Part 501, CONTROL-SANCTIONS-003, US persons data exclusion, 14-day shadow mode
- **Cross-Border Remittance to EU** — PSD2 Article 28, CONTROL-REMIT-007, EU data residency, 30-day shadow mode for new corridor
- **DPDPA Consent Flow** — DPDPA Section 8, CONTROL-CONSENT-012, India data residency, 30-day shadow mode

## What we don't do

- We don't ship a feature without a regulatory brief.
- We don't ship a feature with a regulatory brief that names no clauses.
- We don't ship a feature with a regulatory brief that names no controls.
- We don't ship a feature with a regulatory brief that has not been reviewed by the second line.
