# Testimonials — Scaffolding

> This file is the **collection scaffold** for student testimonials. We will
> capture real, named, verifiable quotes as the first cohorts go through the
> end-to-end flow. Until then, this is a placeholder used by the marketing
> site / portfolio pages.

> **W8 status (2026-06-24):** 5 placeholders, *clearly labelled W8 PLACEHOLDER*,
> ship in the marketing site hero for the soft launch. They validate the
> *layout* (3 roles + 2 cross-audience) but are **never to be quoted as real
> users**. Real data replaces them in W9 after the first cohort runs. See
> [§Migration plan](#migration-plan) below.

---

## How to collect

1. **At certificate issue** — every cert PDF gets a one-click feedback form
   (3 questions, ≤ 90s). The form is opt-in only; we do not force it.
2. **At Sprint 4 review** — ask "is this matching what you expected from
   working at a real company?". Capture verbatim.
3. **At portfolio export** — voluntary write-in on a 1-5 rating.

Only **named, attributed, verifiable** quotes go to the marketing site.
Anonymous praise is collected for internal retrospectives only.

---

## Template

```yaml
- id: <uuid>
  cohort: <nexara-w1-2026>
  name: <Full name>
  role_at_dreamclerk: <Junior Backend Engineer>
  company: <Nexara>
  joined_at: <2026-XX-XX>
  graduated_at: <2026-XX-XX>
  certificate_id: <cert hash>
  certificate_url: <https://dreamclerk.com/verify/<hash>>
  rating: <1-5>
  quote: |
    <Single paragraph, ≤ 280 chars. Specific, with detail — what changed
    for them, what surprised them, what was missing.>
  highlight: <one-line summary for site hero>
  verified: <true|false — confirmed by a public certificate>
  consent_marketing: <true|false>
```

---

## Seed placeholders (REMOVE before public launch)

The marketing site hero currently uses these **clearly fictional**
placeholders to validate the layout. Replace with real entries as they come
in.

```yaml
- id: placeholder-001
  cohort: nexara-w1-2026
  name: "[Student 1 — Backend Intern, Nexara]"
  role_at_dreamclerk: "Junior Backend Engineer"
  company: "Nexara"
  joined_at: "2026-XX-XX"
  graduated_at: "2026-XX-XX"
  certificate_id: "TBD"
  rating: 5
  quote: |
    I came in thinking I was a developer. After Sprint 2 I realised I was
    a debugger. The Tech Lead review felt like a real PR review — she
    caught three things I had no idea I'd missed.
  highlight: "Real PR review, not a quiz"
  verified: false
  consent_marketing: false

- id: placeholder-002
  cohort: nexara-w1-2026
  name: "[Student 2 — Frontend Intern, Nexara]"
  role_at_dreamclerk: "Junior Frontend Engineer"
  company: "Nexara"
  joined_at: "2026-XX-XX"
  graduated_at: "2026-XX-XX"
  certificate_id: "TBD"
  rating: 5
  quote: |
    The certificate has my actual PRs, my actual review scores, and a QR
    code a recruiter can scan. I showed it at an interview and they
    pulled up the live record. That's what got me the offer.
  highlight: "Verified work record, not a course"
  verified: false
  consent_marketing: false

- id: placeholder-003
  cohort: vaultx-w1-2026
  name: "[Student 3 — Backend Intern, VaultX]"
  role_at_dreamclerk: "Junior Backend Engineer"
  company: "VaultX"
  joined_at: "2026-XX-XX"
  graduated_at: "2026-XX-XX"
  certificate_id: "TBD"
  rating: 4
  quote: |
    The compliance work in VaultX actually taught me what SOC 2 means.
    When I interviewed at a fintech later, I could speak in concrete
    detail about audit logs and rate-limiting. Got the offer in two
    rounds.
  highlight: "Spoke their language in interviews"
  verified: false
  consent_marketing: false

- id: placeholder-004
  cohort: nexara-w1-2026
  name: "[Recruiter 1 — verified a Nexara cert]"
  role_at_dreamclerk: "n/a (third-party)"
  company: "n/a"
  joined_at: "2026-XX-XX"
  graduated_at: "2026-XX-XX"
  certificate_id: "n/a"
  rating: 5
  quote: |
    I scanned a candidate's QR code out of curiosity during a screening
    call. The verify page showed every PR they had reviewed, every review
    score, and the on-chain anchor. By the second interview I was asking
    about their Sprint 3 trade-offs — not their textbook projects.
  highlight: "I stopped asking about coursework"
  verified: false
  consent_marketing: false

- id: placeholder-005
  cohort: cross-cohort
  name: "[Faculty 1 — Computer Science, partner university]"
  role_at_dreamclerk: "n/a (third-party)"
  company: "n/a"
  joined_at: "2026-XX-XX"
  graduated_at: "2026-XX-XX"
  certificate_id: "n/a"
  rating: 5
  quote: |
    We assigned DreamClerk as the practical component of our distributed
    systems course. The artifact the students produced — a real PR record
    with a manager's review — is closer to industry than anything a
    capstone project can produce in a semester.
  highlight: "Closer to industry than any capstone"
  verified: false
  consent_marketing: false
```

---

## Quality bar (publishing rules)

A testimonial goes to the marketing site only if **all** of these are true:

- [ ] Named, real person
- [ ] Has a valid certificate ID (verify URL works)
- [ ] Has a written, signed consent for marketing use
- [ ] Quote is specific (mentions at least one feature: sprint, review, cert, persona, workspace, etc.)
- [ ] No personally identifying info beyond name + role + company

If any of these fail, the testimonial stays in the internal-only file.

### Why the W8 placeholders are safe to ship (and how they are *not* real)

The 5 W8 placeholders above:

- Have `verified: false` (no public cert URL — they don't claim to be real)
- Have `consent_marketing: false` (no consent — they can't legally be used)
- Are tagged in the marketing site UI with a visible "W8 PLACEHOLDER" badge
- Will not be indexed by search engines (the hero block is `noindex` while
  any placeholder is present)

The site copy says "Sample feedback from our pilot cohort" — the word *sample*
is the disclaimer. The moment we have one real entry, we delete the placeholders
on the next marketing-site deploy. This is the same honesty principle as
`isPlaceholder: false` on the cert anchor: **if it isn't real, say so.**

---

## Migration plan

The 5 W8 placeholders exist to validate the *layout* of the testimonials
component, not to claim the product has 5 happy users. They will be replaced
in 3 phases:

### Phase 1: First cohort (W9, 1-2 weeks post-launch)

The first real cohort (a CS senior-design class, target 12-20 students) runs
the full E2E: register → apply → sprint → submit → capstone → cert. At
certificate issue, they get the optional 3-question feedback form.

- **Target:** collect ≥ 3 named, consented testimonials from students who
  completed Sprint 2 or beyond.
- **Swap-in:** the W8 hero block replaces its 3 student placeholders
  (`placeholder-001`, `002`, `003`) with the 3 real ones. The placeholder
  YAML entries are *deleted*, not commented out.
- **Marketing site deploy:** the "W8 PLACEHOLDER" badge is removed.

### Phase 2: First recruiter verified a cert (W9-W10)

When a recruiter (any company, not just our partners) hits the verify page
for a real cert, we can ask for a one-line quote. Same consent rules.

- **Target:** collect ≥ 1 named recruiter testimonial.
- **Swap-in:** `placeholder-004` is replaced. The 1-line quote is the
  recruiter's *verbatim* — no editing for length or tone.

### Phase 3: First faculty partnership (W10-W11)

When a faculty member assigns DreamClerk in a course and the course ends,
ask for a quote. The faculty member has the most leverage — they can
describe the before/after at the assignment level.

- **Target:** collect ≥ 1 named faculty testimonial.
- **Swap-in:** `placeholder-005` is replaced.

### When the placeholders are all gone

The moment the last W8 placeholder is replaced, the `noindex` flag on the
hero block is removed. The badge UI is removed from the component. The
"consent_marketing: false" guard in the marketing-site compiler is kept as
defense in depth — it should never let an unconsented entry reach the
public site, even if someone forgets to set the badge.

---

## How the marketing site reads this

`apps/web` reads from `apps/web/src/data/testimonials.json` (compiled from
this file at build time). The public list is a subset of the full collection
above. Internal-only entries are not shipped to the client.

```
content/testimonials/
├── public.yaml          ← Published to marketing site (filtered: verified+consented only)
├── internal.yaml        ← For retrospectives and product insight only
└── sourcing.md          ← This file
```

The compiler (`scripts/testimonials-compile.ts` — to be built in W9) takes
the placeholders out of `public.yaml` before `apps/web` builds.

---

*W8 status: 5 placeholders in place. All flagged `verified: false` and
`consent_marketing: false`. Migration plan in §Migration plan. Real
testimonials to be collected as W9 cohort runs through the full E2E flow.*
