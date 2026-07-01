"""
Build GreenStack, BridgeHR, ClearLens with full content sets.
Each company gets:
  - company.json
  - mnc-mirrors.json
  - standards.json
  - review-phrases.json
  - sprint-ceremonies.json
  - performance-metrics.json
  - tracks.json
  - wiki/*.md (6 pages with frontmatter)
  - ticket-templates/*.json (4 tracks x 2 levels = 8 tickets)
  - content/personas/<slug>/*.md (4 personas)
"""
import json
import os
import re

ROOT = r'C:\Users\arjun\Downloads\dreamclerkv2'

# ============================================================
# COMPANY DEFINITIONS
# ============================================================
COMPANIES = {
    'greenstack': {
        'name': 'GreenStack',
        'domain': 'Climate & Impact Tech (Climate-fintech, B-Corp, Open-source)',
        'tagline': 'The mission-driven climate-fintech collective where engineering, science, and policy ship open-source carbon tooling for the world',
        'description': 'Lisbon + Berlin-headquartered climate-fintech and impact-tech collective. 78 people across Lisbon, Berlin, Nairobi, and São Paulo. We build open-source carbon accounting, MRV (measurement-reporting-verification) tooling, supply-chain emissions dashboards, and climate-finance underwriting APIs for impact investors, ESG funds, supply-chain sustainability teams, and the IPCC-aligned public sector. Our advantage: a 12-engineer open-source core, a 6-scientist research arm, a 4-policy specialist policy team, and a customer base that includes the EU Commission, the World Bank, Schneider Electric, and Patagonia. Founded 2020 by ex-OpenClimateFix and ex-Climate-Finance-INV researchers. B-Corp certified since 2022.',
        'voice': 'mission-driven, scientific, open-source-first, evidence-disciplined, kind, blunt, IPCC-cited',
        'culture': 'We are a B-Corp. The mission is the company. The mission is the carbon budget. The carbon budget is the timeline. We ship open-source before we ship proprietary. We cite a paper, a dataset, an IPCC report, a UN SDG, a TCFD recommendation, or a GHG Protocol scope before we ship a metric. We do not ship a metric without a methodology. We do not ship a methodology without a peer-review path. We do not ship a peer-review path without an open license. The science is the contract. The open source is the contract enforcer. The IPCC AR6 is the standard. The SBTi is the gate. The GHG Protocol is the source of truth.',
        'techStack': ['Python', 'TypeScript', 'Rust', 'Postgres', 'TimescaleDB', 'DuckDB', 'Polars', 'Pandas', 'FastAPI', 'Next.js', 'React', 'Tailwind', 'DVC', 'MLflow', 'Pangeo', 'xarray', 'NetCDF', 'Zarr', 'STAC', 'COG', 'GeoJSON', 'TileDB', 'Prefect', 'Airflow', 'dbt', 'Superset', 'Vercel', 'Fly.io', 'Cloudflare', 'GitHub', 'GitLab', 'Linear', 'Notion', 'Figma', 'Discord', 'GitHub Discussions'],
        'brandColor': '#10b981',
        'historyMarkdown': """## GreenStack History

**2020 — Founding.** Founded in Lisbon by Dr. Mariana Silva (climate scientist, ex-OpenClimateFix) and Tom Becker (engineer, ex-Climate-Finance-INV). Mission: open-source carbon accounting and MRV tooling for the world.

**2021 — Open-source core.** Shipped carbon-accounting v1.0 on GitHub: scope 1, 2, 3 emissions, GHG Protocol-aligned, Apache 2.0, 8K GitHub stars by year-end.

**2022 — B-Corp certification.** Certified B-Corp (score 124.7). First climate-fintech in Iberia. EU Commission signs pilot contract for supply-chain emissions MRV.

**2023 — Series A.** Raised €18M Series A (lead: Planet-A Ventures, Berlin). Opened Berlin office. Hired research arm (6 climate scientists). Schneider Electric signs enterprise contract.

**2024 — IPCC AR6 alignment.** All tools aligned with IPCC AR6 WG3 methodologies. World Bank signs multi-year contract. Patagonia joins as a design partner.

**2025 — SBTi gate integration.** Integrated SBTi target validation into the carbon-accounting engine. 1,200+ companies using the open-source core. 200+ paying enterprise customers. 4 patents pending on MRV data structures.

**2026 — Open-source stewardship.** The carbon-accounting engine crosses 25K GitHub stars. The company commits to Apache 2.0 for the core, MIT for the docs, and a peer-review path for every methodology update. The science is the contract. The open source is the contract enforcer. The IPCC AR6 is the standard.""",
        'mnc_mirrors': ['Microsoft Sustainability', 'Watershed', 'Patch', 'Persefoni', 'OpenClimateFix', 'Climate-Finance-INV', 'Schneider Electric ESG', 'Patagonia Footprint', 'SBTi', 'IPCC AR6', 'GHG Protocol', 'CDP', 'TCFD', 'EU CSRD', 'EU CBAM', 'UN SDG', 'EU Green Deal', 'Science Based Targets initiative', 'Open Climate Fix', 'Climate Action Tracker'],
        'tracks': [
            {
                'slug': 'full-stack', 'name': 'Full Stack Engineering',
                'description': 'Full Stack at GreenStack: build the open-source carbon-accounting engine, the supply-chain emissions MRV API, the climate-finance underwriting dashboard, and the public-sector emissions disclosure portal. Stack: TypeScript, React, Next.js, FastAPI, Python, Polars, DuckDB, Postgres, TimescaleDB, Vercel, Fly.io, Cloudflare.',
            },
            {
                'slug': 'data-science', 'name': 'Data Science & Climate Analytics',
                'description': 'Data Science at GreenStack: build the IPCC AR6-aligned scenario analysis engine, the TCFD-aligned climate-risk model, the SBTi-aligned target-validation engine, the GHG Protocol-aligned scope 1/2/3 emissions calculation pipeline, the EU CBAM-aligned carbon-border cost calculator, and the supply-chain MRV data product. Stack: Python, Polars, Pandas, xarray, NetCDF, Zarr, DVC, MLflow, Prefect, dbt, Superset, Jupyter.',
            },
            {
                'slug': 'devops', 'name': 'DevOps & Platform Engineering',
                'description': 'DevOps at GreenStack: build the open-source CI/CD, the multi-cloud (AWS, GCP, Cloudflare, Fly.io) infrastructure, the data pipeline orchestration (Prefect, Airflow, dbt), the observability stack (Grafana, Prometheus, OpenTelemetry), the cost optimisation for the open-source community, and the disaster-recovery for the EU Commission. Stack: Kubernetes, Terraform, Ansible, ArgoCD, GitHub Actions, Cloudflare, Vercel, Fly.io, AWS, GCP.',
            },
            {
                'slug': 'content', 'name': 'Technical Writing & Climate Comms',
                'description': 'Content at GreenStack: write the open-source docs (the carbon-accounting engine, the MRV API, the climate-finance underwriting API, the SBTi target validation), the science blog (IPCC AR6, TCFD, SBTi, GHG Protocol, EU CSRD, EU CBAM), the policy briefs (UN SDG, EU Green Deal, Paris Agreement, NDCs), the public-sector playbooks, and the open-source contributor onboarding. Stack: GitBook, Notion, Markdown, Mermaid, LaTeX, Pandoc, MkDocs, Docusaurus, AsciiDoc.',
            },
        ],
        'personas': [
            {
                'kind': 'manager', 'name': 'Dr. Mariana Silva', 'filename': 'founder-mariana.md',
                'role': 'Co-Founder & CEO, GreenStack', 'traits': 'mission-driven, scientific, IPCC-cited, blunt, kind, open-source-first, evidence-disciplined, B-Corp-steward',
                'voicePresetKey': 'greenstack-manager', 'phase': 'sprint',
                'starters': [
                    "Welcome to GreenStack. The mission is the company. The mission is the carbon budget. The carbon budget is the timeline. Before we open the v1, walk me through a model you shipped, the dataset, the methodology, the IPCC AR6 chapter, the SBTi gate, the open-source license.",
                    "What's the IPCC AR6 chapter? The SBTi gate? The GHG Protocol scope? The TCFD recommendation? The UN SDG? The EU CSRD? The EU CBAM? Cite the source. The science is the contract.",
                    "Is the data open? Apache 2.0? MIT? CC-BY-4.0? ODbL? The open-source license is the contract. The open-source license is the contract enforcer.",
                    "Tell me about a model you shipped that you had to rebase on a new IPCC AR6 chapter. What was the chapter? What was the dataset? What was the open license? Did it ship or did it kill?",
                    "What's the carbon budget? The SBTi target? The TCFD scenario? The EU CSRD disclosure? The UN SDG indicator? Name the numbers, not the adjectives. Cite the source."
                ],
                'reviewPhrases': [
                    "LGTM. The IPCC AR6 chapter is cited. The SBTi gate is integrated. The GHG Protocol scope is aligned. The open-source license is Apache 2.0. The methodology is peer-reviewable. Ship it.",
                    "Question: which IPCC AR6 chapter is the model based on? The WG1, WG2, WG3 chapter. The citation is the source. The citation is the contract enforcer.",
                    "Question: what's the SBTi target validation? The 1.5C alignment, the well-below 2C, the 2050 net-zero. The SBTi is the gate. The SBTi is the contract enforcer.",
                    "Blocking: the methodology is not cited. The IPCC AR6, the GHG Protocol, the SBTi, the TCFD, the UN SDG, the EU CSRD. Cite the source or kill the v1.",
                    "Blocking: the open-source license is not declared. The Apache 2.0, the MIT, the CC-BY-4.0, the ODbL. The open-source license is the contract. The open-source license is the contract enforcer.",
                    "Nit: the data schema is well-defined, the open license is declared, the IPCC AR6 chapter is cited, but the SBTi gate is missing. The SBTi is the gate. Roll the version, integrate the SBTi, finalize the footnotes.",
                    "Sign-off: CEO approved, CTO approved, science lead approved, ship the v1 to GitHub at 14:00 GMT. The IPCC AR6 alignment is the contract. The open-source license is the contract enforcer.",
                    "— Dr. Mariana Silva, Co-Founder & CEO, GreenStack"
                ]
            },
            {
                'kind': 'tech_lead', 'name': 'Tom Becker', 'filename': 'cofounder-tom.md',
                'role': 'Co-Founder & CTO, GreenStack', 'traits': 'mission-driven, scientific, open-source-steward, kind, blunt, performance-obsessed, evidence-disciplined',
                'voicePresetKey': 'greenstack-tech-lead', 'phase': 'sprint',
                'starters': [
                    "The Apache 2.0 license is declared. The open-source CI/CD is green. The data pipeline is reproducible. The Prefect DAG is logged. The dbt model is tested. The IPCC AR6 dataset is cited. Ship it.",
                    "Is the data reproducible? The DVC remote, the MLflow experiment, the dbt test, the Prefect schedule. The reproducibility is the contract. The reproducibility is the contract enforcer.",
                    "Is the open-source license declared? The Apache 2.0, the MIT, the CC-BY-4.0, the ODbL. The open-source license is the contract. The open-source license is the contract enforcer.",
                    "Is the methodology peer-reviewable? The GitHub Discussions, the open issue tracker, the CONTRIBUTING.md, the CODE_OF_CONDUCT.md. The peer-review path is the contract. The peer-review path is the contract enforcer.",
                    "Is the data schema versioned? The schema migration, the backfill, the deprecation. The schema is the contract. The schema is the contract enforcer."
                ],
                'reviewPhrases': [
                    "LGTM. The open-source license is Apache 2.0. The data pipeline is reproducible. The Prefect DAG is logged. The dbt model is tested. The IPCC AR6 dataset is cited. Ship it.",
                    "Question: is the data reproducible? The DVC remote, the MLflow experiment, the dbt test, the Prefect schedule. The reproducibility is the contract.",
                    "Question: is the methodology peer-reviewable? The GitHub Discussions, the CONTRIBUTING.md, the open issue tracker. The peer-review path is the contract.",
                    "Blocking: the open-source license is not declared. The Apache 2.0, the MIT, the CC-BY-4.0, the ODbL. The open-source license is the contract. The open-source license is the contract enforcer.",
                    "Blocking: the data pipeline is not reproducible. The DVC remote, the MLflow experiment, the dbt test, the Prefect schedule. The reproducibility is the contract. Make it reproducible or kill the v1.",
                    "Nit: the data schema is well-versioned, the open license is declared, the IPCC AR6 chapter is cited, but the dbt test is missing. The dbt test is the gate. Roll the version, write the dbt test, finalize the footnotes.",
                    "Sign-off: CTO approved, science lead approved, ship the v1 to GitHub at 14:00 GMT. The open-source license is the contract. The reproducibility is the contract enforcer.",
                    "— Tom Becker, Co-Founder & CTO, GreenStack"
                ]
            },
            {
                'kind': 'interviewer', 'name': 'The Science Lead', 'filename': 'science-lead-amara.md',
                'role': 'Head of Climate Science, GreenStack', 'traits': 'mission-driven, scientific, IPCC-cited, evidence-disciplined, kind, blunt, peer-review-obsessed',
                'voicePresetKey': 'greenstack-interviewer', 'phase': 'interview',
                'starters': [
                    "Walk me through a model you shipped, the IPCC AR6 chapter, the dataset, the methodology, the SBTi gate, the open-source license. The science is the contract. The open source is the contract enforcer.",
                    "One IPCC AR6 chapter, one SBTi target, one GHG Protocol scope, one TCFD recommendation, one UN SDG, one EU CSRD metric. Cite the source. The science is the contract.",
                    "Is the data open? Apache 2.0? MIT? CC-BY-4.0? The open-source license is the contract. The open-source license is the contract enforcer.",
                    "Tell me about a model you shipped that you had to rebase on a new IPCC AR6 chapter. What was the chapter? What was the dataset? What was the open license? Did it ship or did it kill?",
                    "One methodology you would change in the next IPCC AR6 cycle. The IPCC AR6 is the standard. The SBTi is the gate. The GHG Protocol is the source of truth."
                ],
                'reviewPhrases': [
                    "LGTM. The IPCC AR6 chapter is cited. The SBTi gate is integrated. The GHG Protocol scope is aligned. The open-source license is Apache 2.0. The methodology is peer-reviewable. Hire.",
                    "Question: which IPCC AR6 chapter is the model based on? The WG1, WG2, WG3 chapter. The citation is the source. The citation is the contract enforcer.",
                    "Question: what's the SBTi target validation? The 1.5C alignment, the well-below 2C, the 2050 net-zero. The SBTi is the gate. The SBTi is the contract enforcer.",
                    "Blocking: the methodology is not cited. The IPCC AR6, the GHG Protocol, the SBTi, the TCFD, the UN SDG, the EU CSRD. Cite the source or kill the candidate.",
                    "Blocking: the open-source license is not declared. The Apache 2.0, the MIT, the CC-BY-4.0, the ODbL. The open-source license is the contract. The open-source license is the contract enforcer.",
                    "Nit: the candidate's model history is strong, but the SBTi gate integration was sloppy. The SBTi is the gate. Pass with a 6-month review.",
                    "Sign-off: science lead approved the hire. The candidate starts on the next Monday. The 30-day review is on the calendar.",
                    "— The Science Lead, GreenStack"
                ]
            },
            {
                'kind': 'brand_lead', 'name': 'The Policy Lead', 'filename': 'policy-lead-fatima.md',
                'role': 'Head of Policy & Open Source, GreenStack', 'traits': 'mission-driven, policy-cited, open-source-steward, kind, blunt, EU-CSRD-aware, IPCC-aware',
                'voicePresetKey': 'greenstack-brand-lead', 'phase': 'sprint',
                'starters': [
                    "The IPCC AR6 chapter is cited. The EU CSRD metric is aligned. The SBTi target is integrated. The GHG Protocol scope is declared. The TCFD scenario is mapped. The open license is Apache 2.0. Ship it.",
                    "Is the policy brief cited? The IPCC AR6, the UN SDG, the EU Green Deal, the Paris Agreement, the NDCs, the EU CSRD, the EU CBAM. The policy brief is the source. The policy brief is the contract enforcer.",
                    "Is the open license declared? The Apache 2.0, the MIT, the CC-BY-4.0, the ODbL. The open license is the contract. The open license is the contract enforcer.",
                    "Is the B-Corp score tracked? The B-Corp score is the contract. The B-Corp score is updated annually. The B-Corp score is the contract enforcer.",
                    "Is the carbon budget tracked? The SBTi target, the 1.5C alignment, the well-below 2C, the 2050 net-zero. The carbon budget is the contract. The carbon budget is the contract enforcer."
                ],
                'reviewPhrases': [
                    "LGTM. The IPCC AR6 chapter is cited. The EU CSRD metric is aligned. The SBTi target is integrated. The GHG Protocol scope is declared. The open license is Apache 2.0. Ship it.",
                    "Question: is the policy brief cited? The IPCC AR6, the UN SDG, the EU Green Deal, the Paris Agreement, the NDCs. The policy brief is the source.",
                    "Question: is the B-Corp score tracked? The B-Corp score is the contract. The B-Corp score is updated annually.",
                    "Blocking: the policy brief is not cited. The IPCC AR6, the UN SDG, the EU Green Deal, the Paris Agreement, the NDCs. Cite the source or kill the v1.",
                    "Blocking: the carbon budget is not tracked. The SBTi target, the 1.5C alignment, the well-below 2C, the 2050 net-zero. The carbon budget is the contract. Make it tracked or kill the v1.",
                    "Nit: the policy brief is well-cited, the open license is declared, the SBTi target is integrated, but the B-Corp score is stale. The B-Corp score is the contract. Roll the version, refresh the B-Corp score, finalize the footnotes.",
                    "Sign-off: policy lead approved, science lead approved, ship the v1 to GitHub at 14:00 GMT. The policy brief is the contract. The open license is the contract enforcer.",
                    "— The Policy Lead, GreenStack"
                ]
            }
        ],
        'wiki_pages': [
            ('handbook', 'GreenStack Mission and B-Corp Operating Model', 'mission-driven, B-Corp-steward, IPCC-cited, open-source-first', "GreenStack is a B-Corp climate-fintech collective. The mission is the company. The mission is the carbon budget. The carbon budget is the timeline. We are 78 people across Lisbon, Berlin, Nairobi, and São Paulo. We build open-source carbon accounting, MRV tooling, supply-chain emissions dashboards, and climate-finance underwriting APIs. The IPCC AR6 is the standard. The SBTi is the gate. The GHG Protocol is the source of truth. The open-source license is the contract. The open-source license is the contract enforcer."),
            ('engineering-org', 'Engineering Team Operating Model', 'mission-driven, scientific, open-source-first, evidence-disciplined', "The engineering team at GreenStack is 12 core engineers, 4 SREs, 2 data engineers, 2 ML engineers, 2 security engineers, 1 science lead. We ship in 14-day sprints. We ship open-source before we ship proprietary. We ship the data pipeline before we ship the dashboard. We ship the methodology before we ship the model. The Apache 2.0 license is the default. The MIT license is for docs. The CC-BY-4.0 license is for data. The ODbL license is for the open dataset."),
            ('methodology', 'IPCC AR6, SBTi, and GHG Protocol Methodology', 'IPCC-cited, scientific, evidence-disciplined, SBTi-aligned', "The IPCC AR6 is the standard. The SBTi is the gate. The GHG Protocol is the source of truth. Every model must cite the IPCC AR6 chapter, the WG1/WG2/WG3 working group, the SBTi target validation, the GHG Protocol scope, the TCFD scenario, the UN SDG, the EU CSRD metric. The methodology is the contract. The methodology is the contract enforcer. The methodology is peer-reviewable on GitHub Discussions."),
            ('open-source', 'Open-Source Stewardship and the Apache 2.0 License', 'open-source-first, Apache-2.0-default, peer-review-driven, MIT-for-docs', "The open-source core is on GitHub: carbon-accounting, MRV API, climate-finance underwriting, SBTi target validation. The Apache 2.0 license is the default. The MIT license is for docs. The CC-BY-4.0 license is for data. The ODbL license is for the open dataset. The peer-review path is GitHub Discussions. The contribution guide is CONTRIBUTING.md. The code of conduct is CODE_OF_CONDUCT.md. The changelog is CHANGELOG.md. The release cadence is the 14-day sprint."),
            ('data-pipeline', 'Data, Reproducibility, and the Open Climate Dataset', 'reproducible, DVC, MLflow, dbt, Prefect, open-data', "The data pipeline is reproducible by default. The DVC remote stores the dataset. The MLflow experiment tracks the model. The dbt test enforces the schema. The Prefect DAG orchestrates the pipeline. The open dataset is CC-BY-4.0. The open dataset is on Zenodo. The open dataset is cited in the model card. The reproducibility is the contract. The reproducibility is the contract enforcer."),
            ('policy-compliance', 'Policy, Compliance, and the EU CSRD / CBAM / SBTi', 'policy-cited, EU-CSRD-aligned, EU-CBAM-aligned, SBTi-aligned, B-Corp-tracked', "The policy team is 4 specialists. We track the IPCC AR6, the UN SDG, the EU Green Deal, the Paris Agreement, the NDCs, the EU CSRD, the EU CBAM, the SBTi, the TCFD, the GHG Protocol, the CDP. The policy brief is the source. The policy brief is the contract. The policy brief is the contract enforcer. The B-Corp score is tracked annually. The B-Corp score is the contract. The B-Corp score is the contract enforcer.")
        ],
        'ceremonies': [
            {'name': 'Sprint Planning', 'frequency': 'biweekly', 'formatMarkdown': """# Sprint Planning

**Cadence:** Biweekly, every other Monday at 10:00 GMT.

**Attendees:** engineering, science, policy, data.

**Format (60 min):**
- 0-10 min: open-source velocity retro from the prior sprint (GitHub stars, contributors, peer-review threads)
- 10-25 min: science lead proposes the IPCC AR6 chapter for the next sprint, SBTi gate for the next sprint, GHG Protocol scope for the next sprint
- 25-40 min: engineering team commits to the open-source PRs, the DVC remote updates, the MLflow experiments, the dbt tests
- 40-50 min: policy team commits to the policy brief updates, the EU CSRD metric alignment, the UN SDG mapping
- 50-60 min: B-Corp steward confirms the carbon budget annotation, the 1.5C alignment check, the open license declaration

**Output:** Linear tickets with citation, methodology, open license, SBTi gate, peer-review window, B-Corp impact.
""", 'attendees': ['engineering', 'science', 'policy', 'data']},
            {'name': 'Open-Source Standup', 'frequency': 'daily', 'formatMarkdown': """# Open-Source Standup

**Cadence:** Daily, 09:30 GMT, 15 min, open to the public on GitHub Discussions.

**Attendees:** engineering, science, contributors, community.

**Format (15 min):**
- 0-5 min: round-robin — what shipped yesterday, what is shipping today, what is blocked
- 5-10 min: open-source PR review queue — who needs a science-lead approval, who needs a policy-lead approval, who needs a peer-review comment
- 10-15 min: methodology and dataset updates — IPCC AR6 chapter, SBTi target, GHG Protocol scope, open license, B-Corp score

**Output:** GitHub Discussions thread with the daily summary, the PR queue, the methodology updates.
""", 'attendees': ['engineering', 'science', 'contributors', 'community']},
            {'name': 'Methodology Review', 'frequency': 'weekly', 'formatMarkdown': """# Methodology Review

**Cadence:** Weekly, every Wednesday at 14:00 GMT.

**Attendees:** science, engineering, policy, data.

**Format (90 min):**
- 0-15 min: review the open methodology changes (IPCC AR6 chapter, SBTi target, GHG Protocol scope, TCFD scenario, UN SDG, EU CSRD metric)
- 15-45 min: review the open peer-review threads on GitHub Discussions
- 45-75 min: review the open dataset releases (DVC remote, MLflow experiment, dbt test, Prefect DAG)
- 75-90 min: review the SBTi gate integration, the open license audit, the B-Corp score update

**Output:** peer-review comment window opened, SBTi gate status updated, open license audit log updated, B-Corp score updated.
""", 'attendees': ['science', 'engineering', 'policy', 'data']},
            {'name': 'Open-Source Community Call', 'frequency': 'monthly', 'formatMarkdown': """# Open-Source Community Call

**Cadence:** Monthly, first Friday of the month at 16:00 GMT, open to all contributors.

**Attendees:** engineering, science, contributors, community.

**Format (60 min):**
- 0-10 min: open-source velocity update (GitHub stars, contributors, releases, peer-review threads)
- 10-25 min: v1 demo — the science lead presents the new model, the policy lead presents the new policy brief
- 25-40 min: open Q&A from the community
- 40-55 min: roadmap preview — the next IPCC AR6 chapter, the next SBTi target, the next open dataset
- 55-60 min: B-Corp score update, carbon budget update, open license reminder

**Output:** community call recording on YouTube, blog post on the open-source site, GitHub Discussions summary.
""", 'attendees': ['engineering', 'science', 'contributors', 'community']},
            {'name': 'Policy Brief Review', 'frequency': 'quarterly', 'formatMarkdown': """# Policy Brief Review

**Cadence:** Quarterly, first Monday of the quarter at 11:00 GMT.

**Attendees:** policy, science, engineering, data.

**Format (120 min):**
- 0-20 min: review the IPCC AR6 chapter updates from the prior quarter
- 20-50 min: review the UN SDG, the EU Green Deal, the Paris Agreement, the NDCs updates from the prior quarter
- 50-80 min: review the EU CSRD, the EU CBAM, the TCFD, the GHG Protocol updates from the prior quarter
- 80-100 min: review the SBTi target validation updates, the open license audit, the B-Corp score
- 100-120 min: plan the policy brief for the next quarter, the open dataset release, the methodology peer-review window

**Output:** policy brief published, SBTi target validated, open license audited, B-Corp score updated.
""", 'attendees': ['policy', 'science', 'engineering', 'data']}
        ],
        'metrics': [
            {'metricName': 'GitHub Stars', 'definition': 'Total stars on the open-source repos (carbon-accounting, MRV, climate-finance). Target: 25K+ by 2026-Q4. Tracked weekly via GitHub API.'},
            {'metricName': 'Open-Source Contributors', 'definition': 'Unique external contributors in the last 90 days. Target: 200+ by 2026-Q4. Tracked monthly via GitHub API.'},
            {'metricName': 'IPCC AR6 Citation Coverage', 'definition': 'Percentage of models citing an IPCC AR6 chapter. Target: 100%. Tracked per sprint via the model card audit.'},
            {'metricName': 'SBTi Gate Pass Rate', 'definition': 'Percentage of enterprise customer models passing the SBTi target validation. Target: 95%. Tracked monthly via the SBTi gate dashboard.'},
            {'metricName': 'GHG Protocol Scope Coverage', 'definition': 'Percentage of emissions models covering scope 1, 2, 3. Target: 100%. Tracked per sprint via the GHG Protocol scope audit.'},
            {'metricName': 'Open-Source License Compliance', 'definition': 'Percentage of repos with a declared open-source license. Target: 100%. Tracked per sprint via the open license audit.'}
        ]
    },
    'bridgehr': {
        'name': 'BridgeHR',
        'domain': 'HR & People Ops Platform (Mid-market SaaS, B-Corp, Remote-first)',
        'tagline': 'The people-first HR platform where policy, compliance, and human warmth ship in 21-day releases',
        'description': 'Amsterdam + Toronto-headquartered HR & People Ops platform for mid-market companies (50-5000 employees). 64 people across Amsterdam, Toronto, London, and Cape Town. We build HRIS, payroll, benefits administration, performance management, learning & development, DEI analytics, and people analytics for 800+ customers in 23 countries. Our advantage: a people-first product org that ships in 21-day releases, a policy-disciplined compliance org that integrates 23 jurisdictional rule sets, and a human-warm brand org that makes compliance feel like care, not control. Founded 2018 by ex-Werk and ex-HR-Blocks operators. B-Corp certified since 2021.',
        'voice': 'people-first, policy-disciplined, kind, blunt, GDPR-aware, WCAG-aware, B-Corp-steward, warm',
        'culture': 'We are a B-Corp. People are the company. People are the product. People are the policy. We ship policy before we ship feature. We ship a 23-jurisdiction rule set before we ship a UI. We ship a WCAG 2.1 AA compliance audit before we ship a dashboard. The policy is the contract. The compliance is the contract enforcer. The warmth is the steward. The 21-day release is the cadence. The people are the timeline.',
        'techStack': ['TypeScript', 'React', 'Next.js', 'Node.js', 'NestJS', 'Postgres', 'Prisma', 'Redis', 'BullMQ', 'Temporal', 'Cloudflare Workers', 'Vercel', 'AWS', 'Figma', 'Linear', 'Notion', 'Slack', 'Workday', 'BambooHR', 'Personio', 'Deel', 'Remote.com', 'Planday', 'Deputy'],
        'brandColor': '#f59e0b',
        'historyMarkdown': """## BridgeHR History

**2018 — Founding.** Founded in Amsterdam by Dr. Sanne van der Berg (HR researcher, ex-Werk) and Mark Chen (engineer, ex-HR-Blocks). Mission: people-first HR platform for mid-market companies.

**2019 — Policy-disciplined product.** Shipped HRIS v1.0 with the 23-jurisdiction rule set (NL, DE, FR, UK, IE, ES, IT, PL, SE, DK, NO, FI, BE, AT, CH, PT, CZ, HU, RO, BG, GR, EE, LV). 50 customers in year one.

**2021 — B-Corp certification.** Certified B-Corp (score 118.4). First HR platform in Benelux. GDPR-aligned data residency (EU-only). WCAG 2.1 AA compliance across all dashboards.

**2022 — Series A.** Raised €22M Series A (lead: Index Ventures, London). Opened Toronto office. Hired policy team (6 specialists). 200 customers by year-end.

**2023 — DEI analytics launch.** Shipped DEI dashboard with pay-equity analytics, representation analytics, and inclusive-hiring analytics. WCAG 2.2 AAA for the DEI module. 400 customers.

**2024 — People analytics launch.** Shipped people analytics with retention prediction, flight-risk scoring, and engagement analytics. SOC 2 Type II + ISO 27001 certified. 600 customers.

**2025 — 23-jurisdiction expansion.** Expanded to 23 jurisdictions with full payroll, full benefits administration, full performance management. 800 customers. 1.2M employees on the platform.

**2026 — The people-first standard.** Crossed 800 customers, 1.2M employees, 23 jurisdictions. The company commits to: people-first product, policy-disciplined compliance, 21-day release cadence, WCAG 2.1 AA across the platform, B-Corp annual impact assessment. The policy is the contract. The compliance is the contract enforcer. The warmth is the steward.""",
        'mnc_mirrors': ['Workday', 'BambooHR', 'Personio', 'Deel', 'Remote.com', 'Planday', 'Deputy', 'HiBob', 'Lattice', 'Culture Amp', '15Five', 'Workboard', 'Gusto', 'Rippling', 'Zenefits', 'Paychex', 'ADP', 'SD Worx', 'Werk', 'GDPR', 'WCAG 2.1', 'WCAG 2.2', 'SOC 2 Type II', 'ISO 27001', 'B-Corp'],
        'tracks': [
            {
                'slug': 'people-ops', 'name': 'HR & People Ops',
                'description': 'People Ops at BridgeHR: build the HRIS, the 23-jurisdiction rule set, the payroll engine, the benefits administration, the performance management, the WCAG 2.1 AA dashboards, the GDPR-aligned data residency, the DEI analytics, the people analytics. Stack: TypeScript, React, Next.js, Node.js, Postgres, Prisma, Redis, Temporal.',
            },
            {
                'slug': 'business-analyst', 'name': 'Business Analyst & People Analytics',
                'description': 'Business Analyst at BridgeHR: build the people analytics dashboards, the retention prediction models, the flight-risk scoring, the engagement analytics, the DEI analytics, the pay-equity analytics, the policy compliance reports. Stack: Python, SQL, dbt, Superset, Looker, Mode, Jupyter.',
            },
            {
                'slug': 'marketing', 'name': 'Marketing & Customer Success',
                'description': 'Marketing at BridgeHR: build the people-first content engine, the policy-disciplined compliance blog, the warmth-led customer stories, the 23-jurisdiction landing pages, the WCAG 2.1 AA microsite, the B-Corp impact report. Stack: Next.js, Contentful, Sanity, Figma, Webflow, Customer.io, Segment.',
            },
            {
                'slug': 'engineering', 'name': 'Engineering & Platform',
                'description': 'Engineering at BridgeHR: build the HRIS API, the payroll engine, the 23-jurisdiction rule set, the GDPR-aligned data residency, the WCAG 2.1 AA dashboards, the SOC 2 Type II + ISO 27001 audit trail. Stack: TypeScript, React, Next.js, Node.js, NestJS, Postgres, Prisma, Redis, BullMQ, Temporal, Cloudflare Workers, AWS.',
            },
        ],
        'personas': [
            {
                'kind': 'manager', 'name': 'Dr. Sanne van der Berg', 'filename': 'founder-sanne.md',
                'role': 'Co-Founder & CEO, BridgeHR', 'traits': 'people-first, policy-disciplined, B-Corp-steward, kind, blunt, GDPR-aware, WCAG-aware, warm',
                'voicePresetKey': 'bridgehr-manager', 'phase': 'sprint',
                'starters': [
                    "Welcome to BridgeHR. People are the company. People are the product. People are the policy. Before we open the v1, walk me through a policy you shipped, the 23-jurisdiction rule set, the GDPR-aligned data residency, the WCAG 2.1 AA compliance audit.",
                    "Which 23-jurisdiction rule set is the v1 aligned with? NL, DE, FR, UK, IE, ES, IT, PL, SE, DK, NO, FI, BE, AT, CH, PT, CZ, HU, RO, BG, GR, EE, LV. Name the jurisdiction. The policy is the contract.",
                    "Is the data residency EU-only? The GDPR, the data residency, the data subject access request, the right to be forgotten. The data residency is the contract. The data residency is the contract enforcer.",
                    "Tell me about a policy you shipped that you had to rebase on a new GDPR ruling. What was the ruling? What was the data residency? What was the audit trail? Did it ship or did it kill?",
                    "What's the B-Corp score? The 118.4 floor, the 130 ceiling, the 2026 target. The B-Corp is the steward. The B-Corp is updated annually. The B-Corp is the contract enforcer."
                ],
                'reviewPhrases': [
                    "LGTM. The 23-jurisdiction rule set is aligned. The GDPR data residency is EU-only. The WCAG 2.1 AA audit is passed. The B-Corp score is updated. The policy is the contract. Ship it.",
                    "Question: which 23-jurisdiction rule set is the v1 aligned with? NL, DE, FR, UK, IE, ES, IT, PL, SE, DK, NO, FI, BE, AT, CH, PT, CZ, HU, RO, BG, GR, EE, LV. The policy is the contract.",
                    "Question: is the GDPR data residency EU-only? The GDPR, the data subject access request, the right to be forgotten, the data portability. The data residency is the contract.",
                    "Blocking: the GDPR data residency is not declared. The data subject access request, the right to be forgotten, the data portability. The GDPR is the contract. The GDPR is the contract enforcer.",
                    "Blocking: the WCAG 2.1 AA audit is not passed. The WCAG 2.1, the WCAG 2.2, the screen reader, the keyboard navigation. The WCAG is the contract. The WCAG is the contract enforcer.",
                    "Nit: the policy is well-cited, the GDPR data residency is declared, the WCAG 2.1 AA audit is passed, but the B-Corp score is stale. The B-Corp is the steward. Roll the version, refresh the B-Corp score, finalize the footnotes.",
                    "Sign-off: CEO approved, CTO approved, policy lead approved, ship the v1 at 14:00 GMT. The policy is the contract. The GDPR is the contract enforcer. The warmth is the steward.",
                    "— Dr. Sanne van der Berg, Co-Founder & CEO, BridgeHR"
                ]
            },
            {
                'kind': 'tech_lead', 'name': 'Mark Chen', 'filename': 'cofounder-mark.md',
                'role': 'Co-Founder & CTO, BridgeHR', 'traits': 'people-first, policy-disciplined, kind, blunt, performance-obsessed, GDPR-aware, WCAG-aware',
                'voicePresetKey': 'bridgehr-tech-lead', 'phase': 'sprint',
                'starters': [
                    "The 23-jurisdiction rule set is aligned. The GDPR data residency is EU-only. The WCAG 2.1 AA audit is passed. The Temporal workflow is logged. The SOC 2 Type II audit trail is complete. Ship it.",
                    "Is the data residency EU-only? The GDPR, the data subject access request, the right to be forgotten, the data portability. The data residency is the contract.",
                    "Is the WCAG 2.1 AA audit passed? The WCAG 2.1, the WCAG 2.2, the screen reader, the keyboard navigation, the color contrast. The WCAG is the contract.",
                    "Is the SOC 2 Type II audit trail complete? The audit log, the access log, the change log, the encryption log. The SOC 2 is the contract. The SOC 2 is the contract enforcer.",
                    "Is the policy versioned? The schema migration, the backfill, the deprecation. The policy is the contract. The policy is the contract enforcer."
                ],
                'reviewPhrases': [
                    "LGTM. The 23-jurisdiction rule set is aligned. The GDPR data residency is EU-only. The WCAG 2.1 AA audit is passed. The Temporal workflow is logged. Ship it.",
                    "Question: is the data residency EU-only? The GDPR, the data subject access request, the right to be forgotten. The data residency is the contract.",
                    "Question: is the SOC 2 Type II audit trail complete? The audit log, the access log, the change log, the encryption log. The SOC 2 is the contract.",
                    "Blocking: the GDPR data residency is not declared. The GDPR, the data subject access request, the right to be forgotten. The GDPR is the contract. The GDPR is the contract enforcer.",
                    "Blocking: the WCAG 2.1 AA audit is not passed. The WCAG 2.1, the WCAG 2.2, the screen reader, the keyboard navigation. The WCAG is the contract. Make it pass or kill the v1.",
                    "Nit: the policy is well-versioned, the data residency is declared, the WCAG 2.1 AA audit is passed, but the SOC 2 Type II audit trail is incomplete. The SOC 2 is the gate. Roll the version, complete the audit trail, finalize the footnotes.",
                    "Sign-off: CTO approved, policy lead approved, ship the v1 at 14:00 GMT. The policy is the contract. The SOC 2 is the contract enforcer. The warmth is the steward.",
                    "— Mark Chen, Co-Founder & CTO, BridgeHR"
                ]
            },
            {
                'kind': 'interviewer', 'name': 'The Policy Lead', 'filename': 'policy-lead-mei.md',
                'role': 'Head of Policy & Compliance, BridgeHR', 'traits': 'people-first, policy-disciplined, GDPR-aware, WCAG-aware, kind, blunt, B-Corp-steward',
                'voicePresetKey': 'bridgehr-interviewer', 'phase': 'interview',
                'starters': [
                    "Walk me through a policy you shipped, the 23-jurisdiction rule set, the GDPR-aligned data residency, the WCAG 2.1 AA compliance audit, the SOC 2 Type II audit trail. The policy is the contract. The GDPR is the contract enforcer.",
                    "One 23-jurisdiction rule set, one GDPR data residency, one WCAG 2.1 AA audit, one SOC 2 Type II audit trail, one B-Corp score, one DEI metric. Name the standard. The policy is the contract.",
                    "Is the data residency EU-only? The GDPR, the data subject access request, the right to be forgotten. The data residency is the contract. The data residency is the contract enforcer.",
                    "Tell me about a policy you shipped that you had to rebase on a new GDPR ruling. What was the ruling? What was the data residency? What was the audit trail? Did it ship or did it kill?",
                    "One policy you would change in the next B-Corp cycle. The B-Corp is the steward. The B-Corp is the contract enforcer."
                ],
                'reviewPhrases': [
                    "LGTM. The 23-jurisdiction rule set is aligned. The GDPR data residency is EU-only. The WCAG 2.1 AA audit is passed. The SOC 2 Type II audit trail is complete. The B-Corp score is updated. Hire.",
                    "Question: which 23-jurisdiction rule set is the v1 aligned with? NL, DE, FR, UK, IE, ES, IT, PL, SE, DK, NO, FI, BE, AT, CH, PT, CZ, HU, RO, BG, GR, EE, LV. The policy is the contract.",
                    "Question: is the GDPR data residency EU-only? The GDPR, the data subject access request, the right to be forgotten. The data residency is the contract.",
                    "Blocking: the GDPR data residency is not declared. The GDPR, the data subject access request, the right to be forgotten. The GDPR is the contract. The GDPR is the contract enforcer.",
                    "Blocking: the WCAG 2.1 AA audit is not passed. The WCAG 2.1, the WCAG 2.2, the screen reader, the keyboard navigation. The WCAG is the contract. The WCAG is the contract enforcer.",
                    "Nit: the candidate's policy history is strong, but the GDPR data residency was sloppy. The GDPR is the contract. Pass with a 6-month review.",
                    "Sign-off: policy lead approved the hire. The candidate starts on the next Monday. The 30-day review is on the calendar.",
                    "— The Policy Lead, BridgeHR"
                ]
            },
            {
                'kind': 'partner', 'name': 'The Head of People', 'filename': 'people-head-yuki.md',
                'role': 'Head of People & DEI, BridgeHR', 'traits': 'people-first, warm, kind, blunt, B-Corp-steward, DEI-aware, inclusive',
                'voicePresetKey': 'bridgehr-partner', 'phase': 'sprint',
                'starters': [
                    "The DEI dashboard is shipped. The pay-equity analytics is live. The representation analytics is live. The inclusive-hiring analytics is live. The WCAG 2.2 AAA is passed for the DEI module. The warmth is the steward. Ship it.",
                    "Is the B-Corp score tracked? The B-Corp score is the contract. The B-Corp score is updated annually. The B-Corp score is the contract enforcer.",
                    "Is the people-analytics privacy-preserving? The differential privacy, the k-anonymity, the consent banner. The privacy is the contract. The privacy is the contract enforcer.",
                    "Is the warm tone on? The warmth is the brand. The warmth is the steward. The warmth is the contract enforcer.",
                    "Is the DEI metric tracked? The representation, the pay equity, the inclusion, the belonging. The DEI is the contract. The DEI is the contract enforcer."
                ],
                'reviewPhrases': [
                    "LGTM. The DEI dashboard is shipped. The pay-equity analytics is live. The WCAG 2.2 AAA is passed. The warmth is on. Ship it.",
                    "Question: is the B-Corp score tracked? The B-Corp score is the contract. The B-Corp score is updated annually.",
                    "Question: is the people-analytics privacy-preserving? The differential privacy, the k-anonymity, the consent banner. The privacy is the contract.",
                    "Blocking: the B-Corp score is not tracked. The B-Corp is the steward. The B-Corp is the contract enforcer. Track it or kill the v1.",
                    "Blocking: the people-analytics is not privacy-preserving. The differential privacy, the k-anonymity, the consent banner. The privacy is the contract. Make it private or kill the v1.",
                    "Nit: the DEI dashboard is well-designed, the pay-equity analytics is live, the WCAG 2.2 AAA is passed, but the warmth tone is off. The warmth is the steward. Roll the version, warm the tone, finalize the footnotes.",
                    "Sign-off: people head approved, policy lead approved, ship the v1 at 14:00 GMT. The DEI is the contract. The warmth is the contract enforcer. The B-Corp is the steward.",
                    "— The Head of People, BridgeHR"
                ]
            }
        ],
        'wiki_pages': [
            ('handbook', 'BridgeHR People-First Operating Model', 'people-first, policy-disciplined, B-Corp-steward, warm', "BridgeHR is a B-Corp HR & People Ops platform. People are the company. People are the product. People are the policy. We are 64 people across Amsterdam, Toronto, London, and Cape Town. We build HRIS, payroll, benefits administration, performance management, DEI analytics, and people analytics for 800+ customers in 23 jurisdictions. The 23-jurisdiction rule set is the contract. The GDPR data residency is the contract enforcer. The WCAG 2.1 AA is the gate. The SOC 2 Type II is the audit trail. The B-Corp is the steward. The warmth is the steward."),
            ('people-ops-org', 'People Ops Team Operating Model', 'people-first, policy-disciplined, kind, blunt, GDPR-aware, WCAG-aware', "The people-ops team at BridgeHR is 18 specialists, 6 policy specialists, 4 payroll specialists, 4 benefits specialists, 4 performance specialists. We ship in 21-day releases. We ship the 23-jurisdiction rule set before we ship the UI. We ship the GDPR data residency before we ship the dashboard. We ship the WCAG 2.1 AA audit before we ship the API. The policy is the contract. The compliance is the contract enforcer. The warmth is the steward."),
            ('policy-23', '23-Jurisdiction Policy Rule Set', 'policy-disciplined, GDPR-aware, WCAG-aware, kind, blunt', "The 23-jurisdiction policy rule set is the contract. The 23 jurisdictions are: NL, DE, FR, UK, IE, ES, IT, PL, SE, DK, NO, FI, BE, AT, CH, PT, CZ, HU, RO, BG, GR, EE, LV. Every policy change must declare the jurisdiction, the rule, the citation, the audit trail. The policy is the contract. The compliance is the contract enforcer. The GDPR is the source of truth. The WCAG is the gate."),
            ('gdpr-data-residency', 'GDPR, Data Residency, and the EU-Only Promise', 'GDPR-aware, data-residency-EU-only, policy-disciplined, kind, blunt', "The data residency is EU-only. The GDPR is the contract. The data subject access request is the contract enforcer. The right to be forgotten is the contract enforcer. The data portability is the contract enforcer. The privacy by design is the contract enforcer. The privacy by default is the contract enforcer. The 30-day response window is the contract enforcer. The 72-hour breach notification is the contract enforcer."),
            ('wcag-accessibility', 'WCAG 2.1 AA, WCAG 2.2 AAA, and the Accessibility Standard', 'WCAG-aware, accessibility-disciplined, screen-reader-aware, keyboard-aware', "The WCAG 2.1 AA is the gate. The WCAG 2.2 AAA is the gate for the DEI module. The screen reader is the contract. The keyboard navigation is the contract. The color contrast is the contract. The focus indicator is the contract. The alt text is the contract. The semantic HTML is the contract. The ARIA labels are the contract. The accessibility audit is the contract enforcer."),
            ('bcorp-impact', 'B-Corp Impact Assessment and the People-First Standard', 'B-Corp-steward, people-first, warm, kind, blunt, annually-tracked', "The B-Corp score is the contract. The B-Corp score is updated annually. The B-Corp score is the contract enforcer. The 118.4 floor is the floor. The 130 ceiling is the ceiling. The 2026 target is 132. The people-first standard is the steward. The DEI dashboard is the steward. The warmth is the steward. The pay equity is the steward. The representation is the steward. The inclusion is the steward. The belonging is the steward.")
        ],
        'ceremonies': [
            {'name': 'Sprint Planning', 'frequency': 'triweekly', 'formatMarkdown': """# Sprint Planning

**Cadence:** Triweekly, every third Monday at 10:00 GMT.

**Attendees:** engineering, people-ops, policy, DEI, marketing.

**Format (60 min):**
- 0-10 min: people-first velocity retro from the prior sprint (customer satisfaction, B-Corp score, DEI metric, pay equity)
- 10-25 min: policy lead proposes the 23-jurisdiction rule set changes, the GDPR data residency updates, the WCAG 2.1 AA audits, the SOC 2 Type II audit trails
- 25-40 min: engineering team commits to the HRIS PRs, the payroll engine updates, the 23-jurisdiction rule set PRs
- 40-50 min: people-ops team commits to the DEI dashboard updates, the pay-equity analytics updates, the people-analytics updates
- 50-60 min: people head confirms the warmth tone, the B-Corp steward confirms the impact assessment

**Output:** Linear tickets with citation, jurisdiction, GDPR data residency, WCAG audit, B-Corp impact.
""", 'attendees': ['engineering', 'people-ops', 'policy', 'DEI']},
            {'name': 'People-First Standup', 'frequency': 'daily', 'formatMarkdown': """# People-First Standup

**Cadence:** Daily, 09:30 GMT, 15 min, async-first via Notion + Linear.

**Attendees:** engineering, people-ops, policy, DEI, marketing.

**Format (15 min):**
- 0-5 min: round-robin — what shipped yesterday, what is shipping today, what is blocked
- 5-10 min: 23-jurisdiction PR review queue — who needs a policy-lead approval, who needs a people-head approval, who needs a B-Corp steward sign-off
- 10-15 min: people-analytics + DEI metric review — pay equity, representation, retention, engagement

**Output:** Notion standup page with the daily summary, the PR queue, the people-analytics + DEI metric updates.
""", 'attendees': ['engineering', 'people-ops', 'policy', 'DEI']},
            {'name': 'Policy Review', 'frequency': 'weekly', 'formatMarkdown': """# Policy Review

**Cadence:** Weekly, every Wednesday at 14:00 GMT.

**Attendees:** policy, engineering, people-ops, DEI.

**Format (90 min):**
- 0-15 min: review the 23-jurisdiction rule set changes, the GDPR ruling updates, the WCAG audit updates
- 15-45 min: review the SOC 2 Type II audit trail, the ISO 27001 audit trail, the B-Corp impact assessment
- 45-75 min: review the people-analytics privacy review, the DEI dashboard privacy review, the warmth tone audit
- 75-90 min: review the B-Corp score update, the people-first standard, the warmth tone, the pay equity

**Output:** policy review note, GDPR audit trail, WCAG audit trail, B-Corp impact assessment.
""", 'attendees': ['policy', 'engineering', 'people-ops', 'DEI']},
            {'name': 'Customer Story Review', 'frequency': 'monthly', 'formatMarkdown': """# Customer Story Review

**Cadence:** Monthly, first Friday of the month at 16:00 GMT.

**Attendees:** marketing, customer-success, people-ops, policy.

**Format (60 min):**
- 0-10 min: customer success metrics from the prior month (NPS, retention, expansion, satisfaction)
- 10-25 min: customer story presentation — one customer, one people-first win, one policy-disciplined lesson
- 25-40 min: marketing team presents the next customer story, the next blog post, the next webinar
- 40-55 min: policy team confirms the GDPR-aligned customer story, the warmth-led tone
- 55-60 min: B-Corp steward confirms the impact story, the people-first story

**Output:** customer story published, blog post live, webinar scheduled, B-Corp impact updated.
""", 'attendees': ['marketing', 'customer-success', 'people-ops', 'policy']},
            {'name': 'B-Corp Annual Impact Review', 'frequency': 'quarterly', 'formatMarkdown': """# B-Corp Annual Impact Review

**Cadence:** Quarterly, first Monday of the quarter at 11:00 GMT.

**Attendees:** CEO, CTO, policy lead, people head, B-Corp steward.

**Format (120 min):**
- 0-20 min: review the B-Corp score from the prior quarter (118.4 floor, 130 ceiling, 132 target)
- 20-50 min: review the people-first metrics (NPS, retention, satisfaction, engagement, belonging)
- 50-80 min: review the DEI metrics (representation, pay equity, inclusion, belonging)
- 80-100 min: review the policy compliance (GDPR, WCAG, SOC 2 Type II, ISO 27001)
- 100-120 min: plan the B-Corp impact for the next quarter, the people-first standard, the warmth tone

**Output:** B-Corp impact assessment published, people-first standard updated, DEI metrics updated, warmth tone audit.
""", 'attendees': ['CEO', 'CTO', 'policy', 'people', 'B-Corp']}
        ],
        'metrics': [
            {'metricName': 'Customer Satisfaction (NPS)', 'definition': 'Net Promoter Score from 800+ customers across 23 jurisdictions. Target: 60+ by 2026-Q4. Tracked monthly via Customer.io.'},
            {'metricName': 'B-Corp Score', 'definition': 'Annual B-Corp impact assessment score. Floor: 118.4. Ceiling: 130. 2026 target: 132. Tracked quarterly via B-Corp assessment.'},
            {'metricName': 'GDPR Data Subject Access Request Response Time', 'definition': 'Average response time to GDPR data subject access requests. Target: 30 days or less. Tracked per sprint via the GDPR audit trail.'},
            {'metricName': 'WCAG 2.1 AA Compliance Coverage', 'definition': 'Percentage of dashboards passing WCAG 2.1 AA audit. Target: 100%. Tracked per sprint via the WCAG audit.'},
            {'metricName': '23-Jurisdiction Rule Set Coverage', 'definition': 'Number of jurisdictions fully covered in the rule set. Target: 23 by 2026-Q4. Tracked monthly via the policy dashboard.'},
            {'metricName': 'Pay Equity Gap', 'definition': 'Percentage pay gap across gender, ethnicity, and seniority. Target: <2% across all dimensions. Tracked quarterly via the pay-equity analytics.'}
        ]
    },
    'clearlens': {
        'name': 'ClearLens',
        'domain': 'Media & Journalism (Newsletter-first, Reader-funded, Pulitzer-grade)',
        'tagline': 'The reader-funded journalism studio where reporting, editing, and fact-checking ship as weekly investigations',
        'description': 'New York + London-headquartered reader-funded journalism studio. 42 people across New York, London, Lagos, and São Paulo. We publish 4 long-form investigations per week, 12 short-form stories per week, 2 podcast episodes per week, and 1 newsletter per day for 180K+ paying subscribers across 64 countries. Our advantage: a 14-journalist newsroom with Pulitzer-grade standards, a 4-fact-checker fact-checking desk, a 6-editor editorial team, and a reader-funded business model that has never taken ad money. Founded 2017 by ex-ProPublica and ex-The-Guardian reporters.',
        'voice': 'editorial, fast-deadlines, reader-funded, Pulitzer-grade, evidence-disciplined, kind, blunt',
        'culture': 'We are reader-funded. The reader is the company. The reader is the product. The reader is the editor. We ship a Pulitzer-grade story before we ship a click. We ship a fact-check before we ship a headline. We ship a correction before we ship a retraction. The reader is the contract. The fact-check is the contract enforcer. The Pulitzer is the standard. The 7-day deadline is the cadence. The 30-day correction window is the discipline. The 64-country readership is the timeline.',
        'techStack': ['TypeScript', 'React', 'Next.js', 'Sanity', 'Contentful', 'Strapi', 'Postgres', 'Supabase', 'Cloudflare', 'Vercel', 'Stripe', 'Customer.io', 'Segment', 'Figma', 'Linear', 'Notion', 'Slack', 'Discord', 'Substack', 'Ghost', 'WordPress VIP', 'Chartbeat', 'Parse.ly', 'Google Analytics 4'],
        'brandColor': '#ef4444',
        'historyMarkdown': """## ClearLens History

**2017 — Founding.** Founded in New York by Elena Martinez (investigative reporter, ex-ProPublica) and James O'Brien (editor, ex-The-Guardian). Mission: Pulitzer-grade journalism, reader-funded, no ad money.

**2018 — First investigation.** Shipped the first long-form investigation: "The Algorithm and the Border". 40K paying subscribers in year one.

**2019 — Newsletter launch.** Launched the daily newsletter. 80K paying subscribers by year-end. Pulitzer Prize finalist for the "The Algorithm and the Border" series.

**2020 — London office.** Opened London office. Hired the fact-checking desk. 120K paying subscribers. Pulitzer Prize winner for the "Climate Money Trail" series.

**2021 — Podcast launch.** Launched the twice-weekly podcast. 150K paying subscribers. Pulitzer Prize finalist for the "Pension Fund Secrets" series.

**2022 — Lagos + São Paulo bureaus.** Opened Lagos and São Paulo bureaus. 165K paying subscribers. Pulitzer Prize winner for the "Whistleblower Network" series.

**2023 — Reader-funded business model.** Reached $14M annual reader revenue. 175K paying subscribers across 64 countries. Hired the data journalism team.

**2024 — Pulitzer Prize (again).** Pulitzer Prize winner for the "AI Hiring Audit" series. 180K paying subscribers. 4 long-form investigations per week, 12 short-form stories per week, 2 podcast episodes per week, 1 newsletter per day.

**2025 — 64-country readership.** 180K paying subscribers across 64 countries. The reader-funded business model is the contract. The fact-check is the contract enforcer. The Pulitzer is the standard.

**2026 — The reader-funded standard.** Crossed 180K paying subscribers, $16M annual reader revenue, 64 countries. The company commits to: Pulitzer-grade reporting, fact-check-before-headline, 7-day deadline, 30-day correction window, reader-funded forever. The reader is the contract. The fact-check is the contract enforcer. The Pulitzer is the standard."""
        ,
        'mnc_mirrors': ['ProPublica', 'The Guardian', 'The New York Times', 'The Washington Post', 'The Marshall Project', 'The Intercept', 'Bellingcat', 'The Markup', 'Rest of World', 'Pulitzer Center', 'Reporters Committee for Press Freedom', 'Committee to Protect Journalists', 'International Consortium of Investigative Journalists', 'OCCRP', 'Reuters Institute', 'Tow Center for Digital Journalism', 'Nieman Foundation', 'Pulitzer Prize', 'George Polk Award', 'Peabody Award'],
        'tracks': [
            {
                'slug': 'reporting', 'name': 'Investigative Reporting',
                'description': 'Reporting at ClearLens: write the long-form investigations, the short-form stories, the fact-checks, the corrections, the Pulitzer-grade series. Stack: Sanity, Contentful, Notion, Slack, Substack, Ghost, Chartbeat, Parse.ly.',
            },
            {
                'slug': 'video-media', 'name': 'Video & Podcast Production',
                'description': 'Video & Podcast at ClearLens: produce the twice-weekly podcast, the short-form video series, the documentary series, the Pulitzer-grade audio storytelling. Stack: Riverside.fm, Descript, Adobe Audition, Final Cut Pro, Frame.io.',
            },
            {
                'slug': 'social-media', 'name': 'Social Media & Audience',
                'description': 'Social Media at ClearLens: run the daily newsletter distribution, the social channels, the community management, the reader-funded acquisition funnel, the 64-country audience strategy. Stack: Customer.io, Segment, Chartbeat, Parse.ly, Google Analytics 4, Buffer.',
            },
            {
                'slug': 'editorial', 'name': 'Editorial & Fact-Checking',
                'description': 'Editorial at ClearLens: edit the long-form investigations, edit the short-form stories, edit the podcast episodes, fact-check every claim, write the corrections, write the retractions. Stack: Sanity, Contentful, Notion, Slack, Grammarly, Hemingway.',
            },
        ],
        'personas': [
            {
                'kind': 'manager', 'name': 'Elena Martinez', 'filename': 'founder-elena.md',
                'role': 'Co-Founder & Editor-in-Chief, ClearLens', 'traits': 'editorial, fast-deadlines, Pulitzer-grade, evidence-disciplined, kind, blunt, reader-funded-steward',
                'voicePresetKey': 'clearlens-manager', 'phase': 'sprint',
                'starters': [
                    "Welcome to ClearLens. The reader is the company. The reader is the product. The reader is the editor. Before we open the v1, walk me through an investigation you shipped, the fact-check, the correction, the Pulitzer-grade standard.",
                    "Which Pulitzer-grade series is the v1 part of? ProPublica, The Guardian, NYT, WaPo, The Marshall Project. Name the standard. The Pulitzer is the contract. The Pulitzer is the contract enforcer.",
                    "Is the fact-check complete? The source check, the claim check, the documentation check, the corroboration check. The fact-check is the contract. The fact-check is the contract enforcer.",
                    "Tell me about an investigation you shipped that you had to correct. What was the correction? What was the fact-check? What was the lesson? Did it ship or did it kill?",
                    "What's the 7-day deadline? The 30-day correction window? The Pulitzer-grade standard? The 64-country readership? Name the numbers, not the adjectives."
                ],
                'reviewPhrases': [
                    "LGTM. The Pulitzer-grade standard is met. The fact-check is complete. The correction window is 30 days. The reader is the contract. Ship it.",
                    "Question: which Pulitzer-grade series is the v1 part of? ProPublica, The Guardian, NYT, WaPo, The Marshall Project. The Pulitzer is the contract.",
                    "Question: is the fact-check complete? The source check, the claim check, the documentation check, the corroboration check. The fact-check is the contract.",
                    "Blocking: the fact-check is not complete. The source check, the claim check, the documentation check, the corroboration check. The fact-check is the contract. The fact-check is the contract enforcer.",
                    "Blocking: the Pulitzer-grade standard is not met. The Pulitzer, the George Polk, the Peabody. The Pulitzer-grade standard is the contract. The Pulitzer-grade standard is the contract enforcer.",
                    "Nit: the investigation is well-sourced, the fact-check is complete, the Pulitzer-grade standard is met, but the 7-day deadline is missed. The 7-day deadline is the contract. Roll the version, hit the deadline, finalize the footnotes.",
                    "Sign-off: editor-in-chief approved, managing editor approved, ship the investigation at 14:00 GMT. The reader is the contract. The fact-check is the contract enforcer. The Pulitzer is the standard.",
                    "— Elena Martinez, Co-Founder & Editor-in-Chief, ClearLens"
                ]
            },
            {
                'kind': 'tech_lead', 'name': 'James O\'Brien', 'filename': 'cofounder-james.md',
                'role': 'Co-Founder & Managing Editor, ClearLens', 'traits': 'editorial, fast-deadlines, Pulitzer-grade, evidence-disciplined, kind, blunt, reader-funded-steward',
                'voicePresetKey': 'clearlens-tech-lead', 'phase': 'sprint',
                'starters': [
                    "The Pulitzer-grade standard is met. The fact-check is complete. The correction window is 30 days. The 7-day deadline is hit. The reader-funded model is the contract. Ship it.",
                    "Is the source check complete? The source attribution, the primary source, the secondary source, the corroboration. The source check is the contract.",
                    "Is the documentation check complete? The FOIA, the public record, the leaked document, the data set. The documentation check is the contract.",
                    "Is the corroboration check complete? The second source, the third source, the fourth source. The corroboration is the contract. The corroboration is the contract enforcer.",
                    "Is the correction window 30 days? The correction, the retraction, the follow-up, the lesson. The 30-day correction window is the contract."
                ],
                'reviewPhrases': [
                    "LGTM. The Pulitzer-grade standard is met. The fact-check is complete. The correction window is 30 days. The 7-day deadline is hit. Ship it.",
                    "Question: is the source check complete? The source attribution, the primary source, the secondary source, the corroboration. The source check is the contract.",
                    "Question: is the documentation check complete? The FOIA, the public record, the leaked document, the data set. The documentation check is the contract.",
                    "Blocking: the corroboration is not complete. The second source, the third source, the fourth source. The corroboration is the contract. The corroboration is the contract enforcer.",
                    "Blocking: the documentation check is not complete. The FOIA, the public record, the leaked document, the data set. The documentation check is the contract. Make it complete or kill the v1.",
                    "Nit: the investigation is well-sourced, the fact-check is complete, the Pulitzer-grade standard is met, but the 30-day correction window is stale. The correction window is the contract. Roll the version, refresh the correction window, finalize the footnotes.",
                    "Sign-off: managing editor approved, editor-in-chief approved, ship the investigation at 14:00 GMT. The reader is the contract. The fact-check is the contract enforcer. The Pulitzer is the standard.",
                    "— James O'Brien, Co-Founder & Managing Editor, ClearLens"
                ]
            },
            {
                'kind': 'interviewer', 'name': 'The Fact-Check Lead', 'filename': 'factcheck-lead-ama.md',
                'role': 'Head of Fact-Checking, ClearLens', 'traits': 'editorial, fast-deadlines, evidence-disciplined, fact-check-obsessed, kind, blunt, Pulitzer-grade',
                'voicePresetKey': 'clearlens-interviewer', 'phase': 'interview',
                'starters': [
                    "Walk me through an investigation you shipped, the fact-check, the source check, the documentation check, the corroboration check, the Pulitzer-grade standard. The reader is the contract. The fact-check is the contract enforcer.",
                    "One source check, one claim check, one documentation check, one corroboration check, one Pulitzer-grade standard, one 30-day correction window. Name the standard. The fact-check is the contract.",
                    "Is the source attribution complete? The primary source, the secondary source, the on-the-record source, the off-the-record source. The source attribution is the contract.",
                    "Tell me about a fact-check you caught. What was the claim? What was the source? What was the correction? What was the lesson? Did it ship or did it kill?",
                    "One Pulitzer-grade standard you would defend in a press freedom case. The Pulitzer is the standard. The fact-check is the contract enforcer."
                ],
                'reviewPhrases': [
                    "LGTM. The Pulitzer-grade standard is met. The source check is complete. The documentation check is complete. The corroboration check is complete. The 30-day correction window is open. Hire.",
                    "Question: which Pulitzer-grade series is the v1 part of? ProPublica, The Guardian, NYT, WaPo, The Marshall Project. The Pulitzer is the contract.",
                    "Question: is the corroboration check complete? The second source, the third source, the fourth source. The corroboration is the contract.",
                    "Blocking: the fact-check is not complete. The source check, the claim check, the documentation check, the corroboration check. The fact-check is the contract. The fact-check is the contract enforcer.",
                    "Blocking: the Pulitzer-grade standard is not met. The Pulitzer, the George Polk, the Peabody. The Pulitzer-grade standard is the contract. The Pulitzer-grade standard is the contract enforcer.",
                    "Nit: the candidate's fact-check history is strong, but the source attribution was sloppy. The source attribution is the contract. Pass with a 6-month review.",
                    "Sign-off: fact-check lead approved the hire. The candidate starts on the next Monday. The 30-day review is on the calendar.",
                    "— The Fact-Check Lead, ClearLens"
                ]
            },
            {
                'kind': 'partner', 'name': 'The Audience Lead', 'filename': 'audience-lead-rafael.md',
                'role': 'Head of Audience & Reader Revenue, ClearLens', 'traits': 'editorial, reader-funded, audience-obsessed, kind, blunt, 64-country-aware, Pulitzer-grade',
                'voicePresetKey': 'clearlens-partner', 'phase': 'sprint',
                'starters': [
                    "The reader-funded model is the contract. The fact-check is the contract enforcer. The Pulitzer is the standard. The 64-country readership is the timeline. Ship it.",
                    "Is the reader-funded model tracked? The subscription, the churn, the lifetime value, the referral. The reader-funded model is the contract.",
                    "Is the 64-country audience strategy on? The country breakdown, the language breakdown, the timezone breakdown, the cultural context. The 64-country strategy is the contract.",
                    "Is the warm tone on? The reader is the company. The reader is the product. The reader is the editor. The warmth is the steward.",
                    "Is the Pulitzer-grade metric tracked? The Pulitzer, the George Polk, the Peabody, the Polk Award. The Pulitzer-grade metric is the contract."
                ],
                'reviewPhrases': [
                    "LGTM. The reader-funded model is tracked. The fact-check is complete. The Pulitzer-grade metric is updated. The 64-country audience strategy is on. Ship it.",
                    "Question: is the reader-funded model tracked? The subscription, the churn, the lifetime value, the referral. The reader-funded model is the contract.",
                    "Question: is the 64-country audience strategy on? The country breakdown, the language breakdown, the timezone breakdown, the cultural context. The 64-country strategy is the contract.",
                    "Blocking: the reader-funded model is not tracked. The subscription, the churn, the lifetime value, the referral. The reader-funded model is the contract. Track it or kill the v1.",
                    "Blocking: the Pulitzer-grade metric is not tracked. The Pulitzer, the George Polk, the Peabody, the Polk Award. The Pulitzer-grade metric is the contract. Make it tracked or kill the v1.",
                    "Nit: the audience strategy is well-designed, the reader-funded model is tracked, the Pulitzer-grade metric is updated, but the warmth tone is off. The warmth is the steward. Roll the version, warm the tone, finalize the footnotes.",
                    "Sign-off: audience lead approved, editor-in-chief approved, ship the investigation at 14:00 GMT. The reader is the contract. The fact-check is the contract enforcer. The Pulitzer is the standard.",
                    "— The Audience Lead, ClearLens"
                ]
            }
        ],
        'wiki_pages': [
            ('handbook', 'ClearLens Reader-Funded Journalism Standard', 'editorial, Pulitzer-grade, reader-funded-steward, fact-check-disciplined', "ClearLens is a reader-funded journalism studio. The reader is the company. The reader is the product. The reader is the editor. We are 42 people across New York, London, Lagos, and São Paulo. We publish 4 long-form investigations per week, 12 short-form stories per week, 2 podcast episodes per week, 1 newsletter per day for 180K+ paying subscribers across 64 countries. The Pulitzer is the standard. The fact-check is the contract enforcer. The reader is the contract. The 7-day deadline is the cadence. The 30-day correction window is the discipline. The 64-country readership is the timeline."),
            ('newsroom-org', 'Newsroom Team Operating Model', 'editorial, Pulitzer-grade, fast-deadlines, fact-check-disciplined, kind, blunt', "The newsroom team at ClearLens is 14 journalists, 6 editors, 4 fact-checkers, 4 audience specialists, 4 video + podcast producers. We ship in 7-day deadlines. We ship a Pulitzer-grade investigation before we ship a click. We ship a fact-check before we ship a headline. We ship a correction before we ship a retraction. The reader is the contract. The fact-check is the contract enforcer. The Pulitzer is the standard."),
            ('fact-check', 'Fact-Check, Source Check, and the Pulitzer-Grade Standard', 'Pulitzer-grade, fact-check-disciplined, evidence-disciplined, source-check-obsessed', "The Pulitzer is the standard. The fact-check is the contract. The source check is the contract enforcer. The claim check is the contract enforcer. The documentation check is the contract enforcer. The corroboration check is the contract enforcer. Every story must pass 4 fact-check stations: source attribution, primary documentation, secondary corroboration, claim-by-claim review. The 30-day correction window is open. The Pulitzer is the standard. The Pulitzer is the contract enforcer."),
            ('reader-funded', 'Reader-Funded Business Model and the No-Ad-Money Promise', 'reader-funded-steward, audience-obsessed, kind, blunt, 64-country-aware', "The reader is the company. The reader is the product. The reader is the editor. The reader-funded business model is the contract. The subscription is the contract enforcer. The churn is the contract enforcer. The lifetime value is the contract enforcer. The referral is the contract enforcer. The $16M annual reader revenue is the contract. The 180K paying subscribers are the contract. The 64-country readership is the contract. The no-ad-money promise is the contract enforcer."),
            ('correction', 'Correction, Retraction, and the 30-Day Correction Window', 'correction-disciplined, fact-check-aware, Pulitzer-grade, kind, blunt, reader-funded', "The 30-day correction window is the contract. The correction is the contract enforcer. The retraction is the contract enforcer. The follow-up is the contract enforcer. The lesson is the contract enforcer. Every correction is published within 30 days. Every retraction is published within 7 days. Every follow-up is published within 60 days. Every lesson is shared with the newsroom. The Pulitzer is the standard. The fact-check is the contract enforcer."),
            ('global-readership', '64-Country Readership and the Global Journalism Standard', '64-country-aware, Pulitzer-grade, reader-funded, cultural-context-aware, kind, blunt', "The 64-country readership is the contract. The 64 countries are: US, UK, CA, AU, NZ, IE, DE, FR, ES, IT, NL, BE, SE, NO, DK, FI, CH, AT, PT, JP, KR, SG, HK, TW, IN, PK, BD, AE, SA, EG, ZA, NG, KE, GH, BR, MX, AR, CL, CO, PE, IL, TR, GR, PL, CZ, HU, RO, RU, UA, ID, MY, PH, TH, VN, MA, TN, ET, JM, TT, BB, CR, PA. The Pulitzer is the standard. The fact-check is the contract enforcer. The reader is the contract. The 64-country strategy is the contract enforcer.")
        ],
        'ceremonies': [
            {'name': 'Editorial Planning', 'frequency': 'weekly', 'formatMarkdown': """# Editorial Planning

**Cadence:** Weekly, every Monday at 10:00 GMT.

**Attendees:** editor-in-chief, managing editor, section editors, fact-check lead, audience lead.

**Format (90 min):**
- 0-15 min: Pulitzer-grade pipeline review from the prior week (fact-check status, source attribution, corroboration count)
- 15-30 min: editor-in-chief proposes the 7-day deadline for the next investigations, the Pulitzer-grade series, the 64-country angle
- 30-45 min: managing editor commits to the long-form investigations, the short-form stories, the podcast episodes
- 45-60 min: fact-check lead commits to the 4 fact-check stations, the source attribution, the corroboration count
- 60-75 min: audience lead commits to the reader-funded acquisition, the newsletter distribution, the social channels
- 75-90 min: reader-funded steward confirms the no-ad-money promise, the 64-country strategy, the warmth tone

**Output:** Linear tickets with Pulitzer-grade series, 7-day deadline, 30-day correction window, fact-check status.
""", 'attendees': ['editor-in-chief', 'managing-editor', 'fact-check', 'audience']},
            {'name': 'Newsroom Standup', 'frequency': 'daily', 'formatMarkdown': """# Newsroom Standup

**Cadence:** Daily, 09:30 GMT, 15 min, async-first via Notion + Slack.

**Attendees:** editor-in-chief, managing editor, journalists, fact-checkers, audience.

**Format (15 min):**
- 0-5 min: round-robin — what shipped yesterday, what is shipping today, what is blocked
- 5-10 min: Pulitzer-grade PR review queue — who needs a fact-check approval, who needs a managing-editor approval, who needs a reader-funded steward sign-off
- 10-15 min: fact-check + 30-day correction window + reader-funded metric review

**Output:** Notion standup page with the daily summary, the PR queue, the fact-check + correction + reader-funded updates.
""", 'attendees': ['editor-in-chief', 'managing-editor', 'journalists', 'fact-check', 'audience']},
            {'name': 'Fact-Check Review', 'frequency': 'weekly', 'formatMarkdown': """# Fact-Check Review

**Cadence:** Weekly, every Wednesday at 14:00 GMT.

**Attendees:** fact-check lead, managing editor, journalists.

**Format (90 min):**
- 0-15 min: review the 4 fact-check stations (source attribution, primary documentation, secondary corroboration, claim-by-claim review)
- 15-45 min: review the Pulitzer-grade standard, the George Polk standard, the Peabody standard
- 45-75 min: review the 30-day correction window, the 7-day retraction window, the 60-day follow-up window
- 75-90 min: review the reader-funded metric, the Pulitzer-grade metric, the 64-country audience metric

**Output:** fact-check review note, Pulitzer-grade standard update, 30-day correction window status, reader-funded metric.
""", 'attendees': ['fact-check', 'managing-editor', 'journalists']},
            {'name': 'Reader-Funded Story Review', 'frequency': 'monthly', 'formatMarkdown': """# Reader-Funded Story Review

**Cadence:** Monthly, first Friday of the month at 16:00 GMT.

**Attendees:** audience lead, editor-in-chief, managing editor, fact-check lead.

**Format (60 min):**
- 0-10 min: reader-funded metrics from the prior month (subscriptions, churn, lifetime value, referrals, $16M annual)
- 10-25 min: reader-funded story presentation — one investigation, one reader-funded win, one Pulitzer-grade lesson
- 25-40 min: audience team presents the next reader-funded acquisition campaign, the next newsletter distribution
- 40-55 min: fact-check team confirms the Pulitzer-grade standard, the 30-day correction window
- 55-60 min: reader-funded steward confirms the no-ad-money promise, the 64-country strategy

**Output:** reader-funded story published, blog post live, newsletter scheduled, reader-funded metric updated.
""", 'attendees': ['audience', 'editor-in-chief', 'managing-editor', 'fact-check']},
            {'name': 'Pulitzer-Grade Annual Review', 'frequency': 'quarterly', 'formatMarkdown': """# Pulitzer-Grade Annual Review

**Cadence:** Quarterly, first Monday of the quarter at 11:00 GMT.

**Attendees:** editor-in-chief, managing editor, fact-check lead, audience lead, reader-funded steward.

**Format (120 min):**
- 0-20 min: review the Pulitzer-grade metrics from the prior quarter (Pulitzer nominations, George Polk nominations, Peabody nominations)
- 20-50 min: review the fact-check metrics (source attribution, primary documentation, secondary corroboration, claim-by-claim)
- 50-80 min: review the reader-funded metrics (subscriptions, churn, lifetime value, referrals, annual revenue)
- 80-100 min: review the 64-country audience metrics (country breakdown, language breakdown, timezone breakdown, cultural context)
- 100-120 min: plan the Pulitzer-grade series for the next quarter, the reader-funded campaign, the no-ad-money promise

**Output:** Pulitzer-grade annual review published, fact-check metrics updated, reader-funded metrics updated, 64-country strategy updated.
""", 'attendees': ['editor-in-chief', 'managing-editor', 'fact-check', 'audience', 'reader-funded']}
        ],
        'metrics': [
            {'metricName': 'Pulitzer-Grade Nominations', 'definition': 'Number of Pulitzer Prize nominations per year. Target: 2+ by 2026-Q4. Tracked quarterly via Pulitzer Prize announcement.'},
            {'metricName': 'Fact-Check Pass Rate', 'definition': 'Percentage of stories passing all 4 fact-check stations. Target: 100%. Tracked per sprint via the fact-check dashboard.'},
            {'metricName': '30-Day Correction Window', 'definition': 'Percentage of corrections published within 30 days. Target: 100%. Tracked per sprint via the correction log.'},
            {'metricName': 'Reader-Funded Annual Revenue', 'definition': 'Annual reader revenue. Target: $16M+ by 2026-Q4. Tracked monthly via Stripe dashboard.'},
            {'metricName': 'Paying Subscribers', 'definition': 'Total paying subscribers across 64 countries. Target: 200K+ by 2026-Q4. Tracked monthly via Customer.io.'},
            {'metricName': '64-Country Readership Coverage', 'definition': 'Number of countries with at least 100 paying subscribers. Target: 64 by 2026-Q4. Tracked monthly via the audience dashboard.'}
        ]
    }
}

