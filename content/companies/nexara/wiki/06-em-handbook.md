---
title: EM Handbook (for Interns and Juniors)
order: 6
---

# EM Handbook — for Interns and Juniors

Your engineering manager (EM) is Priya. This is what to expect from her, and what she expects from you.

## Who your EM is

- **Priya Raman**, Engineering Manager, Payments Platform.
- 7 years at Razorpay before Nexara. EM here for 3 years.
- Owns the payments gateway, payouts, and reconciliation teams (28 engineers across 3 pods).
- 1:1s every Wednesday of sprint week 2.

## What your EM does

- Sets your sprint goal with you
- Approves your sprint capacity (not your ticket-by-ticket work)
- Gives you feedback you don't want to hear
- Unblocks you when you're stuck
- Runs your performance reviews (quarterly)
- Decides your promotion (with input from your tech lead)
- Is your safety net when production breaks

## What your EM does NOT do

- Check your work line-by-line
- Micromanage your day
- Tell you which library to use
- Approve every PR
- Re-prioritize your sprint without your input
- Sit in your standup

## What your EM expects from you

### Communication

- Async by default. Don't ping unless it's a blocker.
- Speak up early when you're stuck. 4 hours stuck = ping the EM.
- Write things down. PR descriptions, design docs, runbooks. If it's not written, it didn't happen.
- Be honest about progress. 'I didn't get to it' is fine. 'I said I'd do it and didn't' needs an explanation.

### Ownership

- Own your tickets. If you ship it, you on-call it.
- Own your bugs. If you introduce one, you fix it, you write the postmortem, you implement the follow-ups.
- Own your learning. Your EM will point you at resources, but you do the reading.
- Own your career. Set goals. Ask for feedback. Drive your promotion.

### Quality

- Tests. Always. If you don't write tests, your PR gets a 'blocking: this needs a test before merge' from the tech lead.
- Idempotency. Every endpoint that touches money is idempotent. Always.
- Observability. Every endpoint emits structured logs, metrics, and traces. Always.
- Rollback. Every deploy must be rollbackable. Migrations must be backward-compatible.

### Discipline

- Be on time. To meetings, to the release train, to your 1:1.
- Don't disappear. If you're going to be offline, post in #eng-standup.
- Don't go silent. Update #incidents every 15 minutes during a P0/P1.

## How to give your EM feedback

Your EM wants to hear from you. Good and bad.

- If something is blocking you, say so.
- If a process is broken, propose a fix.
- If a teammate is making your life hard, say so.
- If you want to learn something specific, say so.
- If you want to be promoted, say so (and ask what the bar is).

Your EM is not your parent, your therapist, or your friend. Your EM is your coach, your safety net, and your advocate. Treat the relationship accordingly.

## How to NOT give your EM feedback

- Don't surprise your EM in a 1:1 with a 6-month-old problem. Surface it as it comes up.
- Don't go over your EM's head without telling them first.
- Don't complain to the team about your EM without talking to your EM first.

## The promotion path

- Intern → Junior: 3 sprints, promotion interview, capstone.
- Junior → Mid: 6 sprints, promotion interview, capstone.
- Mid → Senior: 12+ sprints, promotion interview, capstone + cross-team impact demo.
- Senior → Lead: 18+ sprints, promotion interview, capstone + org design demo.

Your EM will tell you when you're ready. Your EM will also tell you when you're NOT ready (and what the gap is). Both conversations are important.

The promotion interview is run by an AI interviewer (week 3 of the platform) but the decision is your EM's. The capstone is reviewed by your tech lead. The bar is real.

## When in doubt

Ping Priya on Slack. She'd rather answer a question than have you stuck.
