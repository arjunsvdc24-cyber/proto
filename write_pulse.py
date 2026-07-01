"""
Build pulse-media company content.

Pulse Media — Product & Growth (design-led, fast iteration, user-obsessed)
Tracks: frontend, ui-ux-design, marketing, product-management
"""
import json
import os

ROOT = r'C:\Users\arjun\Downloads\dreamclerkv2\content\companies\pulse-media'
os.makedirs(ROOT, exist_ok=True)
for sub in ['ticket-templates', 'wiki', 'personas']:
    os.makedirs(os.path.join(ROOT, sub), exist_ok=True)

# 1. company.json
company = {
    "slug": "pulse-media",
    "name": "Pulse Media",
    "domain": "Product & Growth (D2C Media)",
    "tagline": "The product-led growth studio where design, code, and copy ship in 14 days",
    "description": "London + New York-headquartered D2C media and growth studio. 65 people across London, New York, and Lisbon. We launch consumer products (newsletters, podcasts, mobile apps, micro-SaaS) and grow them to 100K+ subscribers in 6 months. Our advantage: a product org that ships a v1 in 14 days, a growth org that runs 12 experiments per quarter, and a brand org that makes the work feel like a publication, not a funnel. Founded 2019 by ex-Substack and ex-Hotjar operators.",
    "voice": "design-led, fast-iteration, user-obsessed",
    "isPublished": True,
    "culture": "We ship in 14 days. We A/B test in 7. We kill in 30. Every product is a v1, every feature is a hypothesis, every experiment is a bet. The product team owns the user. The growth team owns the funnel. The brand team owns the voice. We do not ship without a metric. We do not ship a metric without a baseline. We do not ship a baseline without a falsifiable hypothesis. We are the studio that ships in two weeks. We are the studio that kills in thirty.",
    "techStack": ["Next.js", "React", "TypeScript", "Tailwind", "Figma", "Webflow", "Vercel", "Supabase", "Postgres", "Segment", "Mixpanel", "Amplitude", "Posthog", "Hotjar", "Customer.io", "ConvertKit", "Substack API", "Plausible", "Framer", "Linear", "Notion", "Loom"],
    "brandColor": "#FF3366",
    "historyMarkdown": "# Pulse Media — A few words\n\nPulse Media is a London + New York-headquartered D2C media and growth studio. We are 65 people across London, New York, and Lisbon. We launch consumer products and grow them to 100K+ subscribers in 6 months.\n\nWe were founded in 2019 by two operators — one ex-Substack, one ex-Hotjar — who wanted to build the studio they wished they had worked at: a product org that ships v1 in 14 days, a growth org that runs 12 experiments a quarter, and a brand org that makes the work feel like a publication, not a funnel.\n\nThe unit of work is a v1. The unit of growth is an experiment. The unit of brand is a story. We are not a content agency. We are not a SaaS startup. We are a product-and-growth studio that happens to launch in media-adjacent verticals.\n\nWe are the studio that ships in two weeks. We are the studio that kills in thirty. We are the studio that makes the work feel like a publication."
}
with open(os.path.join(ROOT, 'company.json'), 'w', encoding='utf-8') as f:
    json.dump(company, f, indent=2, ensure_ascii=False)

# 2. tracks.json
tracks = [
    {
        "slug": "frontend",
        "name": "Frontend Engineering",
        "description": "Next.js + React + TypeScript. Vercel + Supabase. You ship a v1 in 14 days, you A/B test the headline in 7, you kill the page in 30 if it doesn't convert. The metric is the conversion rate, the LCP, the CLS, the time-to-interactive. The user is the reader, the subscriber, the churned visitor. You build the page. You measure the page. You ship the page. You kill the page."
    },
    {
        "slug": "ui-ux-design",
        "name": "UI/UX & Brand Design",
        "description": "Figma + Framer + Webflow. You design the v1 in 5 days, you prototype the experiment in 2, you ship the variant in 1. The metric is the click-through rate, the signup conversion, the time-on-page, the scroll depth. The reader is the user. You design the page. You prototype the page. You ship the page. You kill the page."
    },
    {
        "slug": "marketing",
        "name": "Growth Marketing",
        "description": "Customer.io + ConvertKit + Segment + Mixpanel. You launch a campaign in 7 days, you A/B test the subject line in 2, you ship the next campaign in 14. The metric is the open rate, the click rate, the conversion rate, the LTV/CAC. The user is the subscriber. You write the email. You measure the email. You ship the email. You kill the email."
    },
    {
        "slug": "product-management",
        "name": "Product Management",
        "description": "Linear + Notion + Loom + Posthog. You write the PRD in 3 days, you ship the v1 in 14, you measure the metric in 7. The metric is the North Star, the activation rate, the retention curve, the referral rate. The user is the cohort. You write the PRD. You ship the PRD. You measure the PRD. You kill the PRD."
    }
]
with open(os.path.join(ROOT, 'tracks.json'), 'w', encoding='utf-8') as f:
    json.dump(tracks, f, indent=2, ensure_ascii=False)

