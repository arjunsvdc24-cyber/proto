---
title: On-Call Runbook
order: 3
---

# On-Call Runbook

You're on-call. Congrats and condolences. This runbook is your reference for the week. Read it before your rotation starts.

## Rotation

- 1-week rotations. Monday 9 AM Bangalore time to the following Monday 9 AM.
- Primary on-call + secondary on-call + manager escalation.
- PagerDuty handles the routing. You'll get a text + Slack ping + PagerDuty app alert.

## Severity levels

- **P0** — customer-impacting outage, money is leaking, or security incident. Page primary + secondary + EM. Drop everything.
- **P1** — major functionality broken, significant customer impact. Page primary. Fix in <4 hours.
- **P2** — minor functionality broken, small customer impact, or degraded performance. Fix in <1 business day.
- **P3** — cosmetic, internal-only, or improvement. Backlog. Fix in <2 weeks.

When in doubt, page. We'd rather wake you for a P2 that's actually a P0 than sleep through a P0.

## First 5 minutes of a page

1. **Acknowledge the page** in PagerDuty. This stops the auto-escalation to the secondary.
2. **Open the runbook** for the alerting service. Every service has a `/docs/runbooks/<service>.md`.
3. **Check the dashboard** for that service. Grafana. Link in the runbook.
4. **Read the recent deploys** for that service. 'What changed in the last 4 hours?'
5. **Communicate.** Post in #incidents with the alert name, time, and your initial hypothesis. Even if the hypothesis is 'I have no idea yet'.

## Communication cadence

- Update #incidents every 15 minutes during P0/P1.
- Even if there's no update, post 'still investigating, no new findings'.
- Customers are watching #incidents. The status page is updated from there.

## Common patterns

### API returning 500s

- Check the error rate in Grafana. Is it all endpoints or one?
- Check the recent deploys. Revert if it's the deploy.
- Check the database. Is the connection pool exhausted? Is the primary down?
- Check downstream services. Is Kafka lagging? Is the payments provider returning errors?

### Latency spike

- Check the p95 / p99 latency graphs. Is it one endpoint or all?
- Check the DB query performance. `pg_stat_statements`. Any new slow query?
- Check the cache hit rate. Redis evicted everything?
- Check the deployment. Did someone disable a cache accidentally?

### Money is leaking

- STOP. Do not roll back. Do not push a fix. Do not improvise.
- Page the EM immediately. This is a P0.
- The first move is to **stop the bleeding** (feature flag off, rate limit to 0, etc).
- The second move is to **assess the impact** (how much, how long, how many).
- The third move is to **communicate** to the customer success team.
- The fourth move is to **fix and ship**. Only after the bleeding has stopped.

## Postmortem

Every P0 and P1 gets a postmortem. Within 48 hours. The postmortem doc template is in `/docs/postmortems/template.md`. The postmortem is blameless. The follow-ups get owners, dates, and a tracker.

You will be asked to write or contribute to the postmortem. This is not optional.

## Compensation

- 1 comp day per week of on-call.
- Bonus per P0 incident handled (paid out monthly).
- The comp day is use-it-or-lose-it within 90 days. Plan it.

## How to NOT be a bad on-call

- Don't ignore pages. Acknowledge within 5 minutes.
- Don't go silent. Update #incidents every 15 minutes.
- Don't go rogue. If you're going to do something risky, ping the EM first.
- Don't skip the postmortem. The postmortem is the learning artifact.
