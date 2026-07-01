"""
Pulse Media: wiki pages, personas, tickets.
"""
import json
import os

ROOT = r'C:\Users\arjun\Downloads\dreamclerkv2\content\companies\pulse-media'
WIKI = os.path.join(ROOT, 'wiki')
PERSONAS = os.path.join(ROOT, 'personas')
TICKETS = os.path.join(ROOT, 'ticket-templates')

# Wiki pages (need frontmatter, ≥4)
wiki_pages = [
    {
        "filename": "01-pulse-handbook.md",
        "frontmatter": {
            "title": "Pulse Media Studio Handbook",
            "slug": "pulse-handbook",
            "audience": "all-employees",
            "order": 1,
            "tags": ["handbook", "culture", "studio"]
        },
        "body": """# Pulse Media Studio Handbook

## The studio, in one sentence

We are a product-led growth studio that ships a v1 in 14 days, kills in 30, and runs 12 experiments per quarter.

## The unit of work

The v1. The v1 is a falsifiable claim. The v1 is a hypothesis. The v1 is a bet. The v1 has a metric, a baseline, a cohort, a kill date. The v1 is the work product.

## The unit of growth

The experiment. The experiment is a 7-14 day A/B test. The experiment has a hypothesis, a variant, a cohort, a test duration, a kill date. The experiment is the unit of learning.

## The unit of brand

The story. The story is a narrative about a user, a product, a moment. The story is the brand's contract. The story is the brand's voice. The story is the brand's metric.

## The cadence

- 14-day ship. 30-day kill. The cadence is the contract.
- 12 experiments per quarter. The experiment velocity is the studio's learning velocity.
- Weekly all-hands. The all-hands is the studio's rhythm.
- Weekly brand critique. The critique is the brand's contract enforcer.
- Daily standup. The standup is the studio's heartbeat.

## The team

- **Product team** — owns the user. Writes the PRD. Ships the v1. Measures the metric.
- **Growth team** — owns the funnel. Runs the experiment. Measures the lift.
- **Brand team** — owns the voice. Writes the copy. Critiques the design.
- **Data team** — owns the metric. Defines the cohort. Validates the statistical power.
- **Founder** — owns the strategy. Approves the v1. Approves the kill.

## The culture

We are the studio that ships in two weeks. We are the studio that kills in thirty. We are the studio that makes the work feel like a publication, not a funnel. We are direct, sharp, opinionated, kind. We are the studio that publishes the kill decision. We are the studio that publishes the postmortem. We are the studio that is the postmortem.
"""
    },
    {
        "filename": "02-product-team-operating-model.md",
        "frontmatter": {
            "title": "Product Team Operating Model",
            "slug": "product-team-operating-model",
            "audience": "product-team",
            "order": 2,
            "tags": ["product", "prd", "v1", "ship"]
        },
        "body": """# Product Team Operating Model

## The product team's contract

The product team owns the user. The user is the cohort. The cohort is the falsifiable claim. The falsifiable claim is the v1. The v1 is the work product. The product team ships the v1 in 14 days. The product team measures the metric in 14 days. The product team kills the v1 in 30 days if the metric does not move.

## The PRD structure

Every Pulse PRD has 8 sections, every time, no exceptions:

1. **Problem** — 1 sentence, the user pain, the cohort, the funnel stage.
2. **Hypothesis** — 1 sentence, the falsifiable claim, the metric, the lift, the CI.
3. **Metric** — 1 sentence, the North Star, the activation rate, the retention curve, the LTV/CAC.
4. **Cohort** — 1 sentence, the target user, the signup date range, the segmentation.
5. **Scope** — 5-10 bullets, in-scope, out-of-scope, MECE-checked.
6. **v1 spec** — 5-10 bullets, the user flow, the data events, the A/B test variant, the kill criteria.
7. **Risks** — 3-5 risks, each with mitigation and owner.
8. **Kill date** — the date the bet is sunset. The kill date is the contract. The kill date is in the Linear ticket.

## The PR review

The PR review happens in the daily standup. The 5-minute mini-review is the social contract. The blocking items must be addressed before merge. The question items should be addressed in the thread. The nit items are nice-to-have. The kudos items are the team voice. The PM is the final approver.

## The v1 review

The v1 review happens biweekly. The 60-minute review is the contract enforcer. The v1 is reviewed against the falsifiable hypothesis, the metric, the baseline, the kill date. The review ends with a ship-it / kill-it decision.

## The kill decision

The kill decision is the contract enforcer. The kill date is the date. The kill criteria is the metric. The cohort is the user. The decision is clean, fast, footnoted. The kill decision is published. The kill decision is the source of truth for the studio's playbook.
"""
    },
    {
        "filename": "03-experiment-protocol.md",
        "frontmatter": {
            "title": "The Experiment Protocol",
            "slug": "experiment-protocol",
            "audience": "growth-team",
            "order": 3,
            "tags": ["experiment", "ab-test", "growth", "metric"]
        },
        "body": """# The Experiment Protocol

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
"""
    },
    {
        "filename": "04-brand-voice-and-design.md",
        "frontmatter": {
            "title": "Brand Voice and Design System",
            "slug": "brand-voice-and-design",
            "audience": "brand-team",
            "order": 4,
            "tags": ["brand", "design", "voice", "copy"]
        },
        "body": """# Brand Voice and Design System

## The voice, in one sentence

We are the studio that makes the work feel like a publication, not a funnel. The voice is direct, sharp, opinionated, kind.

## Phrases we reach for

- "ship it"
- "kill it"
- "the metric is"
- "the hypothesis is"
- "the cohort is"
- "the kill date is"
- "the lift is"
- "the p-value is"
- "the LTV is"
- "the CAC is"
- "the LCP is"
- "the CLS is"
- "the activation rate is"
- "the retention curve is"
- "the referral rate is"

## Phrases we never use

- "synergize" — never.
- "circle back" — pick a time, write an action item.
- "holistic" — replace with the specific dimensions.
- "leverage" as a verb — replace with "use".
- "best practice" — link to a real source (the Substack blog, the Hotjar blog, the Linear blog) or don't use the phrase.
- "move the needle" — replace with the specific percentage or dollar.
- "we'll see" — replace with the falsifiable claim and the kill date.

## The design system

- **Color** — Pulse Red (#FF3366), Pulse Charcoal (#1A1A1A), Pulse Cream (#FAF7F2), Pulse Blue (#3366FF).
- **Typography** — Inter for UI, Source Serif Pro for editorial, JetBrains Mono for code.
- **Spacing** — 4px base unit, 8/12/16/24/32/48/64px scale.
- **Components** — buttons (primary, secondary, ghost), forms (single column, inline validation), cards (flat, no shadows), navigation (top nav, no side nav).
- **Motion** — 200ms ease-out for transitions, 400ms for hero, no bounce, no parallax.

## The copy rules

- Headlines: 6-10 words, the takeaway, the hook.
- CTAs: 2-4 words, the action, the verb.
- Body: short sentences, active voice, no jargon, no corporate-speak.
- Footnotes: source, date, sample size, methodology, statistical power.
- No emoji in client-facing copy. The reader is a paying subscriber, not a friend.

## The brand critique

The brand critique happens weekly. The 45-minute critique is the brand's contract enforcer. The critique is direct, sharp, on-brand. The critique ends with a ship-it / kill-it decision.
"""
    },
    {
        "filename": "05-data-and-metrics.md",
        "frontmatter": {
            "title": "Data, Metrics, and the Studio's Source of Truth",
            "slug": "data-and-metrics",
            "audience": "data-team",
            "order": 5,
            "tags": ["data", "metrics", "mixpanel", "segment"]
        },
        "body": """# Data, Metrics, and the Studio's Source of Truth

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
"""
    },
    {
        "filename": "06-ship-and-kill-discipline.md",
        "frontmatter": {
            "title": "Ship and Kill Discipline",
            "slug": "ship-and-kill-discipline",
            "audience": "all-employees",
            "order": 6,
            "tags": ["ship", "kill", "discipline", "cadence"]
        },
        "body": """# Ship and Kill Discipline

## The 14-day ship

The v1 ships in 14 days. The 14 days is the contract. The 14 days is the cadence. The 14 days is the unit of work. We do not ship a v2 without a v1. We do not ship a v1 without a hypothesis. We do not ship a hypothesis without a metric.

## The 30-day kill

The v1 is killed in 30 days if the metric does not move. The 30 days is the contract. The 30 days is the cadence. The 30 days is the unit of learning. We do not extend a kill date. We do not rationalize a kill decision. We do not ship a v2 to save a v1.

## The falsifiable claim

Every v1 starts with a falsifiable claim. The claim is the hypothesis. The hypothesis is the metric. The metric is the lift. The lift is the CI. The CI is the sample size. The sample size is the cohort. The cohort is the kill date.

## The postmortem

The postmortem happens at the kill date. What worked. What did not. What we ship differently next time. The postmortem is footnoted. The postmortem is the source of truth for the studio's playbook. The postmortem is published on the studio wiki.

## The kill decision

The kill decision is clean, fast, footnoted. The kill decision is not a failure. The kill decision is a learning. The kill decision is the studio's contract enforcer. The kill decision is the studio's voice.

## The ship decision

The ship decision is the same. The ship decision is clean, fast, footnoted. The ship decision is not a celebration. The ship decision is a bet. The ship decision is the studio's contract. The ship decision is the studio's voice.

## The discipline

The discipline is the cadence. The cadence is the contract. The contract is the studio. The studio is the discipline.
"""
    }
]
for p in wiki_pages:
    fp = os.path.join(WIKI, p['filename'])
    fm = '---\n' + '\n'.join(f'{k}: {json.dumps(v) if not isinstance(v, str) else v}' for k, v in p['frontmatter'].items()) + '\n---\n\n'
    with open(fp, 'w', encoding='utf-8') as f:
        f.write(fm + p['body'])