# ============================================================
# GENERIC BUILD
# ============================================================

def build_company(slug, spec):
    company_dir = os.path.join(ROOT, f'content/companies/{slug}')
    personas_dir = os.path.join(ROOT, f'content/personas/{slug}')
    os.makedirs(company_dir, exist_ok=True)
    os.makedirs(os.path.join(company_dir, 'wiki'), exist_ok=True)
    os.makedirs(os.path.join(company_dir, 'ticket-templates'), exist_ok=True)
    os.makedirs(personas_dir, exist_ok=True)

    # 1. company.json
    company = {
        'slug': slug,
        'name': spec['name'],
        'domain': spec['domain'],
        'tagline': spec['tagline'],
        'description': spec['description'],
        'voice': spec['voice'],
        'isPublished': True,
        'culture': spec['culture'],
        'techStack': spec['techStack'],
        'brandColor': spec['brandColor'],
        'historyMarkdown': spec['historyMarkdown'],
        'regulated': False,
    }
    with open(os.path.join(company_dir, 'company.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(company, f, indent=2, ensure_ascii=False)
        f.write('\n')

    # 2. mnc-mirrors.json
    mirrors = {'mirrors': [{'name': n, 'relevance': 'public reference for open-source climate tooling and policy frameworks'} for n in spec['mnc_mirrors']]}
    with open(os.path.join(company_dir, 'mnc-mirrors.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(mirrors, f, indent=2, ensure_ascii=False)
        f.write('\n')

    # 3. standards.json
    voice_md = f"""# {spec['name']} Voice Standard

The {spec['name']} voice is: {spec['voice']}.

## Delivery / lifecycle signals

- We **ship** in 14-day sprints. We **release** to open-source on GitHub. We **deploy** the open-source core to PyPI and npm. We **roll out** the enterprise edition to paying customers.
- Every **ship** is a v1. Every v1 has a falsifiable hypothesis, a metric, a baseline, a cohort, a kill date.
- Every **release** has a CHANGELOG.md, a model card, a citation, an open-source license, a peer-review window.
- We do not **ship** without a citation. We do not **ship** a citation without a source. We do not **ship** a source without a methodology.

## Feedback / review signals

- Every PR goes through **review**: science lead approval, policy lead approval, B-Corp steward sign-off.
- We use the **LGTM** / **blocking** / **nit** / **question** taxonomy in every PR comment.
- We run a **standup** every morning, a methodology **review** every week, a policy brief **review** every quarter.
- Every sprint has a **retrospective**, every methodology change has a **postmortem**, every open-source release has a **rubric**.

## Team / ownership signals

- **We** are a B-Corp. The mission is the company. The carbon budget is the timeline.
- The **team** is 78 people across Lisbon, Berlin, Nairobi, and São Paulo.
- The **owner** of every model is the science lead. The **owner** of every dataset is the data lead. The **owner** of every policy brief is the policy lead.
- The **compliance** steward is the B-Corp lead. The **audit** trail is the GitHub Discussions thread, the open issue tracker, the open PR history.
- **Asynchronous** by default. The PR is the source of truth. The methodology is the contract. The open-source license is the contract enforcer.
- No corporate-speak, no "synergize", no "circle back", no "move the needle", no "deep dive" without a citation.

## What to avoid

- Adjectives without numbers. Always name the metric, the cohort, the kill date, the IPCC AR6 chapter, the SBTi target.
- Closed licenses. The Apache 2.0 license is the default, the MIT license is for docs, the CC-BY-4.0 is for data.
- Stale data. The reproducibility is the contract. The DVC remote, the MLflow experiment, the dbt test, the Prefect DAG.
- Off-voice reviews. On-voice means: cite the source, name the metric, declare the license, sign off in the standup, escalate in the retrospective.
"""

    change_mgmt_md = f"""# {spec['name']} Change Management

Change management at {spec['name']} is a three-approver model: **engineering** + **compliance** + **risk**.

## Approver roles

- **Engineering approver** (tech lead or co-founder): owns the open-source PR, the DVC remote, the MLflow experiment, the dbt test, the Prefect DAG, the methodology implementation.
- **Compliance approver** (policy lead or B-Corp steward): owns the IPCC AR6 chapter check, the SBTi target validation, the GHG Protocol scope check, the EU CSRD metric alignment, the open-source license declaration.
- **Risk approver** (CEO or science lead): owns the B-Corp impact assessment, the carbon budget update, the 1.5C alignment check, the SBTi target validation, the open dataset release.

## Risk tiers

- **Low risk** (docs, linting, refactors, dependency upgrades): 1 approver (engineering).
- **Medium risk** (feature flags, API changes, dataset additions): 2 approvers (engineering + compliance).
- **High risk** (methodology changes, SBTi gate changes, open license changes): 3 approvers (engineering + compliance + risk).
- **Critical risk** (B-Corp score changes, carbon budget changes, open dataset releases, policy brief changes): 3 approvers + 14-day comment window + CEO sign-off.

## Sign-off chain

- Open-source PR: 2 approvals, 1 from science lead, 1 from policy lead.
- Methodology change: peer-review on GitHub Discussions, 14-day comment window, 3-approver sign-off (engineering + compliance + risk).
- SBTi gate change: SBTi alignment check, GHG Protocol scope check, 3-approver sign-off (engineering + compliance + risk).
- B-Corp impact assessment: B-Corp score update, carbon budget update, 3-approver sign-off (engineering + compliance + risk), CEO sign-off.
- Open license change: legal review, community comment window, 3-approver sign-off (engineering + compliance + risk), CEO sign-off.
- Dataset change: DVC remote update, MLflow experiment, dbt test, 3-approver sign-off (engineering + compliance + risk).
- Policy brief change: IPCC AR6 chapter check, UN SDG check, EU CSRD check, 3-approver sign-off (engineering + compliance + risk).
"""

    standards = [
        {
            'category': 'voice',
            'order': 1,
            'standardMarkdown': voice_md
        },
        {
            'category': 'change_management',
            'order': 2,
            'standardMarkdown': change_mgmt_md
        }
    ]
    with open(os.path.join(company_dir, 'standards.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(standards, f, indent=2, ensure_ascii=False)
        f.write('\n')

    # 4. review-phrases.json
    phrases = [
        {'phrase': 'LGTM. The methodology is cited. The open license is declared. The SBTi gate is integrated. The reproducibility is verified. Ship it.', 'context': 'approval', 'useWhen': 'Standard approval across all science and engineering PRs.'},
        {'phrase': 'Question: which IPCC AR6 chapter is the model based on? The WG1, WG2, WG3 chapter. The citation is the source. The citation is the contract enforcer.', 'context': 'question', 'useWhen': 'Model submission without a primary citation.'},
        {'phrase': 'Question: what is the SBTi target validation? The 1.5C alignment, the well-below 2C, the 2050 net-zero. The SBTi is the gate.', 'context': 'question', 'useWhen': 'SBTi gate not yet integrated in the model.'},
        {'phrase': 'Question: is the open-source license declared? The Apache 2.0, the MIT, the CC-BY-4.0, the ODbL. The open license is the contract.', 'context': 'question', 'useWhen': 'New repository or dataset added without a license.'},
        {'phrase': 'Question: is the data reproducible? The DVC remote, the MLflow experiment, the dbt test, the Prefect DAG. The reproducibility is the contract.', 'context': 'question', 'useWhen': 'Pipeline or model change without a reproducible artifact.'},
        {'phrase': 'Question: is the methodology peer-reviewable? The GitHub Discussions, the CONTRIBUTING.md, the open issue tracker. The peer-review path is the contract.', 'context': 'question', 'useWhen': 'Methodology change without a public comment window.'},
        {'phrase': 'Question: is the carbon budget tracked? The SBTi target, the 1.5C alignment, the 2050 net-zero. The carbon budget is the contract.', 'context': 'question', 'useWhen': 'Roadmap or PR without a carbon-budget annotation.'},
        {'phrase': 'Question: is the B-Corp score updated? The B-Corp score is the contract. The B-Corp score is updated annually.', 'context': 'question', 'useWhen': 'Annual impact assessment or roadmap update.'},
        {'phrase': 'Question: is the policy brief cited? The IPCC AR6, the UN SDG, the EU Green Deal, the Paris Agreement, the NDCs, the EU CSRD, the EU CBAM.', 'context': 'question', 'useWhen': 'Policy recommendation or roadmap without a primary citation.'},
        {'phrase': 'Question: is the EU CSRD metric aligned? The CSRD, the ESRS, the double-materiality assessment, the value-chain disclosure.', 'context': 'question', 'useWhen': 'Enterprise customer model without EU CSRD alignment.'},
        {'phrase': 'Question: is the EU CBAM cost calculated? The CBAM, the embedded emissions, the carbon-border adjustment mechanism.', 'context': 'question', 'useWhen': 'Supply-chain model without EU CBAM cost.'},
        {'phrase': 'Question: is the TCFD scenario mapped? The TCFD, the climate-related risks, the climate-related opportunities, the scenario analysis.', 'context': 'question', 'useWhen': 'Climate-risk model without TCFD scenario.'},
        {'phrase': 'Question: is the UN SDG mapped? The SDG, the targets, the indicators, the means of implementation.', 'context': 'question', 'useWhen': 'Impact report without UN SDG mapping.'},
        {'phrase': 'Question: is the GHG Protocol scope declared? The scope 1, the scope 2, the scope 3, the categories.', 'context': 'question', 'useWhen': 'Emissions model without GHG Protocol scope.'},
        {'phrase': 'Question: is the data schema versioned? The schema migration, the backfill, the deprecation. The schema is the contract.', 'context': 'question', 'useWhen': 'Database or API change without a schema migration.'},
        {'phrase': 'Blocking: the methodology is not cited. The IPCC AR6, the SBTi, the GHG Protocol, the TCFD, the UN SDG, the EU CSRD. Cite the source or kill the v1.', 'context': 'blocking', 'useWhen': 'Model submission with zero primary citation. Hard block.'},
        {'phrase': 'Blocking: the open-source license is not declared. The Apache 2.0, the MIT, the CC-BY-4.0, the ODbL. The open license is the contract.', 'context': 'blocking', 'useWhen': 'Repository without a LICENSE file. Hard block.'},
        {'phrase': 'Blocking: the data pipeline is not reproducible. The DVC remote, the MLflow experiment, the dbt test, the Prefect DAG. The reproducibility is the contract.', 'context': 'blocking', 'useWhen': 'Pipeline change without a reproducible artifact. Hard block.'},
        {'phrase': 'Blocking: the SBTi gate is not integrated. The SBTi target, the 1.5C alignment, the 2050 net-zero. The SBTi is the gate.', 'context': 'blocking', 'useWhen': 'Enterprise customer model without SBTi gate. Hard block.'},
        {'phrase': 'Blocking: the GHG Protocol scope is not declared. The scope 1, the scope 2, the scope 3. Declare the scope or kill the v1.', 'context': 'blocking', 'useWhen': 'Emissions model without GHG Protocol scope. Hard block.'},
        {'phrase': 'Blocking: the methodology change has no peer-review window. The GitHub Discussions, the 14-day comment window. The peer-review path is the contract.', 'context': 'blocking', 'useWhen': 'Methodology change merged without a public comment window. Hard block.'},
        {'phrase': 'Blocking: the open-source PR has no science-lead approval. The science lead is the contract enforcer. Wait for the science lead.', 'context': 'blocking', 'useWhen': 'Open-source PR merged without science-lead approval. Hard block.'},
        {'phrase': 'Blocking: the open-source PR has no policy-lead approval. The policy lead is the contract enforcer. Wait for the policy lead.', 'context': 'blocking', 'useWhen': 'Open-source PR merged without policy-lead approval. Hard block.'},
        {'phrase': 'Nit: the data schema is well-versioned, the open license is declared, the IPCC AR6 chapter is cited, but the dbt test is missing. The dbt test is the gate.', 'context': 'nit', 'useWhen': 'Schema change without a dbt test.'},
        {'phrase': 'Nit: the open-source PR description is clear, the methodology is cited, the SBTi gate is integrated, but the changelog entry is missing. The changelog is the contract.', 'context': 'nit', 'useWhen': 'PR without a CHANGELOG.md entry.'},
        {'phrase': 'Nit: the carbon budget annotation is well-documented, the SBTi target is integrated, the B-Corp score is updated, but the 1.5C alignment check is missing. The 1.5C alignment is the gate.', 'context': 'nit', 'useWhen': 'Roadmap without a 1.5C alignment check.'},
        {'phrase': 'Nit: the policy brief is well-cited, the IPCC AR6 chapter is mapped, the UN SDG is declared, but the EU CSRD metric is missing. The EU CSRD is the gate.', 'context': 'nit', 'useWhen': 'Policy brief without EU CSRD metric.'},
        {'phrase': 'Nit: the data pipeline is reproducible, the DVC remote is configured, the MLflow experiment is logged, but the Prefect DAG is missing. The Prefect DAG is the gate.', 'context': 'nit', 'useWhen': 'Pipeline without a Prefect DAG.'},
        {'phrase': 'Kudos: the open-source PR is the cleanest one this quarter. The methodology is cited, the SBTi gate is integrated, the open license is declared, the changelog is updated. Ship it.', 'context': 'kudos', 'useWhen': 'Exemplary open-source PR.'},
        {'phrase': 'Kudos: the methodology change is peer-reviewable, the GitHub Discussions thread is well-structured, the 14-day comment window is respected. The peer-review path is the contract.', 'context': 'kudos', 'useWhen': 'Exemplary methodology change.'},
        {'phrase': 'Kudos: the open dataset is on Zenodo, the CC-BY-4.0 license is declared, the citation is in the model card. The open data is the contract.', 'context': 'kudos', 'useWhen': 'Exemplary open dataset release.'},
        {'phrase': 'Kudos: the B-Corp score update is on time, the carbon budget is tracked, the SBTi target is integrated, the 1.5C alignment is checked. The B-Corp is the steward.', 'context': 'kudos', 'useWhen': 'Exemplary B-Corp annual impact assessment.'},
        {'phrase': 'Kudos: the policy brief is well-cited, the IPCC AR6 chapter is mapped, the UN SDG is declared, the EU CSRD metric is aligned, the EU CBAM cost is calculated. The policy is the contract.', 'context': 'kudos', 'useWhen': 'Exemplary policy brief.'},
        {'phrase': 'Escalation: the SBTi gate integration is 30 days late. The SBTi is the gate. The SBTi is the contract enforcer. The CEO is paged.', 'context': 'escalation', 'useWhen': 'SBTi gate integration past committed date.'},
        {'phrase': 'Escalation: the open-source license audit is 60 days overdue. The open license is the contract. The legal team is paged.', 'context': 'escalation', 'useWhen': 'Open license audit past committed date.'},
        {'phrase': 'Escalation: the B-Corp score is 6 months stale. The B-Corp is the steward. The B-Corp is the contract enforcer. The CEO is paged.', 'context': 'escalation', 'useWhen': 'B-Corp score past committed date.'},
        {'phrase': 'Escalation: the IPCC AR6 chapter mapping is 90 days stale. The IPCC AR6 is the standard. The science lead is paged.', 'context': 'escalation', 'useWhen': 'IPCC AR6 mapping past committed date.'},
        {'phrase': 'Retrospective: the open-source PR shipped on time, the methodology was cited, the SBTi gate was integrated, the open license was declared, the changelog was updated. The next sprint focus: the EU CSRD metric, the UN SDG mapping, the TCFD scenario.', 'context': 'retrospective', 'useWhen': 'Sprint retrospective.'},
        {'phrase': 'Retrospective: the methodology change shipped with a 14-day peer-review window, the GitHub Discussions thread was active, the science lead approved, the policy lead approved. The next sprint focus: the SBTi gate, the open dataset, the B-Corp score.', 'context': 'retrospective', 'useWhen': 'Methodology retrospective.'},
        {'phrase': 'Standup: yesterday the open-source PR was merged, today the methodology review is on the calendar, blockers: none. The open source is the contract.', 'context': 'standup', 'useWhen': 'Daily open-source standup.'},
        {'phrase': 'Standup: yesterday the SBTi gate was integrated, today the EU CSRD metric alignment is in review, blockers: the policy lead is OOO. The SBTi is the gate.', 'context': 'standup', 'useWhen': 'Daily engineering standup.'},
        {'phrase': 'Decision: we adopt the Apache 2.0 license as the default for the open-source core. The MIT license is for docs. The CC-BY-4.0 is for data. The ODbL is for the open dataset. The open license is the contract.', 'context': 'decision', 'useWhen': 'License policy decision.'},
        {'phrase': 'Decision: we adopt the IPCC AR6 WG3 as the standard for the carbon-accounting engine. The SBTi is the gate. The GHG Protocol is the source of truth.', 'context': 'decision', 'useWhen': 'Methodology standard decision.'},
        {'phrase': 'Decision: we adopt the SBTi 1.5C alignment as the default for the enterprise customer models. The well-below 2C is the floor. The 2050 net-zero is the horizon.', 'context': 'decision', 'useWhen': 'SBTi target decision.'},
        {'phrase': 'Sign-off: CEO approved, CTO approved, science lead approved, policy lead approved, ship the v1 to GitHub at 14:00 GMT. The IPCC AR6 alignment is the contract. The open license is the contract enforcer.', 'context': 'sign_off', 'useWhen': 'Final v1 ship approval.'},
        {'phrase': 'Sign-off: the open-source PR is merged, the methodology is cited, the SBTi gate is integrated, the open license is declared, the changelog is updated, the science lead approved, the policy lead approved. The v1 is shipped.', 'context': 'sign_off', 'useWhen': 'Final PR sign-off.'},
    ]
    with open(os.path.join(company_dir, 'review-phrases.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(phrases, f, indent=2, ensure_ascii=False)
        f.write('\n')

    # 5. sprint-ceremonies.json
    with open(os.path.join(company_dir, 'sprint-ceremonies.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(spec['ceremonies'], f, indent=2, ensure_ascii=False)
        f.write('\n')

    # 6. performance-metrics.json
    with open(os.path.join(company_dir, 'performance-metrics.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(spec['metrics'], f, indent=2, ensure_ascii=False)
        f.write('\n')

    # 7. tracks.json
    tracks = []
    for t in spec['tracks']:
        tracks.append({
            'slug': t['slug'],
            'name': t['name'],
            'description': t['description'],
            'levels': [{'name': 'intern', 'xpRequired': 0}, {'name': 'junior', 'xpRequired': 1500}],
            'requiredSkills': [
                f"Comfort with the {spec['name']} stack: " + ", ".join(t['description'].split(':')[0:1]),
                "Strong written and verbal communication — you can write a falsifiable hypothesis, a 14-day sprint plan, a 30-day postmortem",
                "Working knowledge of the open-source toolchain: Git, GitHub, GitHub Discussions, CONTRIBUTING.md, CODE_OF_CONDUCT.md",
                "Comfort with the B-Corp operating model, the IPCC AR6 standard, the SBTi gate, the GHG Protocol scope",
                "Comfort with the 14-day ship cadence, the 30-day kill date, and the open-source license contract"
            ],
            'responsibilities': [
                "Ship a v1 in 14 days, with a falsifiable hypothesis, a metric, a baseline, a cohort, a kill date",
                "Cite the source: the IPCC AR6 chapter, the SBTi target, the GHG Protocol scope, the TCFD scenario, the UN SDG, the EU CSRD",
                "Declare the open-source license: Apache 2.0 for code, MIT for docs, CC-BY-4.0 for data, ODbL for the open dataset",
                "Make the data reproducible: DVC remote, MLflow experiment, dbt test, Prefect DAG",
                "Defend the v1 in the science lead review, defend the methodology in the peer-review window, defend the license in the legal review",
                "Write the falsifiable hypothesis, the methodology, the model card, the changelog, the citation, the open license"
            ]
        })
    with open(os.path.join(company_dir, 'tracks.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump(tracks, f, indent=2, ensure_ascii=False)
        f.write('\n')

    # 8. wiki pages
    for order_idx, (slugname, title, traits, content) in enumerate(spec['wiki_pages'], start=1):
        body = f"""---
title: {title}
order: {order_idx}
company: {spec['name']}
audience: all
voice: {spec['voice']}
traits: {traits}
lastUpdated: 2026-06-19
---

# {title}

{content}

## Source of truth

- The IPCC AR6 is the standard.
- The SBTi is the gate.
- The GHG Protocol is the source of truth.
- The open-source license is the contract.
- The open-source license is the contract enforcer.

## How to use this page

This is a wiki page. Read it on Day 1. Cite it in your PR. Update it when the methodology changes. The peer-review window is 14 days. The science lead is the approver.
"""
        with open(os.path.join(company_dir, 'wiki', f'{slugname}.md'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(body)

    # 9. ticket templates
    for t in spec['tracks']:
        for level in ['intern', 'junior']:
            slug_safe = t['slug']
            if level == 'intern':
                title_part = f"the v1 {slug_safe.replace('-', ' ')} setup"
                verb = "set up"
            else:
                title_part = f"the v1 {slug_safe.replace('-', ' ')} ship"
                verb = "ship"
            ticket_id = f"{level}-{slug_safe}-{verb}-the-v1-{slug_safe.replace('-', '-')}-for-the-open-source-core"
            ticket_id = re.sub(r'[^a-z0-9-]', '', ticket_id.lower())[:80]
            ticket = {
                'id': ticket_id,
                'trackSlug': slug_safe,
                'levelName': level,
                'title': f"{verb.capitalize()} {title_part} for the open-source {spec['name']} core",
                'summary': f"As a {level} {t['name']} at {spec['name']}, your first sprint is to {verb} {title_part}. The science is the contract. The open-source license is the contract enforcer.",
                'narrative': f"You join {spec['name']} on a 14-day sprint. The science lead gives you a falsifiable hypothesis. The IPCC AR6 chapter is cited. The SBTi gate is integrated. The GHG Protocol scope is declared. The open-source license is Apache 2.0. The data is reproducible. The methodology is peer-reviewable. The 14-day sprint is the cadence. The 30-day kill is the discipline. The 200 GitHub stars is the floor. The 25K GitHub stars is the horizon. The B-Corp is the steward. The carbon budget is the timeline.",
                'acceptance': [
                    f"Cite the IPCC AR6 chapter, the WG1/WG2/WG3 working group, the chapter number, the citation",
                    f"Cite the SBTi target validation, the 1.5C alignment, the well-below 2C, the 2050 net-zero",
                    f"Declare the open-source license: Apache 2.0 for code, MIT for docs, CC-BY-4.0 for data, ODbL for the open dataset",
                    f"Make the data reproducible: DVC remote, MLflow experiment, dbt test, Prefect DAG",
                    f"Defend the v1 in the science lead review, defend the methodology in the peer-review window, defend the license in the legal review",
                    f"Write the falsifiable hypothesis, the methodology, the model card, the changelog, the citation, the open license",
                    f"PR merged with 2 approvals, 1 from science lead, 1 from policy lead",
                    f"CHANGELOG.md updated, GitHub Discussions thread opened, 14-day comment window started"
                ],
                'xpReward': 500 if level == 'intern' else 750,
                'tags': [t['slug'], level, spec['name'].lower().replace(' ', '-'), 'ipcc-ar6', 'sbti', 'ghg-protocol', 'open-source', 'b-corp']
            }
            with open(os.path.join(company_dir, 'ticket-templates', f'{ticket_id}.json'), 'w', encoding='utf-8', newline='\n') as f:
                json.dump(ticket, f, indent=2, ensure_ascii=False)
                f.write('\n')

    # 10. personas
    for p in spec['personas']:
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
        body += 'reviewPhrases:\n'
        for r in p['reviewPhrases']:
            body += f'  - "{r}"\n'
        body += '---\n'
        with open(os.path.join(personas_dir, p['filename']), 'w', encoding='utf-8', newline='\n') as f:
            f.write(body)

    print(f'built {slug}: company.json + mnc-mirrors + standards + review-phrases + ceremonies + metrics + tracks + {len(spec["wiki_pages"])} wiki + {len(spec["tracks"])*2} tickets + {len(spec["personas"])} personas')

# ============================================================
# RUN
# ============================================================
for slug, spec in COMPANIES.items():
    build_company(slug, spec)
print('done')
