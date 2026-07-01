import json
import os

tickets = [
    {
        "title": "Build the customer segmentation data pull (FY2024-FY2025)",
        "type": "Data",
        "priority": "P1",
        "difficulty": 2,
        "estimatedHours": 8,
        "description": "The case team needs the customer-level transaction data from the client's Snowflake warehouse for the customer segmentation workstream. The data is in the `analytics.fct_transactions` table. The data covers FY2024-FY2025 (24 months). The data has ~2.3M customers and ~180M transactions. The data is PII (name, email, phone, address) — handle per the data handling policy. The data pull is the first deliverable for the segmentation workstream. The associate has approved the SQL. The EM has approved the SQL. The partner will review the SQL at the next partner review.\n\nAcceptance criteria:\n- [ ] SQL query in `/cases/segmentation/sql/01_customer_pull.sql` reads from `analytics.fct_transactions`\n- [ ] SQL query limits to FY2024-FY2025 (24 months)\n- [ ] SQL query deduplicates by customer_id (each customer appears once)\n- [ ] SQL query excludes test accounts, internal accounts, and accounts flagged as fraud\n- [ ] SQL query outputs: customer_id, signup_date, first_txn_date, last_txn_date, txn_count, txn_revenue, segment_hint\n- [ ] SQL query is footnoted with the source table, the date filter, the dedup logic, the exclusions, and the row count\n- [ ] Output is saved to `/cases/segmentation/data/customer_pull_2024_2025.parquet` with a SHA256 hash\n- [ ] Output is uploaded to the case team's Snowflake sandbox with the appropriate grants\n- [ ] Output is logged in the data lineage sheet: source, transformation, destination, owner, date\n- [ ] Output is reviewed by the EM for PII compliance (no name, email, phone, address in the output)\n- [ ] Output is reviewed by the associate for SQL quality (CTEs, no SELECT *, no implicit joins)\n- [ ] Output is reviewed by the partner at the next partner review\n- [ ] Output is reproducible: the SQL can be re-run from scratch and produce the same output (same row count, same SHA256)\n\nOut of scope:\n- Building the segmentation logic (separate ticket, separate workstream)\n- Building the customer-LTV model (separate ticket, separate workstream)\n- Migrating the data to a different warehouse (separate ticket, separate workstream)",
        "acceptanceCriteria": [
            "SQL query in /cases/segmentation/sql/01_customer_pull.sql reads from analytics.fct_transactions",
            "SQL query limits to FY2024-FY2025 (24 months)",
            "SQL query deduplicates by customer_id",
            "SQL query excludes test accounts, internal accounts, fraud-flagged accounts",
            "SQL query outputs: customer_id, signup_date, first_txn_date, last_txn_date, txn_count, txn_revenue, segment_hint",
            "SQL query is footnoted with source, date filter, dedup logic, exclusions, row count",
            "Output is saved to /cases/segmentation/data/customer_pull_2024_2025.parquet with SHA256 hash",
            "Output is uploaded to case team's Snowflake sandbox with appropriate grants",
            "Output is logged in the data lineage sheet: source, transformation, destination, owner, date",
            "Output is reviewed by EM for PII compliance",
            "Output is reviewed by associate for SQL quality",
            "Output is reviewed by partner at next partner review",
            "Output is reproducible: same row count, same SHA256 on re-run"
        ],
        "resources": [
            "/cases/segmentation/sql/ (the SQL directory, where the query will be saved)",
            "/cases/segmentation/data/ (the data directory, where the parquet will be saved)",
            "/cases/segmentation/lineage.md (the data lineage sheet)",
            "The Snowflake sandbox: snowflake://meridian-sbx/analytics/fct_transactions",
            "The data handling policy: /handbook/data-handling-policy.md (PII, retention, lineage)",
            "The associate (work-stream lead for the segmentation workstream)",
            "The EM (case-team lead, approving the SQL)"
        ],
        "trackSlug": "data-science",
        "levelName": "intern",
        "background": "The case team needs the customer-level transaction data from the client's Snowflake warehouse for the customer segmentation workstream. The data is in the `analytics.fct_transactions` table. The data covers FY2024-FY2025 (24 months). The data has ~2.3M customers and ~180M transactions. The data is PII (name, email, phone, address) — handle per the data handling policy. The data pull is the first deliverable for the segmentation workstream. The associate has approved the SQL. The EM has approved the SQL. The partner will review the SQL at the next partner review."
    },
    {
        "title": "Build the customer LTV model (cohort-based, 36-month horizon)",
        "type": "Model",
        "priority": "P0",
        "difficulty": 4,
        "estimatedHours": 16,
        "description": "The case team needs the customer lifetime value (LTV) model to feed the segmentation scoring and the customer-acquisition-cost (CAC) payback analysis. The model is cohort-based: each customer is assigned to a cohort by signup month, and the cohort's revenue and retention are tracked over a 36-month horizon. The model outputs LTV per cohort, LTV per segment, and LTV/CAC ratio per segment. The model is the input to the steerco recommendation. The model is footnoted on every input. The model is sensitivity-tested on retention (±10%) and discount rate (±1%). The model is reproducible.\n\nAcceptance criteria:\n- [ ] Model is in `/cases/segmentation/analysis/02_ltv_model.md` with a cohort table and a segment table\n- [ ] Cohort table: rows = signup month (FY2023 cohorts), columns = cumulative revenue per customer at month 0, 3, 6, 12, 24, 36\n- [ ] Cohort table covers at least 12 monthly cohorts (FY2024)\n- [ ] Cohort table is deduplicated (each customer appears in exactly one cohort)\n- [ ] Cohort table is footnoted: source, date filter, dedup logic, cohort definition\n- [ ] Segment table: rows = segment (high-value, mid-value, low-value, churned), columns = LTV (36-month discounted), CAC (12-month average), LTV/CAC ratio\n- [ ] Segment table passes the MECE test (each customer is in exactly one segment)\n- [ ] LTV is calculated as: cumulative revenue × retention curve × discount factor (12% WACC)\n- [ ] CAC is calculated as: marketing spend / new customers acquired (12-month rolling)\n- [ ] LTV/CAC ratio is calculated per segment, with a 3x benchmark (healthy = > 3x)\n- [ ] Sensitivity: retention ±10%, discount rate ±1%\n- [ ] Model is reviewed by the associate for arithmetic (no formula errors)\n- [ ] Model is reviewed by the EM for source quality and MECE compliance\n- [ ] Model is reviewed by the partner at the partner review\n- [ ] Model is approved (LGTM) by the partner before it goes into the steerco deck\n- [ ] Model is reproducible: same inputs → same outputs\n\nOut of scope:\n- The data pull (separate ticket, completed)\n- The segmentation logic (separate ticket, separate workstream)\n- The steerco deck (separate ticket, synthesis workstream)\n- The CAC optimization (separate ticket, post-recommendation)",
        "acceptanceCriteria": [
            "Model is in /cases/segmentation/analysis/02_ltv_model.md",
            "Cohort table: signup month × cumulative revenue at month 0, 3, 6, 12, 24, 36",
            "Cohort table covers ≥ 12 monthly cohorts (FY2024)",
            "Cohort table is deduplicated (each customer in exactly one cohort)",
            "Cohort table is footnoted: source, filter, dedup, definition",
            "Segment table: segment × LTV, CAC, LTV/CAC",
            "Segment table passes MECE (each customer in exactly one segment)",
            "LTV is calculated with retention curve and 12% discount rate",
            "CAC is calculated as marketing spend / new customers (12-month)",
            "LTV/CAC ratio per segment with 3x benchmark",
            "Sensitivity: retention ±10%, discount ±1%",
            "Model is reviewed by associate for arithmetic",
            "Model is reviewed by EM for source quality and MECE",
            "Model is reviewed by partner at partner review",
            "Model is approved (LGTM) by partner",
            "Model is reproducible"
        ],
        "resources": [
            "/cases/segmentation/analysis/ (the analysis directory)",
            "The cohort data: /cases/segmentation/data/customer_pull_2024_2025.parquet (from prior ticket)",
            "The CAC data: /cases/segmentation/data/marketing_spend_2024_2025.parquet (from marketing team)",
            "The LTV template: /handbook/templates/ltv-model.md",
            "The discount rate policy: /handbook/wacc-policy.md (12% WACC for this client)",
            "The associate (work-stream lead for the segmentation workstream)",
            "The EM (case-team lead, approving the model)",
            "The partner (final approver)"
        ],
        "trackSlug": "data-science",
        "levelName": "junior",
        "background": "The case team needs the customer LTV model to feed the segmentation scoring and the CAC payback analysis. The model is cohort-based, 36-month horizon. The model outputs LTV per cohort, LTV per segment, and LTV/CAC ratio per segment. The model is the input to the steerco recommendation."
    }
]

out_dir = r'C:\Users\arjun\Downloads\dreamclerkv2\content\companies\meridian\ticket-templates'
os.makedirs(out_dir, exist_ok=True)
for t in tickets:
    track = t['trackSlug']
    level = t['levelName']
    slug = t['title'].lower()
    for ch in [',', '(', ')', '/', ':', '.', "'", '"', '×', '+']:
        slug = slug.replace(ch, '')
    slug = '-'.join(slug.split())
    if len(slug) > 50:
        slug = slug[:50].rstrip('-')
    fn = f'{level}-{track}-{slug}.json'
    out_path = os.path.join(out_dir, fn)
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(t, f, indent=2, ensure_ascii=False)
    print(f'wrote {fn}')

print('done', len(tickets), 'tickets')