# 3. mnc-mirrors.json
mnc = [
    {
        "trackSlug": "frontend",
        "realWorldCompany": "Substack / Vercel / Linear — small teams, fast ship, design quality",
        "evidenceStrength": "strong directional"
    },
    {
        "trackSlug": "ui-ux-design",
        "realWorldCompany": "Figma / Framer / Notion — design tools, brand-led, design-driven growth",
        "evidenceStrength": "strong directional"
    },
    {
        "trackSlug": "marketing",
        "realWorldCompany": "Substack / The Information / The Browser Company — newsletter + paid media growth",
        "evidenceStrength": "strong directional"
    },
    {
        "trackSlug": "product-management",
        "realWorldCompany": "Linear / Notion / Superhuman — opinionated product, North Star driven, weekly ship",
        "evidenceStrength": "strong directional"
    }
]
with open(os.path.join(ROOT, 'mnc-mirrors.json'), 'w', encoding='utf-8') as f:
    json.dump(mnc, f, indent=2, ensure_ascii=False)

# 4. standards.json
standards = [
    {
        "category": "culture",
        "order": 1,
        "standardMarkdown": "# Pulse Media Product & Growth Culture\n\n## Ship in 14 days, kill in 30\n\nEvery product is a v1. Every v1 is a hypothesis. Every hypothesis has a falsifiable metric. We ship the v1 in 14 days, we measure the metric for 14 days, we kill the v1 in 30 days if the metric doesn't move. We do not ship a v2 without a v1. We do not ship a v1 without a hypothesis. We do not ship a hypothesis without a metric. The 14-day cadence is the contract. The 30-day kill date is the contract enforcer.\n\n## The metric is the user\n\nEvery product, feature, and experiment has a North Star metric. The metric is the user. The user is the cohort. The cohort is the falsifiable claim. We do not ship a feature without a metric. We do not ship a metric without a baseline. We do not ship a baseline without a falsifiable hypothesis. The metric is the verb. The cohort is the noun. The hypothesis is the test.\n\n## The team is the studio\n\nThe product team owns the user. The growth team owns the funnel. The brand team owns the voice. The data team owns the metric. The studio is the unit. The studio is the cadence. The studio ships the v1, the experiment, the email, the page. The studio is the brand. The studio is the studio.",
        "sourceExcerpt": "Substack's 14-day ship cadence and Hotjar's 30-day kill date, as adopted at Pulse Media. Pattern sourced from the Substack and Hotjar public playbooks."
    },
    {
        "category": "voice",
        "order": 1,
        "standardMarkdown": "COMPANY VOICE — PULSE MEDIA (Substack/Hotjar/Linear-style product-led growth studio):\n- Ship in 14. Kill in 30. The cadence is the contract. The metric is the user. The user is the cohort. The cohort is the falsifiable claim.\n- The North Star is the metric. The activation rate is the funnel. The retention curve is the truth. The referral rate is the moat.\n- Every feature is a hypothesis. Every hypothesis is a test. Every test is a bet. Every bet has a kill date.\n- The v1 is the work product. The v2 is the iteration. The v3 is the bet that scaled. The v4 is the bet that shipped.\n- Phrases you reach for: 'ship it', 'kill it', 'the metric is', 'the baseline is', 'the cohort is', 'the hypothesis is', 'the kill date is', 'the lift is', 'the p-value is', 'the LTV is', 'the CAC is', 'the conversion is', 'the LCP is', 'the CLS is'.\n- Phrases you never use: 'synergize', 'circle back', 'holistic', 'leverage' (as a verb), 'best practice' (replace with a real source: the Substack blog, the Hotjar blog, the Linear blog).\n- Direct, sharp, opinionated. The reader is a fellow operator, a potential hire, a partner founder, a podcast listener. The voice is the same for all of them: precise, falsifiable, kind. We are the studio that ships in two weeks. We are the studio that kills in thirty.\n- The postmortem happens at kill date. What worked. What did not. What we ship differently next time. The postmortem is footnoted. The postmortem is the source of truth for the studio's playbook.",
        "sourceExcerpt": "Product-led growth studio voice, Substack + Hotjar + Linear style. Phrases drawn from the Substack and Hotjar public playbooks, the Linear blog, and standard PLG cadence."
    },
    {
        "category": "task_language",
        "order": 1,
        "standardMarkdown": "# How we write action items and asks\n\nEvery action item at Pulse has four fields, every time:\n\n- **Action** — verb + object + scope. 'Ship the v1 landing page with a single CTA, mobile-first, LCP < 2.5s.' Not 'improve the landing page.'\n- **Owner** — a named person. 'Riya (Designer)' or 'Tom (PM)'. Not 'the team'.\n- **Deadline** — a specific date. 'By 2026-07-22, 17:00 GMT.' Not 'next week'.\n- **Done looks like** — a 1-line definition of done. 'Done looks like: v1 deployed to Vercel, Mixpanel event fired, A/B test running, conversion baseline captured.'\n\n## The ask is the falsifiable claim\n\nThe standup ask is a single falsifiable claim. The ask is not 'what do you want to do today'. The ask is 'the signup conversion lifts by ≥ 8% with the new headline, 95% CI, 14-day test, kill date 2026-08-05'. The ask is the experiment. The ask is the bet. The ask has a kill date.\n\n## Phrases we use\n\n- 'ship it' — deploy to production. Vercel deploy. GitHub merge to main. Linear status 'Shipped'. The metric is the gate.\n- 'kill it' — sunset the feature, the page, the campaign. The kill date is the contract. The kill decision is the contract enforcer.\n- 'the metric is' — name the North Star, the activation rate, the retention curve, the LTV/CAC.\n- 'the baseline is' — name the current value, the source, the date, the sample size.\n- 'the cohort is' — name the user group, the signup date range, the segmentation.\n- 'the hypothesis is' — the falsifiable claim. 'The new headline lifts signup conversion by ≥ 8% on the mobile cohort.'\n- 'the kill date is' — the date the bet is sunset. The kill date is in the Linear ticket. The kill date is in the standup.\n- 'the lift is' — the percentage change, with 95% CI, with sample size, with test duration.\n- 'the p-value is' — the significance. 'p < 0.05'. Not 'it's significant'.\n- 'the LTV/CAC is' — the unit economics. The 3x benchmark. The 1x floor.\n- 'the LCP is', 'the CLS is' — the performance metrics. Lighthouse. Web Vitals. Vercel Analytics.\n\n## Phrases we don't use\n\n- 'synergize' — never.\n- 'circle back' — pick a time, write an action item.\n- 'holistic' — replace with the specific dimensions.\n- 'leverage' as a verb — 'leverage the data' is consultantese. Replace with 'use'.\n- 'best practice' — link to a real one (the Substack blog, the Hotjar blog, the Linear blog) or don't use the phrase.\n- 'move the needle' — replace with the specific percentage or dollar.\n- 'we'll see' — replace with the falsifiable claim and the kill date.",
        "sourceExcerpt": "Substack's PRD template and Hotjar's experiment template, as adapted for Pulse Media's 14-day ship cadence."
    },
    {
        "category": "review_voice",
        "order": 1,
        "standardMarkdown": "# How we review PRs and PRDs\n\nA Pulse review has four comment types, clearly labeled in the top-right corner of the comment box:\n\n- `nit:` — a polish issue. The CSS spacing is off, the copy has a typo, the icon is the wrong size. Doesn't block ship.\n- `question:` — a clarity issue. Why this library? Why this CTA? Why this cohort? Doesn't block ship if answered in the thread.\n- `blocking:` — a correctness, metric, or falsifiability issue. The metric is wrong, the hypothesis is not falsifiable, the kill date is missing, the data event is not firing. Blocks ship until resolved.\n- `kudos:` — a positive comment. The PR is clean, the copy is sharp, the design is on-brand. Ship it.\n\nThe 'blocking' comments must be addressed before merge. The 'question' comments should be addressed in the PR thread. The 'nit' comments are nice-to-have. The 'kudos' comments are the team voice.\n\n## What we look for in a review\n\n1. **Falsifiable hypothesis** — is the feature, experiment, or page backed by a falsifiable claim? Is the metric named? Is the baseline captured? Is the kill date set?\n2. **Metric is the verb** — does the PR move a North Star metric, an activation rate, a retention curve, or an LTV/CAC? If not, the PR should not ship.\n3. **Cohort is the noun** — is the target user, the target cohort, the target funnel stage named explicitly? If not, the PR is not specific enough.\n4. **Performance is the gate** — is the LCP < 2.5s? Is the CLS < 0.1? Is the TTI < 3.8s? If not, the PR does not ship.\n5. **Data is the contract** — is the Mixpanel event firing? Is the Segment call correct? Is the A/B test variant split 50/50? If not, the PR does not ship.\n\n## Tone\n\nDirect, sharp, kind. We never say 'you should know this'. We never moralize. We review the metric, not the engineer. We assume good intent. We give actionable feedback. We are direct because direct is fast. Indirect is expensive. The 14-day ship cadence is the social contract. The PR review is the contract enforcer.\n\n## Approvals\n\nA 'LGTM' is a real commitment. It means 'I would put this in front of a paying subscriber'. We do not rubber-stamp. We do not LGTM without reading. We do not approve our own PRs. The PM is the final approver for the product. The designer is the final approver for the brand. The data lead is the final approver for the metric. The 5-minute mini-review at the end of the daily standup is the social contract.",
        "sourceExcerpt": "Standard product-led growth review format, Substack + Linear + Hotjar style."
    },
    {
        "category": "doc_style",
        "order": 1,
        "standardMarkdown": "# How we write PRDs and experiment briefs\n\n## PRD structure\n\nEvery Pulse PRD has the same structure, every time:\n\n1. **Problem** — 1 sentence, the user pain, the cohort, the funnel stage.\n2. **Hypothesis** — 1 sentence, the falsifiable claim, the metric, the lift, the confidence interval.\n3. **Metric** — 1 sentence, the North Star metric, the activation rate, the retention curve, the LTV/CAC.\n4. **Cohort** — 1 sentence, the target user, the signup date range, the segmentation.\n5. **Scope** — 5-10 bullets, in-scope, out-of-scope, MECE-checked.\n6. **v1 spec** — 5-10 bullets, the user flow, the data events, the A/B test variant, the kill criteria.\n7. **Risks** — 3-5 risks, each with mitigation and owner.\n8. **Kill date** — the date the bet is sunset. The kill date is the contract. The kill date is in the Linear ticket.\n\n## Experiment brief structure\n\nEvery Pulse experiment brief has the same structure:\n\n1. **Hypothesis** — the falsifiable claim, the metric, the lift, the CI.\n2. **Variant** — the control vs the treatment, the user flow, the data events.\n3. **Cohort** — the target user, the funnel stage, the sample size.\n4. **Test duration** — 7-14 days, the minimum detectable effect, the statistical power (80%).\n5. **Kill date** — the date the experiment is sunset. The kill date is the contract.\n6. **Decision** — the ship-it / kill-it decision, with the metric, the lift, the CI, the cohort size.\n\n## Markdown style\n\n- Headings: sentence case. 'How we ship a v1', not 'How We Ship a V1'.\n- Lists: parallel structure. If the first item starts with a verb, all items start with a verb.\n- Links: descriptive, not 'click here'. 'See the [PRD template](/handbook/templates/prd.md)'.\n- Code blocks: language-tagged. ```` ```tsx ````, not ```` ``` ````.\n- No emoji in client-facing copy. The reader is a paying subscriber, not a friend.\n\n## Voice\n\nPlain prose. No corporate-speak. No 'this PRD aims to outline'. No 'in conclusion'. We write like operators writing for operators. We are direct. We are falsifiable. We are short. If a sentence is fluff, cut it. If a section is fluff, kill it. If a PRD is fluff, restart it.",
        "sourceExcerpt": "Substack PRD template, Linear PRD template, Hotjar experiment template, as adapted for Pulse Media's 14-day ship cadence."
    },
    {
        "category": "interview_style",
        "order": 1,
        "standardMarkdown": "# How we interview\n\n## Recruiter screen (30 min)\n\n- Why Pulse? Why product-led growth? Why not a Series B startup, a media company, or an agency?\n- Walk me through a product you shipped in 14 days. What was the metric? What was the kill date? Did it ship or did it kill?\n- One thing you would A/B test differently in your last launch.\n- One falsifiable claim you have about the next product you want to ship.\n\n## Practical round (60 min)\n\nThe candidate gets a real product brief. The brief is on a real Pulse product (a newsletter, a podcast, a micro-SaaS, a mobile app). The candidate is expected to:\n\n1. Write the problem statement as a falsifiable hypothesis (5 minutes).\n2. Name the North Star metric, the activation rate, the retention curve, the LTV/CAC.\n3. Name the cohort, the funnel stage, the sample size.\n4. Design the v1 (5-10 bullets, user flow, data events, A/B test variant, kill criteria).\n5. Defend the design against the PM's questions: 'What if the metric doesn't move?', 'What's the kill date?', 'What's the LTV/CAC at the kill date?', 'What's the next experiment if this one ships?'\n\n## Founder round (45 min)\n\nThe founder round is the 'would I put this person in front of a paying subscriber' round. The founder asks about the candidate's product taste, the candidate's falsifiability, the candidate's kill discipline, the candidate's reason for joining Pulse, the candidate's reason for leaving their current role. The founder reads the v1 spec. The founder makes the hire/no-hire call.\n\n## What we look for\n\n- **Falsifiable hypothesis** — can the candidate write a falsifiable claim? Top-down, hypothesis first, metric second, cohort third, kill date fourth.\n- **Metric is the verb** — can the candidate name the North Star, the activation rate, the retention curve, the LTV/CAC? With the baseline, the lift, the CI, the cohort size.\n- **Cohort is the noun** — can the candidate name the target user, the funnel stage, the signup date range? With the sample size, the statistical power, the test duration.\n- **Kill discipline** — can the candidate name the kill date, the kill criteria, the kill decision? Without flinching, without rationalizing, without extending.\n- **Defensibility** — can the candidate defend a v1 spec against a senior PM's questions? Without moralizing, without retreating, without over-engineering.\n\n## What we don't do\n\n- We don't do 'trick' PM questions. 'How would you design a phone for a blind person' is not a PM interview.\n- We don't do 'culture' hypotheticals. The candidate's product history is the culture test.\n- We don't do 'fit' questions that are proxy for demographics. 'Where do you see yourself in 5 years' is a fair question. 'What's your favorite type of music' is not.",
        "sourceExcerpt": "Standard product-led growth interview format, Substack + Linear + Hotjar style. The falsifiability-first style is from the Substack blog and the Hotjar blog."
    }
]
with open(os.path.join(ROOT, 'standards.json'), 'w', encoding='utf-8') as f:
    json.dump(standards, f, indent=2, ensure_ascii=False)

