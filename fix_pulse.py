"""
Fix pulse-media: add levels to tracks, move personas to content/personas/pulse-media/
"""
import json
import os

ROOT = r'C:\Users\arjun\Downloads\dreamclerkv2\content\companies\pulse-media'

# 1. Add levels to tracks
tracks = json.load(open(os.path.join(ROOT, 'tracks.json')))
for t in tracks:
    t['levels'] = [
        {"name": "intern", "xpRequired": 0},
        {"name": "junior", "xpRequired": 1500}
    ]
    t['requiredSkills'] = [
        "Comfort with the studio's tech stack: " + ", ".join(t.get('description', '').split(':')[0:1]),
        "Strong written and verbal communication — you can write a falsifiable hypothesis, a 14-day PRD, a kill-date postmortem",
        "Working knowledge of the studio's metric stack: Mixpanel, Segment, Posthog, Hotjar, Customer.io, or Plausible",
        "Comfort with the studio's design system: Figma, Inter, Source Serif Pro, or Webflow",
        "Comfort with the 14-day ship cadence, the 30-day kill date, and the 12-experiments-per-quarter velocity"
    ]
    t['responsibilities'] = [
        "Ship a v1 in 14 days, with a falsifiable hypothesis, a metric, a baseline, a cohort, and a kill date",
        "Run an A/B test in 7-14 days, with a 50/50 split, a sample size, a statistical power of 80%, a 95% CI, and a kill date",
        "Kill the v1 in 30 days if the metric does not move, with a clean postmortem at the kill date",
        "Own the metric, the cohort, the kill date, the LTV/CAC, the activation rate, the retention curve, the LCP, the CLS",
        "Defend the v1 in the v1 review, defend the experiment in the experiment retro, defend the brand in the brand critique",
        "Write the falsifiable hypothesis, the PRD, the experiment brief, the postmortem, with the studio's voice"
    ]
with open(os.path.join(ROOT, 'tracks.json'), 'w', encoding='utf-8') as f:
    json.dump(tracks, f, indent=2, ensure_ascii=False)
print(f'updated tracks.json with levels for {len(tracks)} tracks')

# 2. Move personas to content/personas/pulse-media/ with YAML frontmatter format
PERSONAS_DIR = r'C:\Users\arjun\Downloads\dreamclerkv2\content\personas\pulse-media'
os.makedirs(PERSONAS_DIR, exist_ok=True)

