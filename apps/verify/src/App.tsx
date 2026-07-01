// apps/verify/src/App.tsx
// Public certificate verification page for recruiters.

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';

// Types
interface CertificateMetrics {
  onTimeDeliveryRate: number;
  firstPassApprovalRate: number;
  reviewScoreAverage: number;
  sprintsCompleted: number;
  totalSubmissions: number;
  totalXP: number;
}

interface CertificateData {
  id: string;
  hash: string;
  qrPayload: string;
  issuedAt: string;
  tier: string;
  metrics: CertificateMetrics;
  iwr?: IWRData;
  user: {
    name: string;
    email?: string;
  };
  track: {
    name: string;
  };
  level: {
    name: string;
    ordinal: number;
  };
  company: {
    name: string;
  };
  capstone: {
    id: string;
    title: string;
    brief: string;
    tier: string;
  };
  verificationUrl: string;
  // W4.8 — on-chain anchor. Present when the API persists chainId/network/
  // txHash/anchoredAt (set by commitAnchor() at issue time). When
  // isPlaceholder is true, the tx hash is a deterministic local computation,
  // not a real on-chain transaction — the UI labels it accordingly.
  anchor?: {
    chainId: number;
    network: string; // "polygon-amoy" | "polygon-mainnet"
    txHash: string;
    anchoredAt: string;
    polygonscanUrl: string;
    isPlaceholder: boolean;
  };
}

interface VerificationResponse {
  valid: boolean;
  verifiedAt?: string;
  reason?: string;
  certificate?: CertificateData;
}

// Constants
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3010') + '/api';

// Tier colors
const tierStyles = {
  pass: 'bg-ink-100 text-ink-800 border-ink-300',
  merit: 'bg-ink-100 text-ink-800 border-ink-300',
  distinction: 'bg-ink-100 text-ink-800 border-ink-300',
};

const tierLabels = {
  pass: 'Pass',
  merit: 'Merit',
  distinction: 'Distinction',
};

const tierColors = {
  pass: 'text-ink-600',
  merit: 'text-ink-600',
  distinction: 'text-ink-600',
};

// Phase 6A — IWR (Industry-Workforce-Readiness) score.
// A 0-100 score derived from on-time delivery, first-pass approval,
// review score, sprint tenure, and XP depth. Computed server-side in
// apps/api/src/lib/cert-hash.ts::computeIWR. The verify page is a
// recruiter-facing surface, so we render the band and the score
// prominently, with the breakdown on hover/drill-down.
interface IWRData {
  score: number;
  band: 'foundational' | 'proficient' | 'advanced' | 'expert';
  breakdown: {
    onTime: number;
    firstPass: number;
    reviewScore: number;
    sprintTenure: number;
    xpDepth: number;
  };
  weights: {
    onTime: number;
    firstPass: number;
    reviewScore: number;
    sprintTenure: number;
    xpDepth: number;
  };
}

const iwrBandLabels: Record<IWRData['band'], string> = {
  foundational: 'Foundational',
  proficient: 'Proficient',
  advanced: 'Advanced',
  expert: 'Expert',
};

const iwrBandColors: Record<IWRData['band'], string> = {
  foundational: 'bg-ink-100 text-ink-800 border-ink-300',
  proficient: 'bg-ink-100 text-ink-800 border-ink-300',
  advanced: 'bg-ink-100 text-ink-800 border-ink-300',
  expert: 'bg-ink-100 text-ink-800 border-ink-300',
};

