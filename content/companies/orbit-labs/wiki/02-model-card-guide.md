---
title: Model Card Guide
order: 2
---

# Model Card Guide

Every Orbit Labs model — every production model, every research model, every model card on the Hub — has a model card. The model card is the public document that names the training data, the evaluation data, the evaluation metric, the baseline, the interpretability check, the red-team result, the data residency clause, and the rollback plan.

A model without a model card is a research artefact, not a model. A model with a stale model card is a research failure. A model with a current, peer-reviewed model card is the kind of model Orbit Labs is known for.

## The model card template

```yaml
---
model_name: [Name, version]
model_id: [organisation/model-name]
version: [semver, e.g. 1.0.0]
release_date: [YYYY-MM-DD]
last_updated: [YYYY-MM-DD]
constitutional_principles: [link to principles doc]
interpretability_dashboard: [link to dashboard]
red_team_report: [link to red-team report]
replication_pod: [pod name, replication result]
data_residency: [country / region / cross-border]
rollback_plan: [link to runbook]
paper: [arXiv link]
license: [license, e.g. apache-2.0]
---

# [Model Name]

## What it does
[1-2 sentences. What task, what input, what output, what hardware.]

## Training data
- **Source:** [dataset name, version, license]
- **Size:** [n examples]
- **Splits:** [train/val/test, n each]
- **Curation:** [who curated, when, with what rubric]
- **PII handling:** [PII removed, PII anonymised, PII not present]

## Evaluation data
- **Source:** [dataset name, version, license]
- **Size:** [n examples]
- **OOD samples:** [yes/no, n OOD examples, OOD source]
- **Held-out:** [test set held out from training, never seen by the model]

## Metrics
- **Primary metric:** [F1 / accuracy / mAP / NLL, with 95% CI]
- **Baseline:** [name, metric, 95% CI]
- **Delta:** [delta, with significance test, p-value]
- **Per-class breakdown:** [link to per-class table]

## Interpretability
- **Method:** [SHAP, integrated gradients, attention, saliency]
- **Top features:** [top 5 features, with weights]
- **Dashboard:** [link to live interpretability dashboard]

## Red-team
- **Adversarial prompts:** [n prompts, prompt sources]
- **Jailbreaks:** [n successful jailbreaks, n total prompts]
- **Failure modes:** [categorised failure modes, with examples]

## Deployment
- **Target devices:** [Pixel 7, iPhone 14, Raspberry Pi 4, etc.]
- **Inference cost:** [latency in ms, model size in MB, int8 quantised]
- **Canary plan:** [1% → 10% → 50% → 100%, with monitoring]
- **Drift monitoring:** [metric, threshold, alert SLA]
- **Rollback plan:** [link to runbook]

## Constitutional principles
- [Link to principles doc]
- [List of principles this model is aligned to]
- [Verification date, verifier name]

## Replication
- **Replication pod:** [pod name]
- **Replication result:** [within 95% CI / outside 95% CI / failed]
- **Replication date:** [YYYY-MM-DD]
- **Replication notebook:** [link]

## Carbon cost
- **Training:** [kg CO2e, measured with CodeCarbon]
- **Inference:** [g per 1M tokens, measured with CodeCarbon]
- **Region:** [training region, inference region]

## Limitations
- [What the model does not do, where it fails, when not to use it]

## How to use
- [Code example, in PyTorch, in 10 lines]
- [Input format, output format, batch size, max length]
```

## What goes wrong on model cards

The most common model card failures:

- **No baseline** — 'F1 0.87' without a baseline. Cannot compare. Cannot ship.
- **No confidence interval** — 'F1 0.87' without 95% CI. Cannot tell if it's noise. Cannot ship.
- **No held-out test set** — model is trained and evaluated on the same data. Cannot ship.
- **No interpretability** — model is a black box. Cannot ship to a regulated region. Cannot ship to a partner.
- **No red-team report** — model has not been attacked. Cannot ship.
- **No constitutional principles** — model is not aligned. Cannot ship.
- **No replication** — model is a hypothesis, not a result. Cannot ship to production.

## What we don't do

- We don't ship a model without a model card.
- We don't ship a model with a model card that names no baseline.
- We don't ship a model with a model card that has not been peer-reviewed.
- We don't ship a model with a model card that has not been replicated.