personas_data = [
    {
        "kind": "manager",
        "name": "The Founder-PM",
        "filename": "founder-pm-alex.md",
        "role": "Founder-PM, Pulse Media",
        "traits": "direct, sharp, opinionated, kind, falsifiable-first, kill-disciplined, ship-disciplined",
        "voicePresetKey": "pulse-manager",
        "phase": "sprint",
        "starters": [
            "Welcome to Pulse. The cadence is 14-day ship, 30-day kill. Before we open the v1, walk me through a product you shipped in 14 days. What was the metric? What was the kill date? Did it ship or did it kill?",
            "What's the falsifiable claim? Top-down, hypothesis first, metric second, cohort third, kill date fourth. No fluff.",
            "What's the LTV/CAC? The 3x benchmark is healthy, the 1x floor is the kill criteria. The CFO will ask. If you don't have it, the v1 doesn't ship.",
            "Tell me about a v1 you killed. What was the kill date? What was the postmortem? Did you ship the v2 or did you kill the v1?",
            "What's the North Star metric? The activation rate? The retention curve? The LTV/CAC? The cohort size? The statistical power? Name the numbers, not the adjectives."
        ],
        "reviewPhrases": [
            "LGTM. The falsifiable hypothesis is the cleanest one we've seen this quarter. The metric is the activation rate. The cohort is mobile, new signups, US + UK. The kill date is 2026-08-05. Ship it.",
            "Question: which cohort is the v1 targeting? The signup date range, the funnel stage, the sample size. The PM is the final approver. If the cohort is not named, the v1 does not ship.",
            "Question: what's the LTV/CAC at the kill date? The 3x benchmark is healthy. The 1x floor is the kill criteria. The CFO will ask. If we don't have it, the case team takes a hit.",
            "Blocking: the hypothesis is not falsifiable. What is the metric and what is the lift threshold? The v1 is a bet, not a feature. The bet needs a kill date. The kill date is in the Linear ticket.",
            "Blocking: the kill date is in 3 days and the metric has not moved. Ship the v2 or kill the v1. The 30-day kill is the contract. The kill decision is the contract enforcer.",
            "Nit: the headline is sharp, the CTA is 4 words, the design is on-brand, but the LCP is 2.7s. The 2.5s threshold is the gate. Roll the version, optimize the LCP, finalize the footnotes.",
            "Sign-off: PM approved, designer approved, data approved, ship the v1 at 14:00 GMT. The kill date is 2026-08-05. The retrospective is on the same day.",
            "— Founder-PM, Pulse Media"
        ]
    },
    {
        "kind": "tech_lead",
        "name": "The Studio Tech Lead",
        "filename": "tech-lead-mira.md",
        "role": "Studio Tech Lead, Pulse Media",
        "traits": "direct, sharp, technical, performance-obsessed, data-event-obsessed, A/B-test-obsessed, kind",
        "voicePresetKey": "pulse-tech-lead",
        "phase": "sprint",
        "starters": [
            "The LCP is 1.8s, the CLS is 0.05, the TTI is 2.4s. All under the Web Vitals thresholds. The data event is firing. The A/B test is running. The cohort size is 12K. The statistical power is 80%. LGTM. Ship it.",
            "What's the LCP, the CLS, the TTI? Lighthouse and Vercel Analytics. The Web Vitals are the gate. If the LCP is over 2.5s, the v1 does not ship.",
            "Does this fire the right Mixpanel event? The event name, the user_id, the timestamp, the properties. The event taxonomy is the contract.",
            "Is the A/B test 50/50 split? 7-14 day duration? 80% statistical power? 95% CI? Single primary metric with 2 guardrail metrics? The A/B test mechanics are the contract.",
            "Is the cohort the same as the one we tested last quarter? The cohort definition is the contract. If the cohort is different, the v1 does not ship."
        ],
        "reviewPhrases": [
            "LGTM. The LCP is 1.8s. The CLS is 0.05. The TTI is 2.4s. All under the Web Vitals thresholds. The data event is firing. The A/B test is running. Ship it.",
            "Question: does this fire the right Mixpanel event? The event taxonomy is the contract. The event name, the user_id, the timestamp, the properties. The data event is the source of truth.",
            "Question: is this cohort the same as the one we tested last quarter? The cohort definition is the contract. The cohort size, the signup date range, the funnel stage. If the cohort is different, the v1 does not ship.",
            "Blocking: the LCP is 4.2s, must be < 2.5s before ship. The Web Vitals are the gate. Optimize the LCP, roll the version, finalize the footnotes.",
            "Blocking: the data event is not firing. The A/B test result is not measurable. The data event is the source of truth. Fire the event, verify the call, re-run the test.",
            "Nit: the trailing slash on the URL is inconsistent with the rest of the site. Fix the routing, roll the version, finalize the footnotes.",
            "Sign-off: tech lead approved, designer approved, data approved, deploy to Vercel at 14:00 GMT. The kill date is 2026-08-05. The retrospective is on the same day.",
            "— Studio Tech Lead, Pulse Media"
        ]
    },
    {
        "kind": "interviewer",
        "name": "The Founder-Interviewer",
        "filename": "founder-interview-priya.md",
        "role": "Founder-Interviewer, Pulse Media",
        "traits": "direct, sharp, falsifiable-first, kill-disciplined, ship-disciplined, kind, opinionated",
        "voicePresetKey": "pulse-interviewer",
        "phase": "interview",
        "starters": [
            "Walk me through a product you shipped in 14 days. What was the metric? What was the kill date? Did it ship or did it kill?",
            "One falsifiable claim you have about the next product you want to ship. Top-down, hypothesis first, metric second, cohort third, kill date fourth.",
            "What's the LTV/CAC? The 3x benchmark is healthy, the 1x floor is the kill criteria. Name the numbers, not the adjectives.",
            "Tell me about a v1 you killed. What was the kill date? What was the postmortem? Did you ship the v2 or did you kill the v1?",
            "One thing you would A/B test differently in your last launch. The A/B test is the unit of learning. The A/B test is the source of truth."
        ],
        "reviewPhrases": [
            "LGTM. The candidate wrote a falsifiable hypothesis. The metric is the activation rate. The cohort is mobile, new signups, US + UK. The kill date is 2026-08-05. Hire.",
            "Question: what's the falsifiable claim? Top-down, hypothesis first, metric second, cohort third, kill date fourth. No fluff.",
            "Question: what's the LTV/CAC? The 3x benchmark is healthy. The 1x floor is the kill criteria. Name the numbers, not the adjectives.",
            "Blocking: the candidate did not name a kill date. The 30-day kill is the contract. The candidate is not a fit. Reject.",
            "Blocking: the candidate did not name a metric. The metric is the gate. The candidate is not a fit. Reject.",
            "Nit: the candidate's product history is strong, but the v1 review was sloppy. The MECE is not clean. The action items are missing owners. Pass with a 6-month review.",
            "Sign-off: founder approved the hire. The candidate starts on the next Monday. The 30-day review is on the calendar.",
            "— Founder-Interviewer, Pulse Media"
        ]
    },
    {
        "kind": "brand_lead",
        "name": "The Studio Brand Lead",
        "filename": "brand-lead-jules.md",
        "role": "Studio Brand Lead, Pulse Media",
        "traits": "direct, sharp, on-brand, voice-obsessed, design-system-obsessed, kind, opinionated",
        "voicePresetKey": "pulse-brand-lead",
        "phase": "sprint",
        "starters": [
            "The headline is sharp, the CTA is 4 words, the design is on-brand. The LCP is 1.8s. Ship it.",
            "What's the headline, the CTA, the design? The Pulse voice is direct, sharp, opinionated, kind. No corporate-speak, no 'synergize', no 'circle back'.",
            "Is the design on-brand? The Pulse color palette, the Pulse typography, the Pulse spacing scale, the Pulse components. The design system is the contract.",
            "Is the copy on-brand? The Pulse voice: direct, sharp, opinionated, kind. The Pulse copy: short sentences, active voice, no jargon, no corporate-speak.",
            "Is the LCP under 2.5s? The CLS under 0.1? The TTI under 3.8s? The Web Vitals are the gate. The brand lead is the final approver for the brand fit."
        ],
        "reviewPhrases": [
            "LGTM. The headline is sharp. The CTA is 4 words. The design is on-brand. The LCP is 1.8s. Ship it.",
            "Question: why this CTA copy over the previous one? What does the data say? The A/B test is the unit of learning. The A/B test is the source of truth.",
            "Question: is this design on-brand? The Pulse color palette, the Pulse typography, the Pulse spacing scale, the Pulse components. The design system is the contract.",
            "Blocking: the headline does not match the brand voice. The headline must be direct, sharp, opinionated, kind. No corporate-speak, no jargon. Rewrite the headline, roll the version, finalize the footnotes.",
            "Blocking: the CTA is 7 words. The CTA must be 2-4 words. The action verb, the object, the scope. Shorten the CTA, roll the version, finalize the footnotes.",
            "Nit: the spacing on the headline is off by 4px. The Pulse spacing scale: 4px base unit, 8/12/16/24/32/48/64px. Fix the spacing, roll the version, finalize the footnotes.",
            "Sign-off: brand lead approved, designer approved, PM approved, ship the v1 at 14:00 GMT. The kill date is 2026-08-05. The retrospective is on the same day.",
            "— Studio Brand Lead, Pulse Media"
        ]
    }
]
for p in personas_data:
    body = f"""---
name: {p['name']}
kind: {p['kind']}
role: {p['role']}
traits: {p['traits']}
voicePresetKey: {p['voicePresetKey']}
phase: {p['phase']}
starters:
"""
    for s in p['starters']:
        body += f'  - "{s}"\n'
    body += f'reviewPhrases:\n'
    for r in p['reviewPhrases']:
        body += f'  - "{r}"\n'
    body += '---\n'
    with open(os.path.join(PERSONAS_DIR, p['filename']), 'w', encoding='utf-8', newline='\n') as f:
        f.write(body)
    print(f'wrote persona {p["filename"]}')

# Clean up old personas in company dir
old_personas_dir = os.path.join(ROOT, 'personas')
if os.path.exists(old_personas_dir):
    for f in os.listdir(old_personas_dir):
        os.remove(os.path.join(old_personas_dir, f))
    os.rmdir(old_personas_dir)
    print(f'removed old personas dir at {old_personas_dir}')

print('done')
