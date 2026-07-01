// backend-mvp/api/certificate.js
// Certificate generation: SHA-256 hash, PDF, verify endpoint

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const CERTS_DIR = path.join(__dirname, '../storage/certs');
if (!fs.existsSync(CERTS_DIR)) fs.mkdirSync(CERTS_DIR, { recursive: true });

// Canonical JSON stringify (sorted keys)
function canonicalize(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) {
    return '[' + obj.map(canonicalize).join(',') + ']';
  }
  const keys = Object.keys(obj).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalize(obj[k])).join(',') + '}';
}

// Compute SHA-256 hash of the canonical certificate
function hashCertificate(cert) {
  const canonical = canonicalize(cert);
  return 'sha256:' + crypto.createHash('sha256').update(canonical).digest('hex');
}

// Issue a certificate
function issueCertificate({ userName, jobResults, jobs, track = 'Backend Engineering' }) {
  const cert = {
    id: 'cert-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    issuedAt: new Date().toISOString(),
    recipient: userName,
    track: track,
    level: 'Intern',
    company: 'Nexara',
    totalJobs: jobs.length,
    totalTests: jobs.length * 5,
    jobsCompleted: Object.values(jobResults).filter(r => r.score.passed === r.score.total).length,
    jobResults: jobs.map(job => ({
      id: job.id,
      title: job.title,
      passed: jobResults[job.id] ? jobResults[job.id].score.passed : 0,
      total: jobResults[job.id] ? jobResults[job.id].score.total : 5,
      tests: jobResults[job.id] ? jobResults[job.id].results : [],
    })),
  };

  cert.hash = hashCertificate(cert);
  cert.canonicalJson = canonicalize(cert);

  // Save to disk
  const filePath = path.join(CERTS_DIR, cert.id + '.json');
  fs.writeFileSync(filePath, JSON.stringify(cert, null, 2));

  return cert;
}

// Get a certificate by ID
function getCertificate(certId) {
  const filePath = path.join(CERTS_DIR, certId + '.json');
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

// Verify a certificate (re-compute hash, compare)
function verifyCertificate(certId) {
  const cert = getCertificate(certId);
  if (!cert) return { valid: false, error: 'Certificate not found' };

  // Recompute hash from canonical JSON (excluding the hash field itself)
  const certWithoutHash = { ...cert };
  delete certWithoutHash.hash;
  delete certWithoutHash.canonicalJson;
  const recomputed = hashCertificate(certWithoutHash);

  return {
    valid: recomputed === cert.hash,
    cert,
    recomputedHash: recomputed,
    storedHash: cert.hash,
  };
}

module.exports = { issueCertificate, getCertificate, verifyCertificate, hashCertificate, canonicalize };