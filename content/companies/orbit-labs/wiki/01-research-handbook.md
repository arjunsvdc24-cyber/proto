---
title: Research Handbook
order: 1
---

# Research Handbook

Welcome to Orbit Labs. This handbook is the source of truth for how the lab does research. It is not a marketing doc. It is not a culture deck. It is the actual handbook that you, as a lab member, will follow.

## The lab is open

We publish 95% of what we do. We publish our successes. We publish our failures. We publish even when it's uncomfortable. We believe open science is the only way to build trustworthiness.

The lab's GitHub organisation is public. The lab's arXiv account is public. The lab's Hugging Face Hub is public. The lab's YouTube is public. The lab's blog is public. The lab's seminars are public.

If your work is not on the public internet, it is not done.

## The lab is replicable

A result that has not been replicated is a hypothesis. A result that has been replicated is a result. The lab's quality bar is replication. Every experiment has an independent replicator. Every production model has been replicated by a different pod.

A model that fails replication is deprecated. A paper that fails replication is retracted (or, more often, the v2 is published with the new result). A research thrust that produces 0 replicable results is closed.

## The lab is principled

We have a constitutional principles doc for every production model. The constitutional principles doc is a public document. The constitutional principles doc is the first thing a regulator reads. The constitutional principles doc is the first thing a partner reads. The constitutional principles doc is the first thing a new lab member reads.

A model without a constitutional principles doc is not deployable. A model with a stale constitutional principles doc is a research failure. A model with a current, peer-reviewed constitutional principles doc is the kind of model Orbit Labs is known for.

## The lab is auditable

Every training run writes to the lab notebook. Every inference in production writes to the lab notebook. Every drift alert writes to the lab notebook. Every red-team result writes to the lab notebook. Every model card update writes to the lab notebook.

The lab notebook is a git repo. The lab notebook is open to the lab. The lab notebook is the source of truth for the lab's research. The lab notebook is what the regulator reads. The lab notebook is what the partner reads. The lab notebook is what the next lab member reads.

## The three lines of review

Orbit Labs operates under a three-lines-of-review model. We do not collapse the lines.

- **First line: Researcher.** Each researcher is the owner of the experiments in their thrust. They write the lab notebook. They run the rubric. They file the evidence.
- **Second line: Peer Review.** Every paper draft is reviewed by 2 lab members. Every model is reviewed by 1 lab member not on the thrust. Every deployment is reviewed by 1 lab member not on the team.
- **Third line: Independent Replication.** Every published result is replicated by an independent pod. Every production model is replicated quarterly. The replication result is published. The replication result is on the model card.

If the three lines are working, the regulator trusts us. If the three lines collapse, the regulator finds us.

## The thrust cadence

A research thrust is 2-8 weeks. The thrust has a kickoff (the rubric is set), a mid-point check (the PI reviews the lab notebook), and a close (the replication is published). The thrust has an abort criterion. The thrust is closed when the rubric is met, when the abort criterion is hit, or when 8 weeks elapse, whichever comes first.

A thrust that runs longer than 8 weeks is a sign of scope creep, not a sign of depth. A thrust that hits the abort criterion is a research success, not a research failure. A thrust that meets the rubric is a research success.

## What you do on day 1

1. Read this handbook.
2. Read the constitutional principles doc.
3. Read the lab notebook for the thrust you'll be joining.
4. Read the model card for the model you'll be working on.
5. Meet your PI. Meet your pod. Meet your peer reviewers.
6. Pick up a Low or Medium risk ticket from the backlog. Not a High or Critical. We earn the right to ship replicated research by first shipping the unreplicated.

Welcome to the lab.

## Glossary

**ship it** — paper-ready or model-ready. We don't merge experiments; we merge reproducible results. Code + eval + writeup.
**sort it before merge** — separate data prep, training, eval, writeup into reviewable diffs. Reviewers should be able to follow the experimental chain.
**release window** — model deploys happen on a fixed schedule tied to the eval cycle. We don't hot-fix models in production.
**blameless** — when a model regresses, we look at the eval harness, the data slice, the prompt drift. Not the engineer.
**async** — research is async by default. We write things down. Lab notebooks are the record.
**on-call** — model-serving rotation. Pages fire on latency, drift, eval regression, and silent failures.
**tech lead** — owns the research direction, eval philosophy, and what gets prioritized. They're a senior researcher, not a manager.
**holdout set** — data the model never sees during training. The eval set is sampled from this. The holdout is sacred.
**eval harness** — the framework that runs every experiment, captures metrics, and persists results. Touching it is a big change.
**prompt drift** — the model's output distribution changes over time, often because the upstream model changed. We track this on a dashboard.