function IWRBadge({ iwr }: { iwr: IWRData }) {
  return (
    <div className="border border-ink-200 rounded-lg p-4 bg-white" data-testid="iwr-badge">
      <div className="flex items-baseline justify-between mb-2">
        <div className="text-xs uppercase tracking-wide text-ink-500">Industry-Workforce Readiness</div>
        <div className={`px-2 py-0.5 rounded-full text-xs font-medium border ${iwrBandColors[iwr.band]}`}>
          {iwrBandLabels[iwr.band]}
        </div>
      </div>
      <div className="flex items-baseline gap-2">
        <div className="text-4xl font-semibold text-ink-900 tabular-nums" data-testid="iwr-score">
          {iwr.score}
        </div>
        <div className="text-sm text-ink-500">/ 100</div>
      </div>
      <details className="mt-3">
        <summary className="text-xs text-ink-500 cursor-pointer hover:text-ink-700">
          How is this computed?
        </summary>
        <ul className="mt-2 text-xs text-ink-600 space-y-1">
          <li>On-time delivery: <span className="tabular-nums">{Math.round(iwr.breakdown.onTime * 100)}%</span> (weight {(iwr.weights.onTime * 100).toFixed(0)}%)</li>
          <li>First-pass approval: <span className="tabular-nums">{Math.round(iwr.breakdown.firstPass * 100)}%</span> (weight {(iwr.weights.firstPass * 100).toFixed(0)}%)</li>
          <li>Review score: <span className="tabular-nums">{Math.round(iwr.breakdown.reviewScore * 100)}%</span> (weight {(iwr.weights.reviewScore * 100).toFixed(0)}%)</li>
          <li>Sprint tenure: <span className="tabular-nums">{Math.round(iwr.breakdown.sprintTenure * 100)}%</span> (weight {(iwr.weights.sprintTenure * 100).toFixed(0)}%)</li>
          <li>XP depth: <span className="tabular-nums">{Math.round(iwr.breakdown.xpDepth * 100)}%</span> (weight {(iwr.weights.xpDepth * 100).toFixed(0)}%)</li>
        </ul>
      </details>
    </div>
  );
}

