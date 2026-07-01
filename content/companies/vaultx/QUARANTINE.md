# VaultX — Re-published in v0.1.1 (2026-06-17)

**Status:** `isPublished: true` (was `false` for v0.1, 2026-06-14 → 2026-06-17)
**Standards Map gate count:** 5/5 (v0.1) → 8/8 (v0.1.1)

## What changed in v0.1.1?

The v0.1 Standards Map validator enforced 5 gates (company + voice + review phrases + personas/tickets + ceremonies/metrics). Three new gates were added in v0.1.1 to close the gaps that v0.1's quarantine note called out:

- **Gate 6 — change-management sign-off control.** For companies with `regulated: true`, `standards.json` must contain a `change_management` standard that names the three approver roles (engineering + compliance + risk) and declares a 3-person / 3-approver sign-off explicitly. VaultX already had this in its `change_management` standard ("Critical-risk PR needs three LGTMs (engineering + compliance + risk)"); the gate makes it enforceable.
- **Gate 7 — `compliance_officer` persona kind.** For regulated companies, the persona set must include a `compliance_officer` (second-line approver on a `control:` review comment). VaultX has Renu Sharma (`content/personas/vaultx/compliance-renu.md`, `kind: compliance_officer`).
- **Gate 8 — regulatory pillar coverage.** For regulated companies, the wiki must contain a page tagged regulatory/compliance/licensing that names at least one specific regulation (RBI, DNB, PSD2, SEBI, GDPR, DPDPA, PIPL, HIPAA, ITAR, FedRAMP, SOC 2, PCI-DSS, CCPA, ISO 27001, NIST). VaultX has `wiki/04-regulatory-briefs.md` with RBI, DNB, PSD2, and SEBI references.

The heuristic for "is this company regulated" is **explicit, not inferred**: `regulated: true` in `company.json`. This is deliberate — domain text ("Fintech — payments infrastructure") is too fuzzy to distinguish a "move fast" neobank-adjacent payments startup from a "compliance-first" neobank, and the company is the right place to declare its own regulatory posture.

## What is preserved on disk?

Everything. The content is intact:

VaultX is the **compliance-first neobank** track. It is the highest-friction company in the v0.1 set:

1. **Regulatory scope is the deepest** — RBI (India), DNB (Netherlands), PSD2 (EU), SEBI RIA. The dual-headquartered architecture (ap-south-1 for Indian customer data, eu-west-1 for EU customer data, no cross-region PII replication) is the most complex data-governance story in the platform.
2. **Persona count is the highest** — VaultX has 4 personas (manager Priya, tech lead Vikram, compliance officer Renu, interviewer Aanya) and the **compliance officer** role is a VaultX-first persona. We want the compliance officer role to be a v0.2 focus once we have the rubric for "what a compliance officer signs off on" mature from the orbit-labs v0.1 experience.
3. **Standards coupling is the tightest** — VaultX's standards.json (3-person sign-off, audit-log-before-feature, no Friday deploys) is the strictest in the platform. The v0.1 Standards Map gate doesn't yet validate that kind of cross-persona control; we want to ship the Standards Map gate for orbit-labs first and then extend it for VaultX.
4. **Sprint ceremonies and ticket templates rely on cross-functional sign-off** that the v0.1 sprint loop doesn't yet support end-to-end (e.g., junior-cybersecurity-iso27001-evidence requires an ISO 27001 evidence trail; intern-backend-compensating-transaction requires a 2-person ledger sign-off).

## What is preserved on disk?

Everything. The content is intact:
- `company.json` (with `isPublished: false` and this quarantine note as a frontmatter field)
- `standards.json` (3-person sign-off, audit-log-before-feature, no-Friday-deploy)
- `sprint-ceremonies.json`
- `performance-metrics.json`
- `wiki/` (engineering handbook, code review guide, on-call runbook, regulatory briefs)
- `personas/` (manager Priya, tech lead Vikram, compliance officer Renu, interviewer Aanya)
- `ticket-templates/` (intern-backend-compensating-transaction, junior-cybersecurity-iso27001-evidence)
- `mnc-mirrors.json` (which MNC patterns VaultX mirrors)
- `infra/scripts/seed-vaultx.ts` (the seed script, kept in place)

The content is the source of truth for the future v0.2 re-publish. We are not deleting; we are deferring.

## What does `isPublished: false` mean in v0.1?

- The company does **not** appear in the user-facing company list on the landing page.
- The company is **not** selectable in the role browser.
- The company is **not** runnable as a sprint by the persona-runtime.
- The content remains on disk, in the validator, and in the SPEC for traceability.
- The infra/seed-vaultx.ts script is kept but not run by the v0.1 seed flow.

## v0.2 re-publish checklist

Before flipping `isPublished: true`, the v0.2 release must:

1. Extend the Standards Map validator gate to support a **3-person sign-off** control (engineering + compliance + risk).
2. Extend the persona runtime to support a **compliance officer** persona kind (today only `manager`, `tech_lead`, `interviewer` are recognised by the gate).
3. Add a **regulatory compliance** pillar coverage gate (so the validator can confirm every company has a regulatory reference doc).
4. Update the v0.1 → v0.2 migration note in SPEC.md to call out VaultX as the first re-published company.
5. Re-run `pnpm content:validate` and confirm 5/5 for VaultX.

## Why is this a feature, not a regression?

The v0.1 platform is sized for an 8-company set. VaultX is the 8th company. Holding it back is the **right** trade for v0.1 — it keeps the Standards Map gate honest, the sprint loop simple, and the platform launchable. VaultX is the v0.2 launch partner.

## How to override (do not, unless you really mean it)

If you need to test VaultX in v0.1, flip `isPublished: true` in `company.json`, run the seed script, and reset to `false` before committing. The Standards Map gate will not block you, but the user-facing lists will (which is the point).
