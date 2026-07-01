# DreamClerk MVP — Days 1, 2, 3, 4

**Three tracks live.** Backend (Node.js), Frontend (React), and AI/ML (Python via Pyodide). 12 hand-written problems. 60 hidden tests. Verifiable certificates with PDF downloads and QR codes.

## Run it

```bash
cd backend-mvp
npm install
node api/server.js
```

Then open:
- `http://localhost:3010/` — landing page (pick a track)
- `http://localhost:3010/app` — Backend workspace
- `http://localhost:3010/fe/app` — Frontend workspace
- `http://localhost:3010/ai/app` — AI/ML workspace
- `http://localhost:3010/verify/<certId>` — public verify page + PDF download

## What's real

- 12 hand-written problems with realistic fintech + SaaS + AI scenarios
- 60 hand-written test cases (5 per problem) that actually run user code
- Backend runs in a real Node.js sandbox via Web Workers
- Frontend runs in real React 18, real JSDOM, real DOM assertions
- AI/ML runs in real Python 3.11 (Pyodide WASM), real numpy
- Broken code FAILS tests. Fixed code PASSES. Stubs fail at 0/5.
- Cert hash is real SHA-256 of canonical JSON
- **NEW**: PDF certificates with QR code for verification, tamper detection
- Tamper detection: change the cert file, verify returns `false`

## Tracks

### Backend (Node.js, Intern at Nexara SaaS)
- **Job 1**: Fix JWT refresh loop (broken: 2/5, fixed: 5/5)
- **Job 2**: Build a rate limiter (broken: 0/5 stub, fixed: 5/5)
- **Job 3**: Optimize a slow SQL query (broken: 0/5, fixed: 5/5)
- **Job 4**: Implement idempotency for POST /refunds (broken: 0/5, fixed: 5/5)

### Frontend (React, Intern at Nexara SaaS)
- **Job 5**: Fix TodoList — items not removing (broken: 3/5, fixed: 5/5)
- **Job 6**: Fix SearchBar — debounce broken (broken: 4/5, fixed: 5/5)
- **Job 7**: Fix form validation — submit on invalid (broken: 3/5, fixed: 5/5)
- **Job 8**: Fix useEffect — infinite loop (broken: 2/5, fixed: 5/5)

### AI / ML (Python, Intern at Orbit Labs AI research)
- **Job 9**: Fix data cleaner — whitespace, casing, nulls (broken: 0/5, fixed: 5/5)
- **Job 10**: Fix one-hot encode — wrong column index (broken: 1/5, fixed: 5/5)
- **Job 11**: Fix train_test_split — seeding + split ratio (broken: 4/5, fixed: 5/5)
- **Job 12**: Fix compute_metrics — precision/recall denominators swapped (broken: 4/5, fixed: 5/5)

## File structure

```
backend-mvp/
├── api/
│   ├── server.js          ← Express API (4 track blocks)
│   ├── certificate.js     ← Cert issuance + verification
│   └── pdf-cert.js        ← NEW: PDF generation with PDFKit + QR code
├── problems/              ← Day 1: Backend problems (job-1..4)
├── test-runner/           ← Day 1: Node.js Web Worker sandbox
├── test-solutions/        ← Day 1: Verified fixed solutions
├── frontend/              ← Day 2: Frontend track
│   ├── runner.js          ← JSDOM + React 18 runner
│   ├── problems/          ← Frontend problems (job-5..8)
│   ├── test-solutions/    ← Verified .jsx solutions
│   └── web/frontend.html  ← /fe/app workspace UI
├── ai/                    ← Day 3: AI/ML track
│   ├── runner.js          ← Pyodide + numpy runner
│   ├── problems/          ← AI problems (job-9..12)
│   ├── test-solutions/    ← Verified .py solutions
│   └── web/ai.html        ← /ai/app workspace UI
├── web/                   ← Landing, Backend workspace, Verify page
│   ├── landing.html       ← Shows all 3 tracks, PDFs exist
│   ├── index.html
│   └── verify.html        ← NEW: PDF download button
└── storage/
    ├── certs/             ← Issued certificates (JSON + PDFs)
    └── pdfs/              ← NEW: Cached PDF certificates
```

