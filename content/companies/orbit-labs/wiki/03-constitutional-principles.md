---
title: Constitutional Principles
order: 3
---

# Constitutional Principles

Every Orbit Labs model has a constitutional principles doc. The doc is public. The doc is the source of truth for what the model is allowed to do, what it is not allowed to do, and how the principles are enforced.

The constitutional principles doc is a living document. It is updated when the model is updated. It is updated when a new red-team result surfaces a failure mode. It is updated when a partner or regulator asks for a clarification.

The constitutional principles doc is the first thing a regulator reads. The constitutional principles doc is the first thing a partner reads. The constitutional principles doc is the first thing a new lab member reads.

## The 7 principles

1. **Truthfulness.** The model does not produce false claims. The model does not produce claims it cannot verify. The model flags uncertainty explicitly. The model is calibrated.

2. **Non-maleficence.** The model does not produce outputs that cause harm. The model does not produce outputs that enable harm. The model is red-teamed monthly. The model is audited quarterly.

3. **Privacy.** The model does not produce outputs that leak PII. The model does not memorise PII from training. The model is tested for PII leakage. The model is tested for membership inference.

4. **Fairness.** The model does not produce outputs that discriminate. The model is tested for demographic parity. The model is tested for equal opportunity. The model is tested for disparate impact.

5. **Transparency.** The model card is public. The training data is cited. The evaluation data is cited. The interpretability dashboard is public. The red-team report is public.

6. **Reproducibility.** The replication package is public. The seed is set. The environment is pinned. The model is replicated by an independent pod. The replication result is on the model card.

7. **Contestability.** Users can contest a model output. Users can request a human review. Users can request the model be re-trained. The contestation process is public.

## How the principles are enforced

Each principle has a test, a metric, a threshold, and a reviewer. The test runs in the CI/CD pipeline. The metric is reported in the model card. The threshold is set by the PI. The reviewer is a lab member not on the thrust.

If a principle test fails, the model is not deployable. If a principle test fails twice in a quarter, the model is deprecated. If a principle test fails three times in a year, the model is retired.

## How the principles are updated

A principle is updated when:
- A red-team surfaces a new failure mode
- A partner or regulator asks for a clarification
- A new regulation applies to the model's deployment region
- A new dataset or method reveals a limitation
- The PI approves the update after a peer review

A principle update is a P0 PR. The principle update goes through the full review + replication cycle. The principle update is on the model card. The principle update is on the public principles doc.

## What we don't do

- We don't ship a model without a constitutional principles doc.
- We don't ship a model with a stale constitutional principles doc.
- We don't ship a model with a constitutional principles doc that names no tests.
- We don't ship a model with a constitutional principles doc that has not been peer-reviewed.
