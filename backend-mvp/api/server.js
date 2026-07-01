// backend-mvp/api/server.js
// Minimal Express API for the Backend MVP
const express = require('express');
const { runJob } = require('../test-runner/run-job');
const { runJob: runFrontendJob, PROBLEMS: FE_PROBLEMS } = require('../frontend/run-job');
const { runJob: runAIJob, PROBLEMS: AI_PROBLEMS } = require('../ai/run-job');
const { issueCertificate, getCertificate, verifyCertificate } = require('./certificate');
const { generatePdf, pdfPathFor, PDFS_DIR } = require('./pdf-cert');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());

const JOBS = [
  { id: 'job-1-jwt-refresh', title: 'Fix JWT refresh loop' },
  { id: 'job-2-rate-limiter', title: 'Build a rate limiter' },
  { id: 'job-3-sql-index', title: 'Optimize a slow SQL query' },
  { id: 'job-4-idempotency', title: 'Implement idempotency for POST /refunds' },
];

const FE_JOBS = [
  { id: 'job-5-todolist', title: 'Fix TodoList — items not removing' },
  { id: 'job-6-searchbar', title: 'Fix SearchBar — debounce broken' },
  { id: 'job-7-form-validation', title: 'Fix form validation — submit on invalid' },
  { id: 'job-8-useeffect-loop', title: 'Fix useEffect — infinite loop' },
];

const AI_JOBS = [
  { id: 'job-9-data-cleaner', title: 'Fix data cleaner — whitespace, casing, nulls' },
  { id: 'job-10-one-hot-encode', title: 'Fix one-hot encode — wrong column index' },
  { id: 'job-11-train-test-split', title: 'Fix train_test_split — seeding + split ratio' },
  { id: 'job-12-accuracy-metrics', title: 'Fix compute_metrics — precision/recall denominators swapped' },
];

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', service: 'backend-mvp', timestamp: new Date().toISOString() });
});

// Get all jobs
app.get('/jobs', (req, res) => {
  res.json({ jobs: JOBS });
});

// Get a specific job (with problem description)
app.get('/jobs/:jobId', (req, res) => {
  const jobId = req.params.jobId;
  try {
    const problem = require(path.resolve(__dirname, `../problems/${jobId}.js`));
    res.json({
      id: jobId,
      title: problem.title,
      spec: problem.spec,
      brokenCode: problem.brokenCode || null,
    });
  } catch (e) {
    res.status(404).json({ error: 'Job not found' });
  }
});