export default function App() {
  const [certId, setCertId] = useState<string>('');
  const [certificate, setCertificate] = useState<CertificateData | null>(null);
  const [valid, setValid] = useState<boolean | null>(null);
  const [verifiedAt, setVerifiedAt] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Render the QR code (PNG data URL) when a valid certificate arrives.
  useEffect(() => {
    if (!certificate) {
      setQrDataUrl('');
      return;
    }
    const payload = certificate.qrPayload || certificate.verificationUrl || certificate.id;
    QRCode.toDataURL(payload, { width: 200, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [certificate]);

  useEffect(() => {
    // Extract certificate ID from URL
    const path = window.location.pathname;
    const id = path.replace(/^\//, '').split('?')[0];
    if (id) {
      setCertId(id);
      verifyCertificate(id);
    }
  }, []);

  const verifyCertificate = async (id: string) => {
    setLoading(true);
    setError('');
    setValid(null);
    setCertificate(null);

    try {
      const response = await fetch(`${API_BASE_URL}/certificates/${id}/verify`);
      const data: VerificationResponse = await response.json();

      setValid(data.valid);
      setVerifiedAt(data.verifiedAt || '');
      setReason(data.reason || '');

      if (data.valid && data.certificate) {
        setCertificate(data.certificate);
      }
    } catch (err) {
      setError('Failed to load certificate. Please check the ID and try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCertIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCertId(e.target.value);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (certId.trim()) {
      verifyCertificate(certId.trim());
    }
  };

  const formatISODate = (iso: string) => {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const handleVerifyAnother = () => {
    setCertificate(null);
    setValid(null);
    setCertId('');
    setError('');
  };

  if (error && !certificate) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-ink-50">
        <div className="text-center max-w-md mx-auto p-6">
          <h1 className="text-2xl font-semibold text-ink-900 mb-4">
            Verification Error
          </h1>
          <p className="text-ink-600 mb-4">{error}</p>
          <button
            onClick={handleVerifyAnother}
            className="text-ink-600 hover:text-ink-800 underline"
          >
            Verify another certificate
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ink-50">
      {/* Header */}
      <header className="bg-white border-b border-ink-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-xl font-semibold text-ink-900">
              Verify Certificate — DreamClerk
            </h1>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!certificate && (
          <div className="space-y-6">
            {/* Search form */}
            <div className="bg-white rounded-lg shadow-sm border border-ink-200 p-6">
              <form onSubmit={handleSubmit} className="flex gap-3">
                <div className="flex-1">
                  <label htmlFor="certId" className="sr-only">
                    Certificate ID
                  </label>
                  <input
                    type="text"
                    id="certId"
                    value={certId}
                    onChange={handleCertIdChange}
                    placeholder="Enter certificate ID"
                    className="w-full px-4 py-2 border border-ink-300 rounded-md focus:outline-none focus:ring-2 focus:ring-ink-500 focus:border-ink-500"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || !certId.trim()}
                  className="px-6 py-2 bg-ink-600 text-white rounded-md hover:bg-ink-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {loading ? 'Verifying...' : 'Verify'}
                </button>
              </form>
            </div>

            {/* Loading state */}
            {loading && (
              <div className="bg-white rounded-lg shadow-sm border border-ink-200 p-8">
                <div className="flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-ink-600"></div>
                  <span className="ml-3 text-ink-600">Verifying certificate...</span>
                </div>
              </div>
            )}

            {/* Invalid certificate */}
            {valid === false && (
              <div className="bg-white rounded-lg shadow-sm border border-ink-200 p-8">
                <div className="text-center">
                  <div className="w-16 h-16 bg-ink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg
                      className="w-8 h-8 text-ink-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M6 18L18 6M6 6l12 12"
                      />
                    </svg>
                  </div>
                  <h2 className="text-xl font-semibold text-ink-900 mb-2">
                    Invalid Certificate
                  </h2>
                  <p className="text-ink-600 mb-4">
                    {reason === 'hash_mismatch'
                      ? 'Certificate hash mismatch — the certificate may be tampered with.'
                      : 'Certificate not found or invalid.'}
                  </p>
                  <p className="text-ink-600">
                    Please verify the certificate ID and try again.
                  </p>
                </div>
              </div>
            )}

            {/* Empty state */}
            {!loading && valid === null && !error && (
              <div className="bg-white rounded-lg shadow-sm border border-ink-200 p-8">
                <div className="text-center">
                  <div className="w-16 h-16 bg-ink-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg
                      className="w-8 h-8 text-ink-600"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <h2 className="text-xl font-semibold text-ink-900 mb-2">
                    Verify Certificate
                  </h2>
                  <p className="text-ink-600">
                    Enter a certificate ID to view the verified experience.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Certificate Display */}
        {certificate && valid && (
          <div className="space-y-8">
            {/* Header with verification status */}
            <div className="bg-gradient-to-r from-ink-600 to-ink-600 rounded-lg p-6 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-bold mb-1">
                    DreamClerk Verified Experience
                  </h1>
                  <p className="text-ink-100">
                    Verified on {formatISODate(verifiedAt)}
                  </p>
                </div>
                <div className="bg-white/20 backdrop-blur-sm rounded-lg px-3 py-1">
                  <span className="text-sm font-medium">
                    {tierLabels[certificate.tier as keyof typeof tierLabels]}{' '}
                    Certificate
                  </span>
                </div>
              </div>
            </div>

            {/* Main certificate content */}
            <div className="bg-white rounded-lg shadow-sm border border-ink-200 p-8">
              {/* User info */}
              <div className="mb-8 pb-8 border-b border-ink-200">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-ink-900 mb-1">
                      {certificate.user.name}
                    </h2>
                    <p className="text-ink-600">
                      {certificate.track.name} Engineer • {certificate.company.name}
                    </p>
                    <p className="text-sm text-ink-500 mt-1">
                      {certificate.level.name} Level • {certificate.level.ordinal} of 5
                    </p>
                  </div>
                  {certificate.iwr && (
                    <div className="mt-4 max-w-xs">
                      <IWRBadge iwr={certificate.iwr} />
                    </div>
                  )}
                  {certificate.user.email && (
                    <button
                      onClick={() => copyToClipboard(certificate.user.email!)}
                      className="text-sm text-ink-600 hover:text-ink-800 underline"
                    >
                      Copy email
                    </button>
                  )}
                </div>
              </div>

              {/* Capstone project */}
              <div className="mb-8">
                <h3 className="text-lg font-semibold text-ink-900 mb-3">
                  Capstone Project
                </h3>
                <div className="bg-ink-50 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`px-3 py-1 rounded-full text-sm font-medium ${tierStyles[certificate.capstone.tier as keyof typeof tierStyles]}`}
                    >
                      {tierLabels[certificate.capstone.tier as keyof typeof tierLabels]}{' '}
                      Project
                    </span>
                  </div>
                  <h4 className="text-lg font-medium text-ink-900 mb-2">
                    {certificate.capstone.title}
                  </h4>
                  <p className="text-ink-600 leading-relaxed">
                    {certificate.capstone.brief}
                  </p>
                </div>
              </div>

              {/* Performance metrics */}
              <div className="mb-8">
                <h3 className="text-lg font-semibold text-ink-900 mb-4">
                  Performance Metrics
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <MetricCard
                    title="On-Time Delivery"
                    value={`${Math.round(certificate.metrics.onTimeDeliveryRate * 100)}%`}
                  />
                  <MetricCard
                    title="First-Pass Approval"
                    value={`${Math.round(certificate.metrics.firstPassApprovalRate * 100)}%`}
                  />
                  <MetricCard
                    title="Average Review Score"
                    value={certificate.metrics.reviewScoreAverage.toFixed(1)}
                    suffix="/100"
                  />
                  <MetricCard
                    title="Sprints Completed"
                    value={certificate.metrics.sprintsCompleted.toString()}
                  />
                  <MetricCard
                    title="Total Submissions"
                    value={certificate.metrics.totalSubmissions.toString()}
                  />
                  <MetricCard
                    title="Total XP Earned"
                    value={certificate.metrics.totalXP.toString()}
                    suffix=" XP"
                  />
                </div>
              </div>

              {/* Certificate details */}
              <div className="mb-8 pt-6 border-t border-ink-200">
                <h3 className="text-lg font-semibold text-ink-900 mb-4">
                  Certificate Details
                </h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-ink-600">Certificate ID</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm">{certificate.id}</span>
                      <button
                        onClick={() => copyToClipboard(certificate.id)}
                        className="text-ink-600 hover:text-ink-800 underline text-sm"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-600">Issued on</span>
                    <span>{formatISODate(certificate.issuedAt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-600">Duration</span>
                    <span>12 weeks</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-600">Track</span>
                    <span>{certificate.track.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-600">Seniority Level</span>
                    <span>{certificate.level.name} (Level {certificate.level.ordinal})</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-600">Company</span>
                    <span>{certificate.company.name}</span>
                  </div>
                </div>
              </div>

              {/* Hash (truncated) */}
              <div className="mb-8 pt-6 border-t border-ink-200">
                <h3 className="text-lg font-semibold text-ink-900 mb-4">
                  Certificate Hash
                </h3>
                <div className="bg-ink-50 rounded-lg p-4 font-mono text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-ink-600 truncate">
                      {certificate.hash.substring(0, 16)}...
                    </span>
                    <button
                      onClick={() => copyToClipboard(certificate.hash)}
                      className="text-ink-600 hover:text-ink-800 underline text-sm"
                    >
                      Copy full hash
                    </button>
                  </div>
                </div>
              </div>

              {/* W4.8 — on-chain anchor section. Always rendered so the
                  recruiter sees the same surface regardless of state. */}
              {certificate.anchor && (
                <div className="mb-8 pt-6 border-t border-ink-200">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-ink-900">
                      On-Chain Anchor
                    </h3>
                    {certificate.anchor.isPlaceholder ? (
                      <span
                        className="text-xs px-2 py-0.5 rounded-full bg-ink-200 text-ink-700"
                        title="A wallet with MATIC must be configured to enable real on-chain writes"
                      >
                        Not on chain
                      </span>
                    ) : (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-ink-900 text-white">
                        {certificate.anchor.network === 'polygon-mainnet'
                          ? 'Polygon'
                          : 'Polygon Amoy (testnet)'}
                      </span>
                    )}
                  </div>
                  <div className="bg-ink-50 rounded-lg p-4 font-mono text-sm space-y-2">
                    <div className="flex justify-between gap-2">
                      <span className="text-ink-600">Network</span>
                      <span className="text-ink-900">
                        {certificate.anchor.network === 'polygon-mainnet'
                          ? 'Polygon mainnet'
                          : 'Polygon Amoy (testnet)'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-ink-600">Chain ID</span>
                      <span className="text-ink-900">{certificate.anchor.chainId}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-ink-600">Tx hash</span>
                      <a
                        href={certificate.anchor.polygonscanUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-ink-900 underline truncate max-w-[18rem]"
                        title={certificate.anchor.txHash}
                      >
                        {certificate.anchor.txHash.substring(0, 14)}…
                        {certificate.anchor.txHash.substring(
                          certificate.anchor.txHash.length - 6,
                        )}
                      </a>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-ink-600">Anchored</span>
                      <span className="text-ink-900">
                        {new Date(certificate.anchor.anchoredAt).toLocaleString()}
                      </span>
                    </div>
                    {certificate.anchor.isPlaceholder && (
                      <p className="pt-2 border-t border-ink-200 text-xs text-ink-600 font-sans">
                        Not yet on-chain — connect a wallet to enable real anchoring.
                        The hash above is a deterministic placeholder that mirrors
                        the shape of a real Polygon tx hash.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* QR code — for recruiters to scan from a printed/PDF cert */}
              {qrDataUrl && (
                <div className="pt-6 border-t border-ink-200">
                  <h3 className="text-lg font-semibold text-ink-900 mb-4">
                    QR Code
                  </h3>
                  <p className="text-sm text-ink-600 mb-3">
                    Scan to open this verification page directly.
                  </p>
                  <img
                    src={qrDataUrl}
                    alt="Certificate verification QR code"
                    width={160}
                    height={160}
                    className="rounded border border-ink-200 bg-white p-2"
                  />
                </div>
              )}
            </div>

            {/* Verification footer */}
            <div className="text-center text-sm text-ink-600">
              This certificate was verified on DreamClerk's platform. The verification
              process confirms the authenticity and integrity of the certificate.
            </div>

            {/* Phase 6A — share to LinkedIn. We build a `share-offsite` URL
                on the fly: LinkedIn's share endpoint accepts a `url`
                parameter. We pass the verification URL (not the API URL) so
                recruiters land on the recruiter-facing surface. We DO NOT
                include an arbitrary `summary` or `title` because LinkedIn's
                offsite endpoint ignores them anyway — recruiters will see
                the Open Graph tags from the verify page itself. */}
            <div className="mt-4 flex flex-col items-center gap-2">
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
                  typeof window !== 'undefined'
                    ? window.location.href
                    : certificate.verificationUrl,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#0a66c2] text-white rounded-md hover:bg-[#084d92] transition-colors text-sm font-medium"
                data-testid="linkedin-share"
                aria-label="Share this verified certificate to LinkedIn"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 11-.01-4.12 2.06 2.06 0 01.01 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0z" />
                </svg>
                Share to LinkedIn
              </a>
              <span className="text-xs text-ink-500">
                Posts the verification URL — your certificate, hash, and on-chain anchor are all preserved.
              </span>
            </div>
          </div>
        )}

        {/* Verify another button */}
        {(certificate || valid === false) && (
          <div className="flex justify-center mt-8">
            <button
              onClick={handleVerifyAnother}
              className="px-6 py-2 bg-ink-100 text-ink-700 rounded-md hover:bg-ink-200 transition-colors"
            >
              Verify Another Certificate
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

// Metric card component
function MetricCard({ title, value, suffix = '' }: { title: string; value: string; suffix?: string }) {
  return (
    <div className="bg-white border border-ink-200 rounded-lg p-4">
      <h4 className="text-sm font-medium text-ink-600 mb-1">{title}</h4>
      <p className="text-2xl font-bold text-ink-900">
        {value}<span className="text-lg text-ink-500 font-normal ml-1">{suffix}</span>
      </p>
    </div>
  );
}