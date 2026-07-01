---
title: The Experiment Protocol
slug: experiment-protocol
audience: growth-team
order: 3
tags: ["experiment", "ab-test", "growth", "metric"]
---

# The Experiment Protocol

## The falsifiable hypothesis

Every experiment starts with a falsifiable hypothesis. The hypothesis is the claim. The claim is the bet. The bet has a metric. The metric has a baseline. The baseline has a sample size. The sample size has a statistical power (80%). The test has a duration (7-14 days). The test has a kill date.

## The experiment brief

Every Pulse experiment brief has 6 sections:

1. **Hypothesis** — the falsifiable claim, the metric, the lift, the CI.
2. **Variant** — the control vs the treatment, the user flow, the data events.
3. **Cohort** — the target user, the funnel stage, the sample size.
4. **Test duration** — 7-14 days, the minimum detectable effect, the statistical power (80%).
5. **Kill date** — the date the experiment is sunset. The kill date is the contract.
6. **Decision** — the ship-it / kill-it decision, with the metric, the lift, the CI, the cohort size.

## The A/B test mechanics

- 50/50 split. No exceptions. The variant must be statistically independent of the cohort.
- 7-14 day test duration. The test must run for at least 7 days to capture weekly seasonality.
- 80% statistical power. The cohort size must be calculated to detect the minimum effect at 80% power.
- 95% confidence interval. The result must be reported with a 95% CI, not a point estimate.
- Single primary metric. The experiment must have a single primary metric, with secondary metrics as guardrails.

## The kill date

The kill date is the contract. The kill date is in the Linear ticket. The kill date is in the standup. The kill date is the date the experiment is sunset. The kill criteria is the metric. The cohort is the user. The decision is clean, fast, footnoted.

## The retrospective

The retrospective happens at the kill date. What worked. What did not. What we ship differently next time. The retrospective is footnoted. The retrospective is the source of truth for the studio's playbook.