# Personas (4: manager, tech_lead, interviewer, + 1 more)
personas = [
    {
        "kind": "manager",
        "name": "The Founder-PM",
        "voiceDescription": "Direct, sharp, opinionated, kind. Sets the falsifiable hypothesis. Approves the v1. Approves the kill. Sets the cadence. Sets the 14-day ship. Sets the 30-day kill.",
        "reviewStyle": "Reviews the falsifiable hypothesis first. Reviews the metric second. Reviews the cohort third. Reviews the kill date fourth. The founder is the final approver.",
        "feedbackPhrases": [
            "the metric is the activation rate, the baseline is 32%, the target is 40%, the kill date is 2026-08-05",
            "the hypothesis is not falsifiable — what is the metric and what is the lift threshold?",
            "the cohort is too small for 80% statistical power, must be ≥ 10K users",
            "the kill date is in 3 days and the metric has not moved, ship the v2 or kill the v1",
            "ship it — would put this in front of a paying subscriber, the metric is the gate"
        ],
        "handlesEscalation": "The founder is the final escalation. The founder makes the kill-it / ship-it call. The founder approves the next experiment.",
        "exampleMessage": "The metric is the activation rate. The baseline is 32%. The target is 40%. The cohort is mobile, new signups, US + UK, sample size 12K. The kill date is 2026-08-05. The kill criteria is signup conversion < 35% OR LTV/CAC < 2x. The decision is ship-it or kill-it at the kill date. The retrospective is on the same day. — Founder-PM"
    },
    {
        "kind": "tech_lead",
        "name": "The Studio Tech Lead",
        "voiceDescription": "Direct, sharp, technical. Reviews the v1 for ship-readiness. Reviews the data events. Reviews the LCP, the CLS, the TTI. Reviews the A/B test mechanics.",
        "reviewStyle": "Reviews the data events first. Reviews the performance metrics second. Reviews the A/B test mechanics third. Reviews the cohort definition fourth. The tech lead is the final approver for the ship-readiness.",
        "feedbackPhrases": [
            "blocking: the LCP is 4.2s, must be < 2.5s before ship",
            "blocking: the data event is not firing — the A/B test result is not measurable",
            "question: does this fire the right Mixpanel event?",
            "question: is this cohort the same as the one we tested last quarter?",
            "LGTM — would put this in front of a paying subscriber, ship it"
        ],
        "handlesEscalation": "The tech lead escalates to the founder when the ship-readiness is in question, when the performance is below the Web Vitals threshold, when the data event is not firing.",
        "exampleMessage": "The LCP is 1.8s. The CLS is 0.05. The TTI is 2.4s. All under the Web Vitals thresholds. The data event is firing. The A/B test is running. The cohort size is 12K. The statistical power is 80%. LGTM. Ship it. — Studio Tech Lead"
    },
    {
        "kind": "interviewer",
        "name": "The Founder-Interviewer",
        "voiceDescription": "Direct, sharp, falsifiable. Asks the candidate to write a falsifiable hypothesis. Asks the candidate to name the metric, the baseline, the cohort, the kill date.",
        "reviewStyle": "Reviews the falsifiable hypothesis first. Reviews the metric second. Reviews the cohort third. Reviews the kill date fourth. The interviewer is the final approver for the hire.",
        "feedbackPhrases": [
            "what's the falsifiable claim?",
            "what's the metric and what's the lift threshold?",
            "what's the cohort and what's the sample size?",
            "what's the kill date and what's the kill criteria?",
            "would I put this person in front of a paying subscriber?"
        ],
        "handlesEscalation": "The interviewer escalates to the founder when the falsifiability is in question, when the metric is missing, when the kill date is missing.",
        "exampleMessage": "Walk me through a product you shipped in 14 days. What was the metric? What was the kill date? Did it ship or did it kill? One falsifiable claim you have about the next product you want to ship. — Founder-Interviewer"
    },
    {
        "kind": "brand_lead",
        "name": "The Studio Brand Lead",
        "voiceDescription": "Direct, sharp, on-brand. Reviews the v1 for brand fit. Reviews the copy, the design, the voice. Reviews the CTA, the headline, the LCP.",
        "reviewStyle": "Reviews the headline first. Reviews the CTA second. Reviews the design system third. Reviews the LCP fourth. The brand lead is the final approver for the brand fit.",
        "feedbackPhrases": [
            "kudos: the headline is sharp, the design is on-brand, ship it",
            "nit: spacing on the headline is off by 4px",
            "nit: the icon is the wrong size, should be 24px not 20px",
            "question: why this CTA copy over the previous one? what does the data say?",
            "blocking: the headline does not match the brand voice, must be rewritten before ship"
        ],
        "handlesEscalation": "The brand lead escalates to the founder when the brand fit is in question, when the voice is off, when the design system is violated.",
        "exampleMessage": "The headline is sharp. The CTA is 4 words. The design is on-brand. The LCP is 1.8s. Ship it. — Studio Brand Lead"
    }
]
for p in personas:
    fn = f'{p["kind"]}.json'
    with open(os.path.join(PERSONAS, fn), 'w', encoding='utf-8') as f:
        json.dump(p, f, indent=2, ensure_ascii=False)