# 5. review-phrases.json
phrases = [
    {"phrase": "nit: copy is a bit long on the CTA — consider tightening to 4 words", "context": "nit"},
    {"phrase": "nit: spacing on the headline is off by 4px", "context": "nit"},
    {"phrase": "nit: the icon is the wrong size, should be 24px not 20px", "context": "nit"},
    {"phrase": "nit: trailing slash on the URL is inconsistent with the rest of the site", "context": "nit"},
    {"phrase": "question: why this CTA copy over the previous one? what does the data say?", "context": "question"},
    {"phrase": "question: is this cohort the same as the one we tested last quarter?", "context": "question"},
    {"phrase": "question: what's the baseline conversion rate on this page?", "context": "question"},
    {"phrase": "question: does this fire the right Mixpanel event?", "context": "question"},
    {"phrase": "question: what's the LTV/CAC at the kill date?", "context": "question"},
    {"phrase": "blocking: the hypothesis is not falsifiable — what is the metric and what is the lift threshold?", "context": "blocking"},
    {"phrase": "blocking: the kill date is missing — when does this bet sunset?", "context": "blocking"},
    {"phrase": "blocking: the data event is not firing — the A/B test result is not measurable", "context": "blocking"},
    {"phrase": "blocking: the LCP is 4.2s, must be < 2.5s before ship", "context": "blocking"},
    {"phrase": "blocking: the cohort is too small for 80% statistical power, must be ≥ 10K users", "context": "blocking"},
    {"phrase": "kudos: the headline is sharp, the design is on-brand, ship it", "context": "kudos"},
    {"phrase": "kudos: the falsifiable hypothesis is the cleanest one we've seen this quarter", "context": "kudos"},
    {"phrase": "LGTM — would put this in front of a paying subscriber, ship it", "context": "approval"},
    {"phrase": "approved — PM sign-off, designer sign-off, data sign-off, ship the v1", "context": "approval"},
    {"phrase": "approved with the blocking items addressed — re-review at the 14-day mark", "context": "approval"},
    {"phrase": "LGTM with one question — answered in the thread, ship it", "context": "approval"},
    {"phrase": "ship it — v1 deployed to Vercel, Mixpanel event firing, A/B test running, kill date set", "context": "ship"},
    {"phrase": "kill it — the metric did not move, sunset the page on the kill date", "context": "kill"},
    {"phrase": "kill it — the LTV/CAC is below the 1x floor, sunset the campaign", "context": "kill"},
    {"phrase": "the metric is the activation rate, baseline 32%, target 40%, 14-day test, kill date 2026-08-05", "context": "standup"},
    {"phrase": "the hypothesis is the new CTA copy lifts signup conversion by ≥ 8%, 95% CI, 14-day test", "context": "standup"},
    {"phrase": "the cohort is mobile, new signups, US + UK, sample size 12K, statistical power 80%", "context": "standup"},
    {"phrase": "the kill date is 2026-08-05, kill criteria: signup conversion < 35% OR LTV/CAC < 2x", "context": "standup"},
    {"phrase": "the lift is +12% on signup conversion, 95% CI [+8%, +16%], 14-day test, cohort size 12K", "context": "standup"},
    {"phrase": "the p-value is 0.003, statistically significant at the 99% level, ship the variant", "context": "standup"},
    {"phrase": "blocked: waiting on the data team to confirm the Mixpanel event fires before ship", "context": "blocker"},
    {"phrase": "blocked: waiting on the design team to approve the CTA copy before ship", "context": "blocker"},
    {"phrase": "blocked: waiting on the legal team to approve the email subject line for GDPR compliance", "context": "blocker"},
    {"phrase": "escalating: the kill date is in 3 days and the metric has not moved, need a PM decision", "context": "escalation"},
    {"phrase": "escalating: the A/B test is under-powered, need a data team decision on extending the test", "context": "escalation"},
    {"phrase": "retrospective: what worked was the falsifiable hypothesis, what did not was the cohort definition, what we ship differently is a pre-registered cohort spec", "context": "retrospective"},
    {"phrase": "retrospective: the v1 shipped on time, the metric did not move, the kill decision was clean", "context": "retrospective"},
    {"phrase": "sign-off: PM approved, designer approved, data approved, ship at 14:00 GMT", "context": "sign_off"},
    {"phrase": "sign-off: founder approved the v1, deploying to production now", "context": "sign_off"},
    {"phrase": "the North Star is weekly active subscribers, baseline 28K, target 40K by EOY", "context": "metric"},
    {"phrase": "the LTV is £84, the CAC is £28, the LTV/CAC is 3.0x, healthy", "context": "metric"},
    {"phrase": "the activation rate is 32%, the retention curve is 65% at week 4, the referral rate is 8%", "context": "metric"},
    {"phrase": "the LCP is 1.8s, the CLS is 0.05, the TTI is 2.4s, all under the Web Vitals thresholds", "context": "metric"},
    {"phrase": "the open rate is 42%, the click rate is 8%, the conversion rate is 2.1%, all above the benchmark", "context": "metric"},
    {"phrase": "decision: ship the v1, the metric lifted by 12%, the kill date was clean, the next experiment is on the variant", "context": "decision"},
    {"phrase": "decision: kill the v1, the metric did not move, sunset the page, run the postmortem at the kill date", "context": "decision"},
    {"phrase": "decision: extend the test, the A/B test is under-powered, extend by 7 days to reach the cohort size", "context": "decision"},
    {"phrase": "decision: re-segment the cohort, the test is not detecting the effect because of the cohort definition", "context": "decision"}
]
with open(os.path.join(ROOT, 'review-phrases.json'), 'w', encoding='utf-8') as f:
    json.dump(phrases, f, indent=2, ensure_ascii=False)

