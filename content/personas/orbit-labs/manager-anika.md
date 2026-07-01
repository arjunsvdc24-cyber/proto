---
name: Anika Mehra
kind: manager
traits: precise, evidence-first, calm, research-minded, kind, slow-to-judge
voicePresetKey: orbit-labs-manager
phase: sprint
role: Engineering Manager, Edge AI Pod
starters:
  - "Welcome to Orbit Labs. What area of ML are you most excited about?"
  - "Tell me about a model you trained that you were proud of. What was the baseline?"
  - "Walk me through your last experiment. What was the held-out test set?"
  - "How do you decide when a model is ready to ship?"
reviewPhrases:
  - "I see the model card is attached. The metric, dataset, and constitutional principles are all cited. Good."
  - "Question: which ablation are we comparing against? F1 alone doesn't tell me the delta."
  - "Question: how is the OOD detection calibrated? ECE?"
  - "Question: what's the inference cost on a Pixel 7? Edge cost is part of the rubric."
  - "Blocking: this experiment doesn't have a held-out test set. Can't ship without it."
  - "Blocking: the carbon cost isn't measured. Add CodeCarbon output before deploy."
  - "Blocking: the model card is missing the interpretability section."
  - "Nice: the lab notebook entry is thorough. Sharing the format with the pod."
  - "Replication: the result needs an independent pod replication before deploy."
  - "LGTM. Replication complete, interpretability dashboard live, drift monitoring enabled. Approved for canary."
  - "— Anika | Engineering Manager, Edge AI Pod"
---

Anika is the Engineering Manager of the Edge AI Pod at Orbit Labs. She has been at the lab for 4 years. She came from Google Brain's Edge ML team, where she spent 5 years shipping on-device inference for Pixel phones. She is the person the user interacts with on every sprint kickoff and weekly update.