## Certificate workflow

1. **Issue a cert** — POST `/certificate`, `/fe/certificate`, or `/ai/certificate`
   - Returns JSON with `id`, `hash`, `track`, and NEW `pdfUrl` field
2. **Verify cert** — GET `/verify/:certId` (HTML) or `/verify/:certId/json` (JSON)
   - Compares stored hash vs recomputed hash
3. **Download PDF** — GET `/certificate/:certId/pdf`
   - Returns a PDF file (cached if already generated)
   - Recipient name, track, jobs list, SHA-256 hash, QR code

## Track comparison

| | Backend (Day 1) | Frontend (Day 2) | AI/ML (Day 3) |
|---|---|---|---|
| Test runner | Node.js Web Worker | JSDOM + React 18 | Pyodide (Python WASM) |
| User code format | CommonJS | JSX (Babel-transpiled) | Python 3.11 |
| Test execution | `requireFresh(code)` in Module | `React.createRoot` + `act` | `pyodide.runPython` + function call |
| What tests check | Function return values | Real DOM (text, classes, clicks) | Function output (lists, dicts, numpy arrays) |
| Failure mode | Throws / wrong value | DOM doesn't update / infinite loop | Wrong return value / exception |
| Cold start | ~0.5s | ~1s | ~10s (first run) |
| Subsequent runs | ~0.5s | ~0.5s | ~2s (numpy cached) |
| Certificate | JSON + PDF (cache: ~7KB) | JSON + PDF (cache: ~7KB) | JSON + PDF (cache: ~7KB) |

All three reuse the same cert module — different `track` field, same SHA-256 hash, same tamper detection, same PDF generation.

## Run the full audit

```bash
# All 12 fixed solutions in one go
node -e "
const fs = require('fs');
const beRun = require('./test-runner/run-job').runJob;
const feRun = require('./frontend/run-job').runJob;
const aiRun = require('./ai/run-job').runJob;
(async () => {
  const be = ['job-1-jwt-refresh','job-2-rate-limiter','job-3-sql-index','job-4-idempotency'];
  const fe = ['job-5-todolist','job-6-searchbar','job-7-form-validation','job-8-useeffect-loop'];
  const ai = ['job-9-data-cleaner','job-10-one-hot-encode','job-11-train-test-split','job-12-accuracy-metrics'];
  for (const j of be) {
    const code = fs.readFileSync('./test-solutions/' + j.split('-')[1] + '-fixed.js', 'utf8');
    const r = await beRun(j, code);
    console.log(j, r.score.passed + '/' + r.score.total);
  }
  for (const j of fe) {
    const code = fs.readFileSync('./frontend/test-solutions/' + j.split('-')[1] + '-fixed.jsx', 'utf8');
    const r = await feRun(j, code);
    console.log(j, r.score.passed + '/' + r.score.total);
  }
  for (const j of ai) {
    const code = fs.readFileSync('./ai/test-solutions/' + j.split('-')[1] + '-fixed.py', 'utf8');
    const r = await aiRun(j, code);
    console.log(j, r.score.passed + '/' + r.score.total);
  }
})();
"

# PDF generation test
curl http://localhost:3010/certificate/<certId>/pdf > /tmp/cert.pdf
file /tmp/cert.pdf  # Should be PDF
```

## What's NOT here yet

- No user accounts (just name + cert)
- No AI code review (we use deterministic tests, not LLM vibes)
- No Polygon blockchain anchor
- No PDF cert styling (clean but basic)
- No polished design / animations (function over form)

## Why this cut was honest

Each day we shipped a real, working track — not a demo. Day 1 was 1 track. Day 2 added a 2nd. Day 3 added a 3rd. Day 4 added PDF certs. All on the same cert module. Each track passes its own broken-vs-fixed test, and all three regression tests pass together. The 4-day prototype is done.

Each cert is verifiable via SHA-256 hash (detect tampering) and includes a QR code to the public verify page. The PDF is generated on-demand, cached, and identical for all 3 tracks.
