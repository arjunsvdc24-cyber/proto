---
title: Replication Handbook
order: 4
---

# Replication Handbook

Replication is the lab's quality bar. A result that has not been replicated is a hypothesis. A result that has been replicated is a result.

The replication handbook is the source of truth for how the lab does replication. The handbook applies to every published paper, every production model, every experiment result, every benchmark, every ablation. The handbook is non-negotiable.

## The replication cycle

A replication is a 4-step cycle. The cycle runs quarterly. The cycle applies to every production model and every published result.

1. **Selection.** The PI selects the result to be replicated. The selection is published. The selection is on the lab's replication queue.
2. **Assignment.** An independent pod (a pod that did not work on the original) is assigned to replicate. The assignment is published. The pod is not told the original result. The pod runs the experiment blind.
3. **Replication.** The pod runs the experiment with the same dataset, the same code, the same seed, the same hardware. The pod writes a replication notebook. The pod reports the result.
4. **Comparison.** The PI compares the replication result to the original. If the replication is within the 95% CI, the result is confirmed. If the replication is outside the 95% CI, the result is investigated. If the replication failed for a methodological reason, the result is retracted (or, more often, the v2 of the paper is published).

## What gets replicated

- **Every production model.** Quarterly, no exceptions. A production model that has not been replicated in 6 months is deprecated.
- **Every published paper.** Within 6 months of publication. A paper that has not been replicated in 12 months is flagged on the lab's replication leaderboard.
- **Every benchmark.** The lab's own benchmarks are replicated by an independent pod annually.
- **Every ablation.** If the ablation is reported in a published paper, the ablation is replicated.

## What does not get replicated

- **Internal experiments.** Internal experiments are not replicated. They are documented in the lab notebook for the lab's internal use. They are not published. They are not on the model card.
- **Negative results.** Negative results are not replicated. They are published as negative results, not as confirmed results. The reader can re-run the experiment with the public code.
- **Exploratory analyses.** Exploratory analyses are not replicated. They are documented in the lab notebook. They are not published.

## The replication package

Every replication is delivered as a replication package. The package contains:

- `README.md` — what is being replicated, who is replicating, when
- `replication_notebook.ipynb` — the full experiment, in order, with code and outputs
- `seed.txt` — the seed used in the replication
- `environment.yml` — the conda environment used in the replication
- `hardware.txt` — the hardware used in the replication (GPU, CPU, RAM, storage)
- `data/` — the data used in the replication (with a SHA256 of the data)
- `result.csv` — the replication result, with confidence interval
- `comparison.md` — the comparison to the original result, with delta, p-value, and 95% CI

The replication package is published on the lab's GitHub. The replication package is on the model card. The replication package is on arXiv as a v2 (if applicable).

## What goes wrong on replications

- **The seed is not set.** Replication requires the seed. Without the seed, the result is not replicable. Without the seed, the replication fails.
- **The data is not cited.** Replication requires the data. Without a dataset card and SHA256, the replication is not replicable.
- **The code is not pinned.** Replication requires the environment. Without a pinned `environment.yml`, the replication is not replicable.
- **The hardware is not cited.** Replication requires the hardware. Without the hardware cited, the replication is not comparable.
- **The replication is not blind.** If the pod knows the original result, the replication is biased. The pod is not told the original result.

## What we don't do

- We don't publish a result that has not been replicated.
- We don't deploy a model that has not been replicated.
- We don't ship a replication package that is missing a component.
- We don't accept a replication that was not blind.