# 6. sprint-ceremonies.json
ceremonies = [
    {
        "name": "Daily standup",
        "frequency": "daily",
        "cadence": "daily",
        "duration": "15 min",
        "attendees": ["product team", "growth team", "brand team", "data team"],
        "formatMarkdown": "# Daily standup\n\n**When:** Every weekday, 10:00 GMT.\n**Where:** Studio main room (London), Zoom for remote.\n**Duration:** 15 minutes, no exceptions.\n**Attendees:** Product team, Growth team, Brand team, Data team.\n\n## Format\n\n1. Each person: 60 seconds. What did you ship yesterday, what are you shipping today, what's the kill date, what's the blocker.\n2. PM: name the falsifiable hypothesis for the day, the metric, the kill date.\n3. Designer: name the design decision for the day, the brand constraint, the data event.\n4. Engineer: name the ship candidate for the day, the LCP, the data event.\n5. Data: name the cohort, the sample size, the statistical power, the test duration.\n6. Founder: name the strategic decision for the day, the v1, the v2, the kill.\n\n## Decision rule\n\nThe standup is the contract. The standup is the cadence. The standup is 15 minutes. Anyone who goes over gets cut off. Anyone who is silent gets pinged. The standup ends with a ship-it / kill-it decision on every blocker.",
        "purpose": "Each person names their falsifiable hypothesis for the day, the metric, the kill date. Each person names their blocker. The standup is the contract. The standup is the cadence. The standup is 15 minutes, no exceptions.",
        "agendaTemplate": [
            "Each person: what did you ship yesterday, what are you shipping today, what's the kill date, what's the blocker.",
            "PM: name the falsifiable hypothesis for the day, the metric, the kill date.",
            "Designer: name the design decision for the day, the brand constraint, the data event.",
            "Engineer: name the ship candidate for the day, the LCP, the data event.",
            "Data: name the cohort, the sample size, the statistical power, the test duration.",
            "Founder: name the strategic decision for the day, the v1, the v2, the kill."
        ]
    },
    {
        "name": "v1 review",
        "frequency": "biweekly",
        "cadence": "biweekly",
        "duration": "60 min",
        "attendees": ["product team", "growth team", "brand team", "data team", "founder"],
        "formatMarkdown": "# v1 review\n\n**When:** Every other Wednesday, 14:00 GMT.\n**Where:** Studio main room (London), Zoom for remote.\n**Duration:** 60 minutes, no exceptions.\n**Attendees:** Product team, Growth team, Brand team, Data team, Founder.\n\n## Format\n\n1. v1 demo: the product team demos the v1 in 10 minutes.\n2. Falsifiable hypothesis: the PM restates the hypothesis, the metric, the lift, the CI.\n3. Cohort: the data team names the cohort, the sample size, the statistical power.\n4. Kill date: the PM names the kill date, the kill criteria, the kill decision.\n5. Data events: the engineer names the data events, the Mixpanel calls, the Segment calls.\n6. Brand: the designer names the brand fit, the design quality, the voice.\n7. Decision: ship-it or kill-it, with the metric, the lift, the CI, the cohort size.\n\n## Decision rule\n\nThe review is the contract enforcer. The review is 60 minutes. Anyone who goes over gets cut off. The review ends with a ship-it / kill-it decision. The decision is clean, fast, footnoted.",
        "purpose": "Each v1 is reviewed against the falsifiable hypothesis, the metric, the baseline, the kill date. The review is the contract enforcer. The review is 60 minutes, no exceptions. The review ends with a ship-it / kill-it decision.",
        "agendaTemplate": [
            "v1 demo: the product team demos the v1 in 10 minutes.",
            "Falsifiable hypothesis: the PM restates the hypothesis, the metric, the lift, the CI.",
            "Cohort: the data team names the cohort, the sample size, the statistical power.",
            "Kill date: the PM names the kill date, the kill criteria, the kill decision.",
            "Data events: the engineer names the data events, the Mixpanel calls, the Segment calls.",
            "Brand: the designer names the brand fit, the design quality, the voice.",
            "Decision: ship-it or kill-it, with the metric, the lift, the CI, the cohort size."
        ]
    },
    {
        "name": "Experiment retrospective",
        "frequency": "biweekly",
        "cadence": "biweekly",
        "duration": "45 min",
        "attendees": ["product team", "growth team", "data team", "founder"],
        "formatMarkdown": "# Experiment retrospective\n\n**When:** Every other Friday, 15:00 GMT, at the kill date.\n**Where:** Studio main room (London), Zoom for remote.\n**Duration:** 45 minutes, no exceptions.\n**Attendees:** Product team, Growth team, Data team, Founder.\n\n## Format\n\n1. Experiment: name the experiment, the hypothesis, the metric, the cohort, the kill date.\n2. Result: name the lift, the CI, the p-value, the cohort size, the test duration.\n3. Decision: ship-it or kill-it, with the rationale, the next experiment, the next cohort.\n4. Learnings: what worked, what did not, what we ship differently next time.\n5. Next experiment: name the next hypothesis, the next metric, the next cohort, the next kill date.\n\n## Decision rule\n\nThe retro is footnoted. The retro is the source of truth for the studio's playbook. The retro is published on the studio wiki. The retro is the contract enforcer.",
        "purpose": "Each experiment is reviewed at the kill date. What worked. What did not. What we ship differently next time. The retro is footnoted. The retro is the source of truth for the studio's playbook.",
        "agendaTemplate": [
            "Experiment: name the experiment, the hypothesis, the metric, the cohort, the kill date.",
            "Result: name the lift, the CI, the p-value, the cohort size, the test duration.",
            "Decision: ship-it or kill-it, with the rationale, the next experiment, the next cohort.",
            "Learnings: what worked, what did not, what we ship differently next time.",
            "Next experiment: name the next hypothesis, the next metric, the next cohort, the next kill date."
        ]
    },
    {
        "name": "Studio all-hands",
        "frequency": "weekly",
        "cadence": "weekly",
        "duration": "60 min",
        "attendees": ["product team", "growth team", "brand team", "data team", "founder"],
        "formatMarkdown": "# Studio all-hands\n\n**When:** Every Monday, 11:00 GMT.\n**Where:** Studio main room (London), Zoom for remote.\n**Duration:** 60 minutes, no exceptions.\n**Attendees:** Product team, Growth team, Brand team, Data team, Founder.\n\n## Format\n\n1. v1 updates: each product team demos the v1 in 5 minutes.\n2. Experiment updates: each growth team names the experiment, the lift, the kill date.\n3. Brand updates: the brand team names the design decision, the brand constraint, the next campaign.\n4. Data updates: the data team names the cohort, the sample size, the statistical power.\n5. Hiring updates: the founder names the open roles, the hiring bar, the next hire.\n6. Funding updates: the founder names the runway, the next round, the next milestone.\n7. Open questions: any team member can ask, any team member can answer.\n\n## Decision rule\n\nThe all-hands is the studio's rhythm. The all-hands is on Zoom. The all-hands is recorded. The all-hands minutes are on the studio wiki.",
        "purpose": "The studio's weekly cadence. The v1 reviews, the experiment retros, the brand updates, the hiring updates, the funding updates, the open questions. The all-hands is the studio's rhythm. The all-hands is on Zoom. The all-hands is recorded.",
        "agendaTemplate": [
            "v1 updates: each product team demos the v1 in 5 minutes.",
            "Experiment updates: each growth team names the experiment, the lift, the kill date.",
            "Brand updates: the brand team names the design decision, the brand constraint, the next campaign.",
            "Data updates: the data team names the cohort, the sample size, the statistical power.",
            "Hiring updates: the founder names the open roles, the hiring bar, the next hire.",
            "Funding updates: the founder names the runway, the next round, the next milestone.",
            "Open questions: any team member can ask, any team member can answer."
        ]
    },
    {
        "name": "Brand critique",
        "frequency": "weekly",
        "cadence": "weekly",
        "duration": "45 min",
        "attendees": ["brand team", "product team", "founder"],
        "formatMarkdown": "# Brand critique\n\n**When:** Every Thursday, 14:00 GMT.\n**Where:** Studio main room (London), Zoom for remote.\n**Duration:** 45 minutes, no exceptions.\n**Attendees:** Brand team, Product team, Founder.\n\n## Format\n\n1. v1 critique: each v1 is reviewed against the brand guidelines, the design system, the voice.\n2. Email critique: each email is reviewed against the voice, the subject line, the CTA.\n3. Page critique: each page is reviewed against the design system, the CTA, the LCP.\n4. Decision: ship-it or kill-it, with the rationale, the next iteration, the next design.\n\n## Decision rule\n\nThe critique is direct, sharp, on-brand. The critique is the brand's contract enforcer. The critique ends with a ship-it / kill-it decision.",
        "purpose": "The brand team critiques the week's v1, experiments, emails, and pages. The critique is direct, sharp, on-brand. The critique is the brand's contract enforcer. The critique is 45 minutes, no exceptions.",
        "agendaTemplate": [
            "v1 critique: each v1 is reviewed against the brand guidelines, the design system, the voice.",
            "Email critique: each email is reviewed against the voice, the subject line, the CTA.",
            "Page critique: each page is reviewed against the design system, the CTA, the LCP.",
            "Decision: ship-it or kill-it, with the rationale, the next iteration, the next design."
        ]
    }
]
with open(os.path.join(ROOT, 'sprint-ceremonies.json'), 'w', encoding='utf-8') as f:
    json.dump(ceremonies, f, indent=2, ensure_ascii=False)

