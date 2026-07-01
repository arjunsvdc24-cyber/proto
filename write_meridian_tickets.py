import json
import os

tickets = [
    {
        "title": "Build the competitive landscape matrix (3 competitors × 6 dimensions)",
        "type": "Research",
        "priority": "P1",
        "difficulty": 2,
        "estimatedHours": 8,
        "description": "The case team is preparing a market-entry recommendation for a European specialty chemicals client. The first deliverable is a competitive landscape matrix covering 3 named competitors (Helios Group, Solvay Specialty, NovaChem) across 6 dimensions (product portfolio, geographic footprint, EBITDA margin, capacity utilization, R&D intensity, sustainability certifications). The matrix is the base layer of the pyramid. The matrix is the input to the segmentation workstream. The associate has approved the competitor list. The EM has approved the dimension list. The partner will review the matrix at the next partner review.\n\nAcceptance criteria:\n- [ ] Matrix is in `/cases/market-entry/analysis/01_competitive_landscape.md` as a Markdown table\n- [ ] Matrix covers exactly 3 named competitors (Helios Group, Solvay Specialty, NovaChem)\n- [ ] Matrix covers exactly 6 dimensions (portfolio, geography, EBITDA margin, capacity, R&D, sustainability)\n- [ ] Each cell is footnoted: source, document title, page, date accessed, dataset version\n- [ ] Each cell has a confidence level: High (audited filing), Medium (industry report), Low (press release)\n- [ ] Each cell is MECE-checked: no overlap between competitors, no overlap between dimensions\n- [ ] Empty cells are explicitly marked 'not publicly disclosed' (not blank)\n- [ ] Matrix is reviewed by the associate for completeness (3×6 = 18 cells, all filled or marked)\n- [ ] Matrix is reviewed by the EM for source quality (no blog citations, no anonymous sources)\n- [ ] Matrix is reviewed by the partner at the next partner review\n- [ ] Matrix is reproducible: the same 18 cells can be filled by an independent analyst with the same sources and the same output\n\nOut of scope:\n- Building the segmentation (separate ticket, segmentation workstream)\n- Building the financial model (separate ticket, finance workstream)\n- Writing the steerco deck (separate ticket, synthesis workstream)",
        "acceptanceCriteria": [
            "Matrix is in /cases/market-entry/analysis/01_competitive_landscape.md as a Markdown table",
            "Matrix covers exactly 3 named competitors",
            "Matrix covers exactly 6 dimensions",
            "Each cell is footnoted: source, document, page, date, dataset version",
            "Each cell has a confidence level: High, Medium, or Low",
            "Each cell is MECE-checked: no overlap",
            "Empty cells are marked 'not publicly disclosed'",
            "Matrix is reviewed by associate for completeness",
            "Matrix is reviewed by EM for source quality",
            "Matrix is reviewed by partner at next partner review",
            "Matrix is reproducible by an independent analyst"
        ],
        "resources": [
            "/cases/market-entry/analysis/ (the analysis directory, where the matrix will be saved)",
            "The 3 competitors' most recent annual reports (FY2024)",
            "The 3 competitors' most recent sustainability reports (FY2024)",
            "The industry reports: ICIS, S&P Global Platts, Wood Mackenzie (subscriptions via /handbook/sources.md)",
            "The associate (work-stream lead for the market intelligence workstream)",
            "The EM (case-team lead, approving the matrix)",
            "The partner (final reviewer at the next partner review)"
        ],
        "trackSlug": "business-analyst",
        "levelName": "intern",
        "background": "The case team is preparing a market-entry recommendation for a European specialty chemicals client. The first deliverable is a competitive landscape matrix covering 3 named competitors across 6 dimensions. The matrix is the base layer of the pyramid. The matrix is the input to the segmentation workstream. The associate has approved the competitor list. The EM has approved the dimension list. The partner will review the matrix at the next partner review."
    },
    {
        "title": "Build the market sizing model (TAM/SAM/SOM, top-down + bottom-up)",
        "type": "Analysis",
        "priority": "P1",
        "difficulty": 3,
        "estimatedHours": 12,
        "description": "The case team is preparing a market-entry recommendation for a European specialty chemicals client. The second deliverable is a market sizing model with a top-down estimate (size of the global specialty chemicals market × Europe's share × the client's addressable sub-segment) and a bottom-up estimate (volume × price for the addressable sub-segment, with the volume sourced from industry reports and the price sourced from public deal comparables). The top-down and bottom-up should reconcile to within 15% — if not, the analyst must explain the gap. The model is the base layer of the pyramid. The model is the input to the financial model.\n\nAcceptance criteria:\n- [ ] Model is in `/cases/market-entry/analysis/02_market_sizing.md` with a top-down table and a bottom-up table\n- [ ] Top-down: global market size (USD, 2024) × Europe's share (%) × addressable sub-segment (%) = SAM\n- [ ] Bottom-up: addressable volume (kt, 2024) × addressable price (USD/kt, 2024) = SAM\n- [ ] Top-down and bottom-up reconcile to within 15%\n- [ ] If they don't reconcile, a 'reconciliation memo' explains the gap (definitions, scope, vintage)\n- [ ] SOM is calculated as SAM × realistic market share assumption (with 3 scenarios: 5%, 10%, 15%)\n- [ ] All inputs are footnoted: source, document, page, date, dataset version\n- [ ] All assumptions are explicit: vintage, geography, sub-segment definition\n- [ ] Sensitivity is run on the 3 most-uncertain inputs (with ±20% on each)\n- [ ] Model is reviewed by the associate for arithmetic (no formula errors)\n- [ ] Model is reviewed by the EM for source quality and MECE compliance\n- [ ] Model is reviewed by the partner at the next partner review\n- [ ] Model is reproducible: the same inputs produce the same outputs\n\nOut of scope:\n- Building the competitive landscape (separate ticket)\n- Building the financial model (separate ticket, finance workstream)\n- Writing the steerco deck (separate ticket, synthesis workstream)",
        "acceptanceCriteria": [
            "Model is in /cases/market-entry/analysis/02_market_sizing.md",
            "Top-down estimate: global × Europe's share × sub-segment = SAM",
            "Bottom-up estimate: volume × price = SAM",
            "Top-down and bottom-up reconcile to within 15%",
            "Reconciliation memo explains any gap > 15%",
            "SOM has 3 scenarios: 5%, 10%, 15% market share",
            "All inputs are footnoted: source, page, date, version",
            "All assumptions are explicit: vintage, geography, definition",
            "Sensitivity is run on 3 most-uncertain inputs (±20%)",
            "Model is reviewed by associate for arithmetic",
            "Model is reviewed by EM for source quality and MECE",
            "Model is reviewed by partner at next partner review",
            "Model is reproducible"
        ],
        "resources": [
            "/cases/market-entry/analysis/ (the analysis directory, where the model will be saved)",
            "The market sizing sources: ICIS, S&P Global Platts, Wood Mackenzie, IHS Markit (subscriptions via /handbook/sources.md)",
            "The recent deal comparables: SEC filings for US specialty chemicals M&A 2022-2024 (public)",
            "The 5-year market forecasts: Grand View Research, Markets and Markets (for cross-check only)",
            "The associate (work-stream lead for the market intelligence workstream)",
            "The EM (case-team lead, approving the model)",
            "The partner (final reviewer at the next partner review)"
        ],
        "trackSlug": "business-analyst",
        "levelName": "junior",
        "background": "The case team is preparing a market-entry recommendation for a European specialty chemicals client. The second deliverable is a market sizing model with a top-down estimate and a bottom-up estimate. The two should reconcile to within 15%. The model is the base layer of the pyramid. The model is the input to the financial model."
    },
    {
        "title": "Build the case kickoff deck (5 slides, internal pre-read)",
        "type": "Deck",
        "priority": "P1",
        "difficulty": 2,
        "estimatedHours": 8,
        "description": "The case team is kicking off a market-entry engagement for a European specialty chemicals client. The first deliverable is a 5-slide kickoff deck for the partner review: (1) cover, (2) client situation, (3) case scope and out-of-scope, (4) team and timeline, (5) initial hypotheses and risks. The deck is the case's social contract. The deck is the input to the case kickoff with the client. The associate has approved the slide titles. The EM has approved the structure. The partner will review the deck at the partner review.\n\nAcceptance criteria:\n- [ ] Deck is in `/cases/market-entry/decks/01_kickoff.md` as 5 Markdown slides\n- [ ] Slide 1 (cover): client name, project name, date, partner, EM, associate, version, status 'Draft for Partner Review'\n- [ ] Slide 2 (client situation): the client's ask in 1 line, the client's constraints in 3 bullets, the client's stakeholders in 3 bullets\n- [ ] Slide 3 (scope): in-scope in 5 bullets, out-of-scope in 5 bullets (MECE-checked)\n- [ ] Slide 4 (team and timeline): team in a table (name, role, seniority, allocation), timeline as a Gantt with milestones\n- [ ] Slide 5 (initial hypotheses): 3 hypotheses (each a pyramid tip), 3 risks (each with mitigation and owner)\n- [ ] Every slide has a takeaway title (conclusion, not topic)\n- [ ] Every slide has a footnote (source, version, date)\n- [ ] The deck passes the 'so what' test: every takeaway title is an imperative\n- [ ] The deck is reviewed by the associate for MECE and pyramid\n- [ ] The deck is reviewed by the EM for tone and structure\n- [ ] The deck is reviewed by the partner at the partner review\n\nOut of scope:\n- Building the analysis (separate workstreams, separate tickets)\n- Building the steerco deck (separate ticket, post-analysis)\n- Client-facing polish (separate ticket, post-partner-review)",
        "acceptanceCriteria": [
            "Deck is in /cases/market-entry/decks/01_kickoff.md",
            "Slide 1 (cover): client, project, date, team, version, status",
            "Slide 2 (client situation): ask, constraints, stakeholders",
            "Slide 3 (scope): in-scope, out-of-scope (MECE)",
            "Slide 4 (team and timeline): team table, Gantt timeline",
            "Slide 5 (hypotheses): 3 hypotheses (pyramid tips), 3 risks",
            "Every slide has a takeaway title (imperative, not topic)",
            "Every slide has a footnote (source, version, date)",
            "Deck passes the 'so what' test",
            "Deck is reviewed by associate for MECE and pyramid",
            "Deck is reviewed by EM for tone and structure",
            "Deck is reviewed by partner at partner review"
        ],
        "resources": [
            "/cases/market-entry/decks/ (the decks directory)",
            "The case scope document from the partner: /cases/market-entry/scope.md",
            "The team allocation from the staffing: /handbook/staffing-2026-Q3.md",
            "The case template: /handbook/templates/case-kickoff-deck.md",
            "The associate (work-stream lead)",
            "The EM (case-team lead)",
            "The partner (final reviewer at the partner review)"
        ],
        "trackSlug": "consulting",
        "levelName": "intern",
        "background": "The case team is kicking off a market-entry engagement for a European specialty chemicals client. The first deliverable is a 5-slide kickoff deck for the partner review. The deck is the case's social contract. The deck is the input to the case kickoff with the client."
    },
    {
        "title": "Build the steerco synthesis deck (10 slides, 24-hour pre-read)",
        "type": "Deck",
        "priority": "P0",
        "difficulty": 4,
        "estimatedHours": 16,
        "description": "The case team is at the 4-week mark of a market-entry engagement. The deliverable is the steerco synthesis deck: 10 slides, the 24-hour pre-read, the input to the steerco decision. The deck must be pyramid-first: slide 1 is the recommendation, slides 2-4 are the 3 reasons, slides 5-8 are the evidence, slide 9 is the synthesis, slide 10 is the ask. The deck must pass MECE on every taxonomy. The deck must pass the 'so what' test on every slide. The deck must be footnoted on every chart. The deck is the work product. The deck is the case's deliverable.\n\nAcceptance criteria:\n- [ ] Deck is in `/cases/market-entry/decks/02_steerco.md` as 10 Markdown slides\n- [ ] Slide 1 (recommendation): the 'so what' — 1 line, imperative, the action the client should take\n- [ ] Slides 2-4 (reasons): 3 reasons the recommendation is true, each a pyramid tip\n- [ ] Slides 5-8 (evidence): the 4 pieces of evidence supporting the reasons, each footnoted\n- [ ] Slide 9 (synthesis): the recommendation, the reasons, the risks, the softer-than-that\n- [ ] Slide 10 (ask): the single imperative, owner, deadline, done looks like\n- [ ] Every slide has a takeaway title in the top band (conclusion, not topic)\n- [ ] Every slide has a chart or matrix in the body\n- [ ] Every chart has a footnote (source, dataset version, sample size, methodology, date)\n- [ ] The deck passes the MECE test on every taxonomy (3 reasons, 4 pieces of evidence, 3 risks)\n- [ ] The deck passes the 'so what' test on every slide (every takeaway is a verb)\n- [ ] The deck is reviewed by the associate for arithmetic and source quality\n- [ ] The deck is reviewed by the EM for MECE and pyramid\n- [ ] The deck is reviewed by the partner at the partner review\n- [ ] The deck is approved (LGTM) by the partner before shipping to the client\n- [ ] The deck is shipped 24 hours before the steerco (not 23, not 22)\n\nOut of scope:\n- Building the analysis workstreams (already complete, separate workstreams)\n- The steerco facilitation (separate ticket, EM-led)\n- The post-steerco follow-up (separate ticket, post-decision)",
        "acceptanceCriteria": [
            "Deck is in /cases/market-entry/decks/02_steerco.md",
            "Slide 1 (recommendation): 1 line, imperative",
            "Slides 2-4 (reasons): 3 reasons, each a pyramid tip",
            "Slides 5-8 (evidence): 4 pieces of evidence, each footnoted",
            "Slide 9 (synthesis): recommendation, reasons, risks, softer-than-that",
            "Slide 10 (ask): imperative, owner, deadline, done looks like",
            "Every slide has a takeaway title (conclusion, not topic)",
            "Every slide has a chart or matrix",
            "Every chart has a footnote (source, version, sample, methodology, date)",
            "Deck passes MECE test on every taxonomy",
            "Deck passes 'so what' test on every slide",
            "Deck is reviewed by associate for arithmetic",
            "Deck is reviewed by EM for MECE and pyramid",
            "Deck is reviewed by partner at partner review",
            "Deck is approved (LGTM) by partner before shipping",
            "Deck ships 24 hours before steerco"
        ],
        "resources": [
            "/cases/market-entry/decks/ (the decks directory)",
            "The analysis workstreams: 01_competitive_landscape.md, 02_market_sizing.md, 03_financial_model.md\n- The synthesis template: /handbook/templates/synthesis-deck.md",
            "The pre-read checklist: /handbook/preread-checklist.md",
            "The associate (work-stream lead)",
            "The EM (case-team lead, synthesis owner)",
            "The partner (final approver)"
        ],
        "trackSlug": "consulting",
        "levelName": "junior",
        "background": "The case team is at the 4-week mark of a market-entry engagement. The deliverable is the steerco synthesis deck: 10 slides, the 24-hour pre-read, the input to the steerco decision. The deck must be pyramid-first, MECE-checked, so-what-tested, footnoted."
    },
    {
        "title": "Build the DCF model for the 3 acquisition targets (3 scenarios per target)",
        "type": "Model",
        "priority": "P1",
        "difficulty": 3,
        "estimatedHours": 12,
        "description": "The case team is evaluating 3 acquisition targets for a European specialty chemicals client. The deliverable is a DCF model for each of the 3 targets, with 3 scenarios per target (base, upside, downside). The model outputs enterprise value, equity value, IRR, and payback period. The model is the input to the acquisition recommendation. The model must be footnoted on every input. The model must be sensitivity-tested on the 3 most-uncertain assumptions. The model is reproducible: the same inputs produce the same outputs.\n\nAcceptance criteria:\n- [ ] Model is in `/cases/market-entry/analysis/03_dcf_model.md` with 3 tables (one per target)\n- [ ] Each target has 3 scenarios: base, upside, downside\n- [ ] Each scenario has 5-year revenue projection, 5-year EBITDA projection, 5-year free cash flow projection\n- [ ] Each scenario has WACC (with the build-up: risk-free rate, equity risk premium, beta, cost of debt, capital structure)\n- [ ] Each scenario has terminal growth rate (with the rationale: GDP growth, industry growth, market share)\n- [ ] Each scenario outputs: enterprise value, equity value (EV - net debt), IRR, payback period\n- [ ] Each scenario is sensitivity-tested on WACC (±1%), terminal growth (±0.5%), and EBITDA margin (±200 bps)\n- [ ] Every input is footnoted: source, document, page, date, dataset version\n- [ ] Every assumption is explicit: vintage, geography, business unit\n- [ ] Model is reviewed by the associate for arithmetic (no formula errors)\n- [ ] Model is reviewed by the EM for source quality and MECE compliance\n- [ ] Model is reviewed by the partner at the next partner review\n- [ ] Model is reproducible: same inputs → same outputs\n\nOut of scope:\n- Building the competitive landscape (separate ticket)\n- Building the market sizing (separate ticket)\n- Building the steerco deck (separate ticket, synthesis workstream)\n- The deal structure / financing (separate ticket, post-recommendation)",
        "acceptanceCriteria": [
            "Model is in /cases/market-entry/analysis/03_dcf_model.md",
            "3 targets, each with 3 scenarios (base, upside, downside)",
            "Each scenario has 5-year revenue, EBITDA, FCF projections",
            "Each scenario has WACC build-up",
            "Each scenario has terminal growth rate with rationale",
            "Each scenario outputs EV, equity value, IRR, payback",
            "Sensitivity: WACC ±1%, terminal growth ±0.5%, EBITDA ±200bps",
            "Every input is footnoted",
            "Every assumption is explicit",
            "Model is reviewed by associate for arithmetic",
            "Model is reviewed by EM for source quality and MECE",
            "Model is reviewed by partner at next partner review",
            "Model is reproducible"
        ],
        "resources": [
            "/cases/market-entry/analysis/ (the analysis directory)",
            "The 3 targets' most recent annual reports and audited financials (FY2022-FY2024)",
            "The 3 targets' most recent investor presentations (FY2024)",
            "The WACC build-up inputs: Damodaran's industry beta data, the client's WACC policy",
            "The DCF template: /handbook/templates/dcf-model.md",
            "The associate (work-stream lead for the finance workstream)",
            "The EM (case-team lead, approving the model)",
            "The partner (final reviewer at the next partner review)"
        ],
        "trackSlug": "finance",
        "levelName": "intern",
        "background": "The case team is evaluating 3 acquisition targets for a European specialty chemicals client. The deliverable is a DCF model for each target, with 3 scenarios per target. The model outputs EV, equity value, IRR, and payback period. The model is the input to the acquisition recommendation."
    },
    {
        "title": "Build the LBO model for the recommended acquisition (5-year hold, 3 leverage scenarios)",
        "type": "Model",
        "priority": "P0",
        "difficulty": 4,
        "estimatedHours": 16,
        "description": "The case team has narrowed the acquisition universe to 1 recommended target. The deliverable is an LBO model with a 5-year hold, 3 leverage scenarios (4x, 5x, 6x net debt / EBITDA), and 2 exit scenarios (strategic sale, IPO). The model outputs IRR to the sponsor, IRR to the management team, MOIC, and the management equity stake at exit. The model is the input to the deal structure recommendation. The model is footnoted on every input. The model is sensitivity-tested on the 3 most-uncertain assumptions.\n\nAcceptance criteria:\n- [ ] Model is in `/cases/market-entry/analysis/04_lbo_model.md`\n- [ ] 5-year hold: 2026 entry, 2031 exit\n- [ ] 3 leverage scenarios: 4x, 5x, 6x net debt / EBITDA at entry\n- [ ] 2 exit scenarios: strategic sale, IPO\n- [ ] Combined: 6 scenarios (3 leverage × 2 exit)\n- [ ] Each scenario has: entry EV, entry equity check, debt schedule (5-year), interest schedule, mandatory amortization, cash sweep\n- [ ] Each scenario has: exit EV (with exit multiple assumption), exit equity value, management rollover, sponsor proceeds\n- [ ] Each scenario outputs: IRR (sponsor), IRR (management), MOIC (sponsor), MOIC (management), management equity % at exit\n- [ ] Sensitivity: entry multiple (±1x), exit multiple (±1x), EBITDA growth (±200 bps)\n- [ ] Every input is footnoted: source, document, page, date, dataset version\n- [ ] Every assumption is explicit: vintage, geography, leverage definition, exit multiple rationale\n- [ ] Model is reviewed by the associate for arithmetic (no formula errors)\n- [ ] Model is reviewed by the EM for source quality and MECE compliance\n- [ ] Model is reviewed by the partner at the partner review\n- [ ] Model is approved (LGTM) by the partner before it goes into the steerco deck\n- [ ] Model is reproducible: same inputs → same outputs\n\nOut of scope:\n- The DCF model (separate ticket, completed)\n- The competitive landscape (separate ticket, completed)\n- The steerco deck (separate ticket, synthesis workstream)\n- The deal documentation (separate ticket, post-recommendation)",
        "acceptanceCriteria": [
            "Model is in /cases/market-entry/analysis/04_lbo_model.md",
            "5-year hold: 2026 entry, 2031 exit",
            "3 leverage scenarios: 4x, 5x, 6x",
            "2 exit scenarios: strategic, IPO",
            "6 combined scenarios",
            "Each scenario has entry EV, equity check, debt schedule, interest, sweep",
            "Each scenario has exit EV, equity, management rollover, sponsor proceeds",
            "Each scenario outputs IRR, MOIC (sponsor and management), management equity %",
            "Sensitivity: entry multiple ±1x, exit multiple ±1x, EBITDA growth ±200bps",
            "Every input is footnoted",
            "Every assumption is explicit",
            "Model is reviewed by associate for arithmetic",
            "Model is reviewed by EM for source quality and MECE",
            "Model is reviewed by partner at partner review",
            "Model is approved (LGTM) by partner",
            "Model is reproducible"
        ],
        "resources": [
            "/cases/market-entry/analysis/ (the analysis directory)",
            "The recommended target's audited financials and projections\n- The recent LBO precedents: PitchBook, Preqin, Mergermarket (subscriptions via /handbook/sources.md)",
            "The debt market data: Leveraged Finance data, LCD (subscription via /handbook/sources.md)",
            "The LBO template: /handbook/templates/lbo-model.md",
            "The associate (work-stream lead for the finance workstream)",
            "The EM (case-team lead, approving the model)",
            "The partner (final approver)"
        ],
        "trackSlug": "finance",
        "levelName": "junior",
        "background": "The case team has narrowed the acquisition universe to 1 recommended target. The deliverable is an LBO model with a 5-year hold, 3 leverage scenarios, and 2 exit scenarios. The model outputs IRR and MOIC to the sponsor and the management team. The model is the input to the deal structure recommendation."
    }
]

# Write each ticket
out_dir = r'C:\Users\arjun\Downloads\dreamclerkv2\content\companies\meridian\ticket-templates'
os.makedirs(out_dir, exist_ok=True)
for t in tickets:
    track = t['trackSlug']
    level = t['levelName']
    fn = f'{level}-{track}-{t["title"].lower().replace(" ", "-").replace(",", "").replace("(", "").replace(")", "").replace("/", "-")[:60]}.json'
    # Simplify filename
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