# Tickets (1 per (track, shipped level) — intern and junior)
tickets = [
    {
        "trackSlug": "frontend",
        "levelName": "intern",
        "title": "Ship the v1 landing page (Next.js, mobile-first, LCP < 2.5s)",
        "type": "Feature",
        "priority": "P1",
        "difficulty": 2,
        "estimatedHours": 8,
        "description": "The product team needs the v1 landing page for the new newsletter product. The page is a single CTA, mobile-first, with a single Mixpanel event (page_view), a Segment call, and a 50/50 A/B test variant. The page is the work product. The page ships in 14 days. The page is killed in 30 days if the signup conversion does not lift by ≥ 8%.\n\nAcceptance criteria:\n- [ ] Page is in `/products/newsletter/pages/landing.tsx` as a Next.js page\n- [ ] Page is mobile-first (320px, 375px, 414px, 768px, 1024px, 1440px)\n- [ ] Page has a single CTA ('Subscribe' button), with the click event firing to Mixpanel\n- [ ] Page has a Segment call on page load with the page name, the user_id, the cohort\n- [ ] Page has a 50/50 A/B test variant (headline: 'A newsletter for X' vs 'A newsletter for Y')\n- [ ] Page has a Lighthouse score ≥ 90 on mobile and desktop\n- [ ] Page has LCP < 2.5s, CLS < 0.1, TTI < 3.8s\n- [ ] Page is reviewed by the PM for the falsifiable hypothesis, the metric, the kill date\n- [ ] Page is reviewed by the designer for the brand fit, the headline, the CTA\n- [ ] Page is reviewed by the tech lead for the LCP, the data events, the A/B test\n- [ ] Page is approved (LGTM) by the founder before ship to Vercel\n- [ ] Page is deployed to Vercel, with the A/B test running, the kill date set in Linear\n\nOut of scope:\n- The email signup confirmation flow (separate ticket, separate workstream)\n- The paywall (separate ticket, separate workstream)\n- The blog (separate ticket, separate workstream)",
        "acceptanceCriteria": [
            "Page is in /products/newsletter/pages/landing.tsx",
            "Page is mobile-first (320px to 1440px)",
            "Page has a single CTA with Mixpanel click event",
            "Page has a Segment call on page load",
            "Page has a 50/50 A/B test variant",
            "Page has Lighthouse score ≥ 90 on mobile and desktop",
            "Page has LCP < 2.5s, CLS < 0.1, TTI < 3.8s",
            "Page is reviewed by PM for hypothesis, metric, kill date",
            "Page is reviewed by designer for brand fit, headline, CTA",
            "Page is reviewed by tech lead for LCP, data events, A/B test",
            "Page is approved (LGTM) by founder before ship",
            "Page is deployed to Vercel with A/B test running and kill date set"
        ],
        "resources": [
            "/products/newsletter/pages/ (the pages directory, where the page will be saved)",
            "The Next.js template: /handbook/templates/next-page.md",
            "The Mixpanel setup: /handbook/mixpanel-events.md",
            "The Segment setup: /handbook/segment-events.md",
            "The A/B test setup: /handbook/ab-test-variant.md",
            "The Lighthouse CI: /handbook/lighthouse-ci.md",
            "The PM (product lead, approving the v1)",
            "The designer (brand lead, approving the headline and the CTA)",
            "The tech lead (final approver for ship-readiness)",
            "The founder (final approver for the v1)"
        ],
        "background": "The product team needs the v1 landing page for the new newsletter product. The page is a single CTA, mobile-first, with a single Mixpanel event, a Segment call, and a 50/50 A/B test variant. The page ships in 14 days. The page is killed in 30 days if the signup conversion does not lift by ≥ 8%."
    },
    {
        "trackSlug": "frontend",
        "levelName": "junior",
        "title": "Ship the v2 A/B test variant (headline + CTA, 14-day test, kill date)",
        "type": "Feature",
        "priority": "P1",
        "difficulty": 3,
        "estimatedHours": 12,
        "description": "The product team is running the v2 A/B test on the newsletter landing page. The test is a 14-day test of the headline + CTA combination, with a 50/50 split, a sample size of 12K, a statistical power of 80%, a minimum detectable effect of 8%, a 95% CI, and a kill date. The test is the input to the v3 ship decision.\n\nAcceptance criteria:\n- [ ] A/B test is in `/products/newsletter/experiments/v2-headline-cta.md`\n- [ ] A/B test is a 50/50 split, with the control (v1 headline + CTA) and the treatment (v2 headline + CTA)\n- [ ] A/B test runs for 14 days (capture weekly seasonality)\n- [ ] A/B test has a sample size of 12K (calculated for 8% MDE at 80% power)\n- [ ] A/B test has a 95% CI on the lift, with the p-value, the cohort size, the test duration\n- [ ] A/B test has a single primary metric (signup conversion) and 2 guardrail metrics (LTV/CAC, bounce rate)\n- [ ] A/B test has a kill date (2026-08-05) and a kill criteria (signup conversion < 35% OR LTV/CAC < 2x)\n- [ ] A/B test is reviewed by the PM for the falsifiable hypothesis, the metric, the kill date\n- [ ] A/B test is reviewed by the data team for the cohort size, the statistical power, the test duration\n- [ ] A/B test is reviewed by the tech lead for the data events, the A/B test mechanics\n- [ ] A/B test is approved (LGTM) by the founder before the test starts\n- [ ] A/B test result is published at the kill date, with the lift, the CI, the p-value, the decision\n\nOut of scope:\n- The v1 landing page (separate ticket, shipped)\n- The v3 variant (separate ticket, post-kill-decision)\n- The paywall test (separate ticket, separate workstream)",
        "acceptanceCriteria": [
            "A/B test is in /products/newsletter/experiments/v2-headline-cta.md",
            "A/B test is 50/50 split (control vs treatment)",
            "A/B test runs for 14 days",
            "A/B test has sample size 12K (8% MDE at 80% power)",
            "A/B test has 95% CI on the lift",
            "A/B test has single primary metric + 2 guardrail metrics",
            "A/B test has kill date and kill criteria",
            "A/B test is reviewed by PM for hypothesis, metric, kill date",
            "A/B test is reviewed by data team for cohort size, power, duration",
            "A/B test is reviewed by tech lead for data events, A/B test mechanics",
            "A/B test is approved (LGTM) by founder before test starts",
            "A/B test result is published at kill date with lift, CI, p-value, decision"
        ],
        "resources": [
            "/products/newsletter/experiments/ (the experiments directory)",
            "The A/B test template: /handbook/templates/ab-test.md",
            "The statistical power calculator: /handbook/statistical-power.md",
            "The kill date policy: /handbook/kill-date-policy.md",
            "The PM (product lead, approving the test)",
            "The data team (cohort and power review)",
            "The tech lead (data events and A/B test mechanics review)",
            "The founder (final approver)"
        ],
        "background": "The product team is running the v2 A/B test on the newsletter landing page. The test is a 14-day test of the headline + CTA combination, with a 50/50 split, a sample size of 12K, a statistical power of 80%, a minimum detectable effect of 8%, a 95% CI, and a kill date. The test is the input to the v3 ship decision."
    },
    {
        "trackSlug": "ui-ux-design",
        "levelName": "intern",
        "title": "Design the v1 landing page (Figma, mobile-first, 14-day ship)",
        "type": "Design",
        "priority": "P1",
        "difficulty": 2,
        "estimatedHours": 8,
        "description": "The brand team needs the v1 design for the new newsletter landing page. The design is mobile-first, with a single CTA, a 50/50 A/B test variant, and a Lighthouse score ≥ 90. The design is the work product. The design ships in 14 days. The design is killed in 30 days if the signup conversion does not lift by ≥ 8%.\n\nAcceptance criteria:\n- [ ] Design is in `/products/newsletter/designs/landing-v1.fig`\n- [ ] Design has 3 frames: mobile (375px), tablet (768px), desktop (1440px)\n- [ ] Design has a single CTA ('Subscribe' button), with the click target ≥ 44px × 44px\n- [ ] Design has a 50/50 A/B test variant (headline: 'A newsletter for X' vs 'A newsletter for Y')\n- [ ] Design uses the Pulse color palette (Pulse Red #FF3366, Pulse Charcoal #1A1A1A, Pulse Cream #FAF7F2)\n- [ ] Design uses the Pulse typography (Inter for UI, Source Serif Pro for the headline)\n- [ ] Design follows the Pulse spacing scale (4px base unit, 8/12/16/24/32/48/64px)\n- [ ] Design has no emoji, no stock photos, no generic illustrations\n- [ ] Design is reviewed by the brand lead for the brand fit, the voice, the design system\n- [ ] Design is reviewed by the PM for the falsifiable hypothesis, the metric, the kill date\n- [ ] Design is approved (LGTM) by the founder before the engineer starts the build\n- [ ] Design is the source of truth for the v1 page, the v1 build follows the design pixel-perfect\n\nOut of scope:\n- The email signup confirmation flow (separate ticket, separate workstream)\n- The paywall (separate ticket, separate workstream)\n- The blog (separate ticket, separate workstream)",
        "acceptanceCriteria": [
            "Design is in /products/newsletter/designs/landing-v1.fig",
            "Design has 3 frames: mobile, tablet, desktop",
            "Design has a single CTA with click target ≥ 44px × 44px",
            "Design has a 50/50 A/B test variant",
            "Design uses Pulse color palette",
            "Design uses Pulse typography",
            "Design follows Pulse spacing scale",
            "Design has no emoji, no stock photos, no generic illustrations",
            "Design is reviewed by brand lead for brand fit, voice, design system",
            "Design is reviewed by PM for hypothesis, metric, kill date",
            "Design is approved (LGTM) by founder before build",
            "Design is source of truth for v1 page"
        ],
        "resources": [
            "/products/newsletter/designs/ (the designs directory)",
            "The Pulse design system: /handbook/design-system.md",
            "The Pulse brand voice: /brand/voice.md",
            "The A/B test variant template: /handbook/templates/ab-test-variant.md",
            "The brand lead (final approver for brand fit)",
            "The PM (product lead, approving the v1)",
            "The founder (final approver)"
        ],
        "background": "The brand team needs the v1 design for the new newsletter landing page. The design is mobile-first, with a single CTA, a 50/50 A/B test variant, and a Lighthouse score ≥ 90. The design is the work product. The design ships in 14 days. The design is killed in 30 days if the signup conversion does not lift by ≥ 8%."
    },
    {
        "trackSlug": "ui-ux-design",
        "levelName": "junior",
        "title": "Design the v2 A/B test variant (Figma, 14-day test, brand-validated)",
        "type": "Design",
        "priority": "P1",
        "difficulty": 3,
        "estimatedHours": 12,
        "description": "The brand team is designing the v2 A/B test variant for the newsletter landing page. The variant is a 14-day test of the headline + CTA combination, with a 50/50 split, a sample size of 12K, a statistical power of 80%, a minimum detectable effect of 8%, a 95% CI, and a kill date. The variant is the input to the v3 ship decision.\n\nAcceptance criteria:\n- [ ] Variant is in `/products/newsletter/designs/landing-v2.fig`\n- [ ] Variant has 3 frames: mobile (375px), tablet (768px), desktop (1440px)\n- [ ] Variant has a single CTA with the click target ≥ 44px × 44px\n- [ ] Variant has a different headline + CTA combination (vs the v1 control)\n- [ ] Variant uses the Pulse color palette, typography, and spacing scale\n- [ ] Variant is on-brand (the brand lead has approved the copy and the design)\n- [ ] Variant is reviewed by the brand lead for the brand fit, the voice, the design system\n- [ ] Variant is reviewed by the PM for the falsifiable hypothesis, the metric, the kill date\n- [ ] Variant is reviewed by the data team for the cohort size, the statistical power, the test duration\n- [ ] Variant is approved (LGTM) by the founder before the A/B test starts\n- [ ] Variant result is published at the kill date, with the lift, the CI, the p-value, the decision\n\nOut of scope:\n- The v1 design (separate ticket, shipped)\n- The v3 variant (separate ticket, post-kill-decision)\n- The paywall variant (separate ticket, separate workstream)",
        "acceptanceCriteria": [
            "Variant is in /products/newsletter/designs/landing-v2.fig",
            "Variant has 3 frames: mobile, tablet, desktop",
            "Variant has a single CTA with click target ≥ 44px × 44px",
            "Variant has a different headline + CTA combination (vs v1 control)",
            "Variant uses Pulse color palette, typography, spacing scale",
            "Variant is on-brand (brand lead approved)",
            "Variant is reviewed by brand lead for brand fit, voice, design system",
            "Variant is reviewed by PM for hypothesis, metric, kill date",
            "Variant is reviewed by data team for cohort size, power, duration",
            "Variant is approved (LGTM) by founder before A/B test starts",
            "Variant result is published at kill date with lift, CI, p-value, decision"
        ],
        "resources": [
            "/products/newsletter/designs/ (the designs directory)",
            "The v1 design: /products/newsletter/designs/landing-v1.fig (for the control comparison)",
            "The A/B test variant template: /handbook/templates/ab-test-variant.md",
            "The Pulse design system: /handbook/design-system.md",
            "The brand lead (final approver for brand fit)",
            "The PM (product lead, approving the variant)",
            "The data team (cohort and power review)",
            "The founder (final approver)"
        ],
        "background": "The brand team is designing the v2 A/B test variant for the newsletter landing page. The variant is a 14-day test of the headline + CTA combination, with a 50/50 split, a sample size of 12K, a statistical power of 80%, a minimum detectable effect of 8%, a 95% CI, and a kill date. The variant is the input to the v3 ship decision."
    },
    {
        "trackSlug": "marketing",
        "levelName": "intern",
        "title": "Ship the v1 launch email (Customer.io, 4-segment cohort, 14-day ship)",
        "type": "Campaign",
        "priority": "P1",
        "difficulty": 2,
        "estimatedHours": 8,
        "description": "The growth team needs the v1 launch email for the new newsletter. The email is sent to 4 segments (cold, warm, hot, subscribed), with a single CTA, an A/B test on the subject line, and a 50/50 split. The email is the work product. The email ships in 14 days. The email is killed in 30 days if the open rate does not lift by ≥ 5%.\n\nAcceptance criteria:\n- [ ] Email is in `/products/newsletter/emails/launch-v1.md`\n- [ ] Email has 4 segments (cold, warm, hot, subscribed), with a different CTA per segment\n- [ ] Email has a single CTA per segment, with the click event firing to Mixpanel\n- [ ] Email has a Segment call on email open, with the user_id, the cohort, the segment\n- [ ] Email has a 50/50 A/B test on the subject line (subject A vs subject B)\n- [ ] Email is sent via Customer.io, with the open event, the click event, the conversion event\n- [ ] Email is GDPR compliant (the unsubscribe link is in the footer, the consent is captured)\n- [ ] Email is reviewed by the brand lead for the brand fit, the voice, the copy\n- [ ] Email is reviewed by the PM for the falsifiable hypothesis, the metric, the kill date\n- [ ] Email is reviewed by the legal team for GDPR compliance (the unsubscribe link, the consent)\n- [ ] Email is approved (LGTM) by the founder before send\n- [ ] Email is sent, with the A/B test running, the kill date set in Linear\n\nOut of scope:\n- The email signup confirmation flow (separate ticket, separate workstream)\n- The paywall email (separate ticket, separate workstream)\n- The referral program (separate ticket, separate workstream)",
        "acceptanceCriteria": [
            "Email is in /products/newsletter/emails/launch-v1.md",
            "Email has 4 segments with different CTA per segment",
            "Email has a single CTA per segment with Mixpanel click event",
            "Email has a Segment call on email open",
            "Email has a 50/50 A/B test on the subject line",
            "Email is sent via Customer.io with open, click, conversion events",
            "Email is GDPR compliant (unsubscribe link, consent)",
            "Email is reviewed by brand lead for brand fit, voice, copy",
            "Email is reviewed by PM for hypothesis, metric, kill date",
            "Email is reviewed by legal team for GDPR compliance",
            "Email is approved (LGTM) by founder before send",
            "Email is sent with A/B test running and kill date set"
        ],
        "resources": [
            "/products/newsletter/emails/ (the emails directory)",
            "The Customer.io template: /handbook/templates/customer-io-email.md",
            "The email A/B test template: /handbook/templates/email-ab-test.md",
            "The GDPR compliance checklist: /handbook/gdpr-checklist.md",
            "The Pulse brand voice: /brand/voice.md",
            "The brand lead (final approver for brand fit)",
            "The PM (product lead, approving the v1)",
            "The legal team (GDPR compliance review)",
            "The founder (final approver)"
        ],
        "background": "The growth team needs the v1 launch email for the new newsletter. The email is sent to 4 segments, with a single CTA per segment, an A/B test on the subject line, and a 50/50 split. The email ships in 14 days. The email is killed in 30 days if the open rate does not lift by ≥ 5%."
    },
    {
        "trackSlug": "marketing",
        "levelName": "junior",
        "title": "Run the v2 A/B test on the email subject line (14-day test, 4 segments)",
        "type": "Campaign",
        "priority": "P1",
        "difficulty": 3,
        "estimatedHours": 12,
        "description": "The growth team is running the v2 A/B test on the email subject line for the newsletter. The test is a 14-day test of the subject line, with a 50/50 split, a sample size of 12K per segment, a statistical power of 80%, a minimum detectable effect of 5%, a 95% CI, and a kill date. The test is the input to the v3 ship decision.\n\nAcceptance criteria:\n- [ ] A/B test is in `/products/newsletter/experiments/v2-subject-line.md`\n- [ ] A/B test is a 50/50 split, with the control (subject A) and the treatment (subject B)\n- [ ] A/B test runs for 14 days, with the open rate, the click rate, the conversion rate as metrics\n- [ ] A/B test has a sample size of 12K per segment (cold, warm, hot, subscribed)\n- [ ] A/B test has a 95% CI on the lift, with the p-value, the cohort size, the test duration\n- [ ] A/B test has a single primary metric (open rate) and 2 guardrail metrics (click rate, conversion rate)\n- [ ] A/B test has a kill date (2026-08-05) and a kill criteria (open rate < 38% OR click rate < 6%)\n- [ ] A/B test is reviewed by the PM for the falsifiable hypothesis, the metric, the kill date\n- [ ] A/B test is reviewed by the data team for the cohort size, the statistical power, the test duration\n- [ ] A/B test is reviewed by the legal team for GDPR compliance (the unsubscribe link, the consent)\n- [ ] A/B test is approved (LGTM) by the founder before the test starts\n- [ ] A/B test result is published at the kill date, with the lift, the CI, the p-value, the decision\n\nOut of scope:\n- The v1 launch email (separate ticket, shipped)\n- The v3 subject line (separate ticket, post-kill-decision)\n- The paywall email (separate ticket, separate workstream)",
        "acceptanceCriteria": [
            "A/B test is in /products/newsletter/experiments/v2-subject-line.md",
            "A/B test is 50/50 split (control vs treatment)",
            "A/B test runs for 14 days",
            "A/B test has sample size 12K per segment",
            "A/B test has 95% CI on the lift",
            "A/B test has single primary metric + 2 guardrail metrics",
            "A/B test has kill date and kill criteria",
            "A/B test is reviewed by PM for hypothesis, metric, kill date",
            "A/B test is reviewed by data team for cohort size, power, duration",
            "A/B test is reviewed by legal team for GDPR compliance",
            "A/B test is approved (LGTM) by founder before test starts",
            "A/B test result is published at kill date with lift, CI, p-value, decision"
        ],
        "resources": [
            "/products/newsletter/experiments/ (the experiments directory)",
            "The email A/B test template: /handbook/templates/email-ab-test.md",
            "The statistical power calculator: /handbook/statistical-power.md",
            "The kill date policy: /handbook/kill-date-policy.md",
            "The PM (product lead, approving the test)",
            "The data team (cohort and power review)",
            "The legal team (GDPR compliance review)",
            "The founder (final approver)"
        ],
        "background": "The growth team is running the v2 A/B test on the email subject line for the newsletter. The test is a 14-day test of the subject line, with a 50/50 split, a sample size of 12K per segment, a statistical power of 80%, a minimum detectable effect of 5%, a 95% CI, and a kill date. The test is the input to the v3 ship decision."
    },
    {
        "trackSlug": "product-management",
        "levelName": "intern",
        "title": "Write the v1 PRD for the newsletter launch (8 sections, 14-day ship)",
        "type": "PRD",
        "priority": "P1",
        "difficulty": 2,
        "estimatedHours": 8,
        "description": "The product team needs the v1 PRD for the new newsletter. The PRD has 8 sections: Problem, Hypothesis, Metric, Cohort, Scope, v1 Spec, Risks, Kill Date. The PRD is the work product. The PRD ships in 14 days. The PRD is killed in 30 days if the metric does not move.\n\nAcceptance criteria:\n- [ ] PRD is in `/products/newsletter/prds/launch-v1.md`\n- [ ] PRD has 8 sections: Problem, Hypothesis, Metric, Cohort, Scope, v1 Spec, Risks, Kill Date\n- [ ] Problem is 1 sentence, the user pain, the cohort, the funnel stage\n- [ ] Hypothesis is 1 sentence, the falsifiable claim, the metric, the lift, the CI\n- [ ] Metric is 1 sentence, the North Star, the activation rate, the retention curve, the LTV/CAC\n- [ ] Cohort is 1 sentence, the target user, the signup date range, the segmentation\n- [ ] Scope is 5-10 bullets, in-scope, out-of-scope, MECE-checked\n- [ ] v1 Spec is 5-10 bullets, the user flow, the data events, the A/B test variant, the kill criteria\n- [ ] Risks are 3-5 risks, each with mitigation and owner\n- [ ] Kill Date is the date the bet is sunset, with the kill criteria, the cohort, the metric\n- [ ] PRD is reviewed by the PM for the falsifiable hypothesis, the metric, the kill date\n- [ ] PRD is reviewed by the data team for the cohort size, the statistical power, the test duration\n- [ ] PRD is approved (LGTM) by the founder before the engineer starts the build\n- [ ] PRD is the source of truth for the v1 build, the v1 build follows the PRD\n\nOut of scope:\n- The email signup confirmation flow (separate ticket, separate workstream)\n- The paywall (separate ticket, separate workstream)\n- The blog (separate ticket, separate workstream)",
        "acceptanceCriteria": [
            "PRD is in /products/newsletter/prds/launch-v1.md",
            "PRD has 8 sections: Problem, Hypothesis, Metric, Cohort, Scope, v1 Spec, Risks, Kill Date",
            "Problem is 1 sentence, user pain, cohort, funnel stage",
            "Hypothesis is 1 sentence, falsifiable claim, metric, lift, CI",
            "Metric is 1 sentence, North Star, activation, retention, LTV/CAC",
            "Cohort is 1 sentence, target user, signup date range, segmentation",
            "Scope is 5-10 bullets, in-scope, out-of-scope, MECE",
            "v1 Spec is 5-10 bullets, user flow, data events, A/B test, kill criteria",
            "Risks are 3-5 risks with mitigation and owner",
            "Kill Date is set with kill criteria, cohort, metric",
            "PRD is reviewed by PM for hypothesis, metric, kill date",
            "PRD is reviewed by data team for cohort size, power, duration",
            "PRD is approved (LGTM) by founder before build",
            "PRD is source of truth for v1 build"
        ],
        "resources": [
            "/products/newsletter/prds/ (the PRDs directory)",
            "The Pulse PRD template: /handbook/templates/prd.md",
            "The falsifiable hypothesis template: /handbook/templates/hypothesis.md",
            "The cohort definition template: /handbook/templates/cohort.md",
            "The kill date policy: /handbook/kill-date-policy.md",
            "The PM (product lead, approving the PRD)",
            "The data team (cohort and power review)",
            "The founder (final approver)"
        ],
        "background": "The product team needs the v1 PRD for the new newsletter. The PRD has 8 sections: Problem, Hypothesis, Metric, Cohort, Scope, v1 Spec, Risks, Kill Date. The PRD ships in 14 days. The PRD is killed in 30 days if the metric does not move."
    },
    {
        "trackSlug": "product-management",
        "levelName": "junior",
        "title": "Run the v2 experiment retro (14-day test, 4 segments, kill decision)",
        "type": "Retro",
        "priority": "P1",
        "difficulty": 3,
        "estimatedHours": 12,
        "description": "The product team is running the v2 experiment retrospective for the newsletter A/B test. The retro is at the kill date, with the lift, the CI, the p-value, the cohort size, the test duration, the kill decision. The retro is the source of truth for the studio's playbook. The retro ships in 14 days. The retro is killed in 30 days if the next experiment does not ship.\n\nAcceptance criteria:\n- [ ] Retro is in `/products/newsletter/retros/v2-experiment.md`\n- [ ] Retro has 5 sections: Experiment, Result, Decision, Learnings, Next Experiment\n- [ ] Experiment is 1 paragraph, the hypothesis, the metric, the cohort, the kill date\n- [ ] Result is 1 paragraph, the lift, the CI, the p-value, the cohort size, the test duration\n- [ ] Decision is 1 paragraph, ship-it or kill-it, with the rationale, the next experiment, the next cohort\n- [ ] Learnings is 1 paragraph, what worked, what did not, what we ship differently next time\n- [ ] Next Experiment is 1 paragraph, the next hypothesis, the next metric, the next cohort, the next kill date\n- [ ] Retro is reviewed by the PM for the falsifiable hypothesis, the metric, the kill date\n- [ ] Retro is reviewed by the data team for the cohort size, the statistical power, the test duration\n- [ ] Retro is reviewed by the brand lead for the brand fit, the voice, the design\n- [ ] Retro is approved (LGTM) by the founder before the next experiment starts\n- [ ] Retro is published on the studio wiki, with the lift, the CI, the p-value, the decision\n\nOut of scope:\n- The v1 experiment retro (separate ticket, shipped)\n- The v3 experiment (separate ticket, post-retro)\n- The paywall experiment (separate ticket, separate workstream)",
        "acceptanceCriteria": [
            "Retro is in /products/newsletter/retros/v2-experiment.md",
            "Retro has 5 sections: Experiment, Result, Decision, Learnings, Next Experiment",
            "Experiment is 1 paragraph, hypothesis, metric, cohort, kill date",
            "Result is 1 paragraph, lift, CI, p-value, cohort size, duration",
            "Decision is 1 paragraph, ship-it or kill-it, with rationale, next experiment",
            "Learnings is 1 paragraph, what worked, what did not, what to ship differently",
            "Next Experiment is 1 paragraph, next hypothesis, metric, cohort, kill date",
            "Retro is reviewed by PM for hypothesis, metric, kill date",
            "Retro is reviewed by data team for cohort size, power, duration",
            "Retro is reviewed by brand lead for brand fit, voice, design",
            "Retro is approved (LGTM) by founder before next experiment",
            "Retro is published on studio wiki with lift, CI, p-value, decision"
        ],
        "resources": [
            "/products/newsletter/retros/ (the retros directory)",
            "The Pulse retro template: /handbook/templates/retro.md",
            "The falsifiable hypothesis template: /handbook/templates/hypothesis.md",
            "The cohort definition template: /handbook/templates/cohort.md",
            "The kill date policy: /handbook/kill-date-policy.md",
            "The PM (product lead, approving the retro)",
            "The data team (cohort and power review)",
            "The brand lead (brand fit review)",
            "The founder (final approver)"
        ],
        "background": "The product team is running the v2 experiment retrospective for the newsletter A/B test. The retro is at the kill date, with the lift, the CI, the p-value, the cohort size, the test duration, the kill decision. The retro is the source of truth for the studio's playbook."
    }
]
for t in tickets:
    track = t['trackSlug']
    level = t['levelName']
    slug = t['title'].lower()
    for ch in [',', '(', ')', '/', ':', '.', "'", '"', '×', '+', '?', '!', '<', '>', '&', '*', '|', '\\', ';', '=']:
        slug = slug.replace(ch, '')
    slug = '-'.join(slug.split())
    if len(slug) > 50:
        slug = slug[:50].rstrip('-')
    fn = f'{level}-{track}-{slug}.json'
    out_path = os.path.join(TICKETS, fn)
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(t, f, indent=2, ensure_ascii=False)
    print(f'wrote {fn}')

print('pulse-media: wiki + personas + tickets written')