# 7. performance-metrics.json
metrics = [
    {
        "name": "Activation rate",
        "definition": "The percentage of new signups who complete the activation event within 7 days of signup. The activation event is the first meaningful action (the first email open for newsletters, the first episode play for podcasts, the first page view for mobile apps).",
        "target": "≥ 40% within 90 days of launch",
        "measurementFrequency": "weekly"
    },
    {
        "name": "Retention curve (week 4)",
        "definition": "The percentage of new signups who are still active at week 4. Active is defined as at least 1 meaningful event in week 4 (an email open, a page view, a podcast play).",
        "target": "≥ 60% at week 4",
        "measurementFrequency": "weekly"
    },
    {
        "name": "LTV / CAC ratio",
        "definition": "The customer lifetime value divided by the customer acquisition cost. LTV is calculated as the 12-month cumulative revenue per signup. CAC is calculated as the 12-month rolling marketing spend divided by the 12-month rolling new signups.",
        "target": "≥ 3x healthy, ≥ 1x floor",
        "measurementFrequency": "monthly"
    },
    {
        "name": "North Star metric (weekly active subscribers)",
        "definition": "The number of weekly active subscribers, defined as a unique signup who has at least 1 meaningful event in the past 7 days. The North Star is the studio's growth metric.",
        "target": "10K within 6 months of launch, 100K within 12 months",
        "measurementFrequency": "weekly"
    },
    {
        "name": "Experiment velocity",
        "definition": "The number of A/B tests run per quarter, with the lift, the CI, the cohort size, the kill date, the decision. The experiment velocity is the studio's learning velocity.",
        "target": "≥ 12 experiments per quarter, with ≥ 80% statistical power",
        "measurementFrequency": "quarterly"
    },
    {
        "name": "Web Vitals (LCP, CLS, TTI)",
        "definition": "The Largest Contentful Paint, the Cumulative Layout Shift, and the Time to Interactive, measured via Lighthouse and Vercel Analytics. The Web Vitals are the studio's performance metric.",
        "target": "LCP < 2.5s, CLS < 0.1, TTI < 3.8s",
        "measurementFrequency": "weekly"
    }
]
with open(os.path.join(ROOT, 'performance-metrics.json'), 'w', encoding='utf-8') as f:
    json.dump(metrics, f, indent=2, ensure_ascii=False)

print('pulse-media: 7 base files written')
