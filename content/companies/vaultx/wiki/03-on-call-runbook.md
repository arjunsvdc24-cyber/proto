---
title: On-Call Runbook
order: 3
---

# On-Call Runbook

The on-call rotation is the most important engineering ritual at VaultX. We pay for being on call, we protect the on-call's time, and we run the on-call like a SRE team in a regulated entity.

## The on-call slots

Every pod has 3 on-call slots:

- **Primary (1 week, Monday 09:00 IST to Monday 09:00 IST)**: first responder. PagerDuty rotation. 5-minute acknowledgement SLA. The primary cannot be on PTO for the week they are primary.
- **Secondary (1 week)**: back up the primary. Pages after 5 minutes if primary does not acknowledge. The secondary escalates to the Tech Lead if both primary and secondary are not reachable.
- **Compliance Officer on call (1 week)**: covers any regulated-flow incident. Pages in parallel to the secondary for any P0 or P1 incident that touches a control. Renu Sharma is the default; Aanya Mehta is the backup.

## The SLAs

- 5 minutes: acknowledge the page. PagerDuty tracks this. A missed acknowledgement is a P0 incident for the on-call.
- 15 minutes: mitigate customer impact. Rollback, feature flag, or manual workaround. Documented in the incident channel.
- 60 minutes: communicate. Post the customer-impact estimate, the rollback status, and the next steps in the incident channel.
- 24 hours: blameless postmortem. The postmortem is regulator-readable. The postmortem is retained for 7 years (RBI) or 10 years (DNB).
- 72 hours: regulator notification. If the incident is a P0 that affects customer money or customer data, the regulator is notified within 72 hours. The 72-hour notification is a control.

## What goes wrong on-call

The most common incidents:

- **UPI autopay mandate retry** — a downstream bank's UPI gateway returns a transient 5xx, the customer gets double-charged, the customer-impact dashboard lights up.
- **KYC document upload timeout** — the third-party KYC vendor's API times out, the customer's document is stuck in "pending verification" for 6 hours.
- **OFAC sanctions list update** — a new sanctions list drops at 03:00 UTC, the screening job fails to ingest, the customer-impact dashboard shows unscreened transactions.
- **Cross-border SWIFT message** — a SWIFT message is rejected by the correspondent bank, the funds are stuck in suspense, the customer-impact dashboard shows "pending" for 4 hours.

## The on-call's responsibilities during a P0

1. Acknowledge the page within 5 minutes.
2. Page the secondary and the compliance officer if the incident is regulated.
3. Post a status update in the incident channel every 15 minutes.
4. Mitigate within 15 minutes (rollback, feature flag, manual workaround).
5. Communicate customer impact within 60 minutes.
6. Write the blameless postmortem within 24 hours.
7. File the regulator notification within 72 hours if required.

## What the on-call's manager does

The manager pages the on-call only for P0 and P1 incidents. The manager does not page the on-call for P2 or P3. The manager does not page the on-call for a non-incident. The manager protects the on-call from anything that is not a P0 or P1.

If the on-call is paged more than 3 times in a week, the manager reviews the pages with the pod and decides if the alerting thresholds are correct.
