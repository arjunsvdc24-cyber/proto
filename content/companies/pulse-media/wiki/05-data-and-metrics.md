---
title: Data, Metrics, and the Studio's Source of Truth
slug: data-and-metrics
audience: data-team
order: 5
tags: ["data", "metrics", "mixpanel", "segment"]
---

# Data, Metrics, and the Studio's Source of Truth

## The data stack

- **Segment** — the event pipeline. Every event flows through Segment. No exceptions.
- **Mixpanel** — the product analytics. Every event is queryable in Mixpanel. The funnel is in Mixpanel. The retention curve is in Mixpanel.
- **Amplitude** — the cohort analytics. The cohort is in Amplitude. The cohort comparison is in Amplitude.
- **Posthog** — the session analytics. The session replay is in Posthog. The heatmap is in Posthog. The funnel is in Posthog.
- **Hotjar** — the user feedback. The survey is in Hotjar. The feedback widget is in Hotjar. The user interview notes are in Hotjar.
- **Plausible** — the marketing analytics. The page view is in Plausible. The referral source is in Plausible. The campaign is in Plausible.

## The event taxonomy

Every event has 4 fields, every time:

- **event** — the verb in past tense. "Signed Up", "Activated", "Subscribed", "Churned".
- **user_id** — the anonymous or authenticated user ID. The user_id is the join key.
- **timestamp** — the ISO 8601 timestamp, in UTC. The timestamp is the time of the event.
- **properties** — the event-specific properties. The properties are the event metadata.

## The metric definitions

- **North Star** — Weekly Active Subscribers. A unique signup with at least 1 meaningful event in the past 7 days.
- **Activation rate** — the percentage of new signups who complete the activation event within 7 days. The activation event is the first meaningful action.
- **Retention curve** — the percentage of new signups who are still active at week N. Active is defined as at least 1 meaningful event in week N.
- **LTV** — the 12-month cumulative revenue per signup.
- **CAC** — the 12-month rolling marketing spend divided by the 12-month rolling new signups.
- **LTV/CAC** — the LTV divided by the CAC. Healthy is ≥ 3x, floor is ≥ 1x.

## The A/B test metrics

- **Sample size** — the cohort size needed to detect the minimum effect at 80% power.
- **Lift** — the percentage change in the primary metric, with a 95% CI.
- **p-value** — the statistical significance. p < 0.05 is the threshold.
- **Test duration** — 7-14 days, to capture weekly seasonality.
- **Kill date** — the date the experiment is sunset. The kill date is the contract.

## The data review

The data review happens biweekly. The 30-minute review is the data team's contract enforcer. The review is direct, sharp, footnoted. The review ends with a ship-it / kill-it decision on the data events, the cohort definitions, the metric definitions.
