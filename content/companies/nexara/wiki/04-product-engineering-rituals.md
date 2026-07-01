---
title: Product Engineering Rituals
order: 4
---

# Product Engineering Rituals

The rituals that make the engine run. The ones that make Monday morning not a nightmare. The ones that make retros not a waste of time.

## Async Daily Standup

Every weekday. 3 bullets. Posted in #eng-standup by 10 AM Bangalore time.

- What I shipped yesterday (PR numbers)
- What I'm working on today (ticket IDs)
- Any blockers (be specific: who can unblock me, by when)

That's it. If you need a meeting, schedule one. If you have a real blocker, ping the person directly. Don't wait for the standup to surface a 2-day-old blocker.

The PM and EM read the thread. They intervene on blockers older than 24 hours. They don't intervene on the day-to-day.

## Sprint Planning

Every other Monday. 60 minutes. The full team.

**Format:**

- 10 min — PM walks through the priority queue. Anything to re-shape?
- 30 min — engineers pick their tasks. Self-assign. Manager approves capacity, not tickets.
- 15 min — set the sprint goal. One sentence.
- 5 min — surface risks and dependencies.

**Ground rules:**

- Come prepared. Read the backlog before the meeting.
- Don't read the backlog out loud.
- Don't bikeshed on ticket titles. Open a follow-up if it really matters.
- Don't add tickets during the meeting. The meeting is for picking, not creating.

Sprint is 2 weeks. We don't do 1-week sprints (too much ceremony). We don't do 4-week sprints (too much stale-priority risk).

## Mid-Sprint 1:1

Wednesday of week 2. 30 minutes. You and your EM, 1:1.

**You walk through:**

- What's done, what's in flight, what's at risk
- Are you on track for the sprint goal?
- Do you need to re-plan?
- Anything outside the sprint that needs to surface

**Your EM does NOT:**

- Check your work
- Micromanage
- Re-prioritize without your input

**Your EM DOES:**

- Unblock
- Give you feedback you don't want to hear
- Be your safety net

Cancel only for emergencies. Don't multitask. Don't skip.

## Sprint Review + Retro

Last Friday of the sprint. 4 PM. 45 minutes. Full team.

- 30 min — demos. Each engineer demos their work. Live, in staging, real data. 5 minutes max.
- 15 min — retro. Three questions: what went well, what didn't, what are we changing.

**Demo rules:**

- No slides.
- No 'let me share my screen'.
- Open the thing, click the button, show it working.
- If it's not demoable, it's not done. (Bug fixes and infra work are exempt — they ship, the retro acknowledges them.)

**Retro rules:**

- Blameless. We name systems, not people.
- Action items get owners. Action items get dates. Action items get tracked.
- Maximum 3 action items per retro. We don't drown in follow-ups.

## RFC / Design Doc

For any non-trivial change (multi-service, multi-team, public API, security-sensitive):

1. **RFC** — why we're doing this. 1-2 pages. Reviewed by 2+ engineers + 1 EM. Lives in `/docs/rfcs/`.
2. **Design doc** — how we're doing it. Diagrams, data flow, failure modes. Lives in `/docs/design/`.
3. **Runbook** — what to do when it breaks. Logs, dashboards, rollback. Lives in `/docs/runbooks/`.

If you can't write the runbook, you don't understand the system well enough to ship it.

## Incident Postmortem

Within 48 hours of any P0 or P1. 60 minutes. The team that owned the service + anyone who helped.

**Format:**

- 5 min — timeline
- 10 min — customer impact
- 10 min — root cause (system, not people)
- 15 min — what went well
- 15 min — follow-ups (concrete, owned, dated)
- 5 min — owners acknowledge

The doc, not the meeting, is the artifact. The doc is shared within 48 hours. The doc is read by everyone in engineering.