// Submit code for testing
app.post('/submit/:jobId', async (req, res) => {
  const { jobId } = req.params;
  const { code } = req.body;

  try {
    const result = await runJob(jobId, code);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Issue a certificate (only if all 4 jobs passed)
app.post('/certificate', (req, res) => {
  const { userName, jobResults } = req.body;
  if (!userName) return res.status(400).json({ error: 'userName required' });

  // Check all jobs passed
  const allPassed = JOBS.every(j => jobResults[j.id] && jobResults[j.id].score.passed === jobResults[j.id].score.total);
  if (!allPassed) return res.status(400).json({ error: 'All jobs must be passed to issue a certificate' });

  const cert = issueCertificate({ userName, jobResults, jobs: JOBS });
  res.json({ ...cert, pdfUrl: `/certificate/${cert.id}/pdf` });
});

// Verify a certificate (public) - HTML page
app.get('/verify/:certId', (req, res) => {
  res.sendFile(path.join(__dirname, '../web/verify.html'));
});

// Download a certificate as PDF
app.get('/certificate/:certId/pdf', async (req, res) => {
  const certId = req.params.certId;
  const certPath = path.join(__dirname, '../storage/certs', certId + '.json');
  if (!fs.existsSync(certPath)) {
    return res.status(404).json({ error: 'Certificate not found' });
  }

  const pdfPath = pdfPathFor(certId);
  // Cache hit: serve from disk
  if (fs.existsSync(pdfPath)) {
    res.set('Content-Type', 'application/pdf');
    res.set('Content-Disposition', `inline; filename="dreamclerk-${certId}.pdf"`);
    return res.sendFile(pdfPath);
  }

  // Cache miss: generate
  try {
    const cert = JSON.parse(fs.readFileSync(certPath, 'utf8'));
    const origin = `${req.protocol}://${req.get('host')}`;
    const buf = await generatePdf(cert, origin);
    fs.writeFileSync(pdfPath, buf);
    res.set('Content-Type', 'application/pdf');
    res.set('Content-Disposition', `inline; filename="dreamclerk-${certId}.pdf"`);
    res.send(buf);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Verify a certificate (public) - JSON API
app.get('/verify/:certId/json', (req, res) => {
  const result = verifyCertificate(req.params.certId);
  if (!result.valid && result.error === 'Certificate not found') {
    return res.status(404).json({ error: 'Certificate not found' });
  }
  res.json(result);
});

// Serve static files (for web interface)
app.use('/static', express.static(path.join(__dirname, '../web')));

// ============ FRONTEND TRACK ============

// List all frontend jobs
app.get('/fe/jobs', (req, res) => {
  res.json({ jobs: FE_JOBS });
});

// Get a specific frontend job
app.get('/fe/jobs/:jobId', (req, res) => {
  const jobId = req.params.jobId;
  try {
    const problem = FE_PROBLEMS[jobId]();
    res.json({
      id: jobId,
      title: problem.title,
      spec: problem.spec,
      brokenCode: problem.brokenCode,
    });
  } catch (e) {
    res.status(404).json({ error: 'Frontend job not found' });
  }
});

// Submit frontend code
app.post('/fe/submit/:jobId', async (req, res) => {
  const { jobId } = req.params;
  const { code } = req.body;
  try {
    const result = await runFrontendJob(jobId, code);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Issue frontend certificate
app.post('/fe/certificate', (req, res) => {
  const { userName, jobResults } = req.body;
  if (!userName) return res.status(400).json({ error: 'userName required' });
  const allPassed = FE_JOBS.every(j => jobResults[j.id] && jobResults[j.id].score.passed === jobResults[j.id].score.total);
  if (!allPassed) return res.status(400).json({ error: 'All jobs must be passed to issue a certificate' });
  const cert = issueCertificate({ userName, jobResults, jobs: FE_JOBS, track: 'Frontend Engineering' });
  res.json({ ...cert, pdfUrl: `/certificate/${cert.id}/pdf` });
});

// Frontend workspace UI
app.get('/fe/app', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/web/frontend.html'));
});

// ============ AI / ML TRACK ============

// List all AI jobs
app.get('/ai/jobs', (req, res) => {
  res.json({ jobs: AI_JOBS });
});

// Get a specific AI job
app.get('/ai/jobs/:jobId', (req, res) => {
  const jobId = req.params.jobId;
  try {
    const problem = AI_PROBLEMS[jobId]();
    res.json({
      id: jobId,
      title: problem.title,
      spec: problem.spec,
      brokenCode: problem.brokenCode,
    });
  } catch (e) {
    res.status(404).json({ error: 'AI job not found' });
  }
});

// Submit AI code
app.post('/ai/submit/:jobId', async (req, res) => {
  const { jobId } = req.params;
  const { code } = req.body;
  try {
    const result = await runAIJob(jobId, code);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Issue AI certificate
app.post('/ai/certificate', (req, res) => {
  const { userName, jobResults } = req.body;
  if (!userName) return res.status(400).json({ error: 'userName required' });
  const allPassed = AI_JOBS.every(j => jobResults[j.id] && jobResults[j.id].score.passed === jobResults[j.id].score.total);
  if (!allPassed) return res.status(400).json({ error: 'All jobs must be passed to issue a certificate' });
  const cert = issueCertificate({ userName, jobResults, jobs: AI_JOBS, track: 'AI Engineering' });
  res.json({ ...cert, pdfUrl: `/certificate/${cert.id}/pdf` });
});

// AI workspace UI
app.get('/ai/app', (req, res) => {
  res.sendFile(path.join(__dirname, '../ai/web/ai.html'));
});

// Landing page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../web/landing.html'));
});

// Workspace UI
app.get('/app', (req, res) => {
  res.sendFile(path.join(__dirname, '../web/index.html'));
});

app.listen(3010, () => {
  console.log('Backend MVP API running on http://localhost:3010');
});