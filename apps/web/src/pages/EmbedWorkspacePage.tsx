// apps/web/src/pages/EmbedWorkspacePage.tsx
//
// Phase 4B — iframe shells for the production tool stack.
//
// Real MNCs use Penpot (design), HedgeDoc (docs), Metabase (analytics),
// and Chatwoot (support). DreamClerk exposes them as workspace mounts
// scoped to the current assignment. For the MVP we render a defensible
// placeholder when the embed URL is not configured: a styled card that
// describes the tool, what a student is expected to do there, and a
// direct link so the work is real when the operator wires up the URLs.
//
// The embed URL is per-company (so Orbit Labs gets the
// "research/experiments" Penpot board, VaultX gets the "compliance
// flowchart" board, etc). The company.json `embeds` block is the
// source of truth.

import { useEffect, useState } from 'react';
import { ExternalLink, FileText, BarChart3, PenTool, MessageCircle } from 'lucide-react';
import { apiUrl } from '../lib/api-base';

interface EmbedConfig {
  url: string;
  title: string;
  description: string;
}

interface EmbedSet {
  penpot?: EmbedConfig;
  hedgedoc?: EmbedConfig;
  metabase?: EmbedConfig;
  chatwoot?: EmbedConfig;
}

const DEFAULT_DESCRIPTIONS: Record<keyof EmbedSet, { title: string; description: string }> = {
  penpot: {
    title: 'Design workspace (Penpot)',
    description:
      'Mockups, wireframes, and design systems. For the MVP this is read-only — your ticket will tell you which board to inspect.',
  },
  hedgedoc: {
    title: 'Sprint docs (HedgeDoc)',
    description:
      'Collaborative running notes for the sprint. Tech lead drafts here; you append your standup + decision log.',
  },
  metabase: {
    title: 'Analytics (Metabase)',
    description:
      'Dashboards and questions built by the team. You will be asked to interpret a chart, not author SQL.',
  },
  chatwoot: {
    title: 'Customer support (Chatwoot)',
    description:
      'Inbound customer conversations. You may be asked to draft a first response under SLA.',
  },
};

const ICON: Record<keyof EmbedSet, React.ComponentType<{ className?: string }>> = {
  penpot: PenTool,
  hedgedoc: FileText,
  metabase: BarChart3,
  chatwoot: MessageCircle,
};

export function EmbedWorkspacePage() {
  const [embeds, setEmbeds] = useState<EmbedSet>({});
  const [active, setActive] = useState<keyof EmbedSet>('hedgedoc');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('company');
    if (!slug) {
      setLoading(false);
      return;
    }
    void (async () => {
      try {
        const r = await fetch(apiUrl(`/embeds/companies/${slug}`));
        if (r.ok) {
          const data = (await r.json()) as EmbedSet;
          setEmbeds(data);
        }
      } catch {
        /* ignore */
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="p-8 font-mono text-ink-500 text-sm">$ loading workspace mounts…</div>
    );
  }

  const cfg = embeds[active];
  const desc = DEFAULT_DESCRIPTIONS[active];

  return (
    <div className="p-6 max-w-6xl mx-auto" data-testid="embed-workspace-page">
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {(Object.keys(DEFAULT_DESCRIPTIONS) as (keyof EmbedSet)[]).map((k) => {
          const Icon = ICON[k];
          const has = !!embeds[k];
          return (
            <button
              key={k}
              onClick={() => setActive(k)}
              className={`btn text-xs ${active === k ? 'btn-primary' : 'border border-ink-300 bg-white'}`}
              data-testid={`embed-tab-${k}`}
            >
              <Icon className="h-3 w-3 mr-1" /> {DEFAULT_DESCRIPTIONS[k].title}
              {has ? '' : ' · stub'}
            </button>
          );
        })}
      </div>

      <div className="terminal-window">
        <div className="terminal-header">
          <span>$ {active} — {desc.title}</span>
        </div>
        <div className="p-4 space-y-3">
          <p className="text-sm text-ink-700">{desc.description}</p>
          {cfg?.url ? (
            <iframe
              title={cfg.title || desc.title}
              src={cfg.url}
              className="w-full h-[60vh] border border-ink-200 rounded"
              data-testid={`embed-iframe-${active}`}
            />
          ) : (
            <div
              className="border border-dashed border-ink-300 rounded p-6 text-center space-y-2"
              data-testid={`embed-stub-${active}`}
            >
              <p className="text-sm font-mono text-ink-500">
                Embed URL not configured for this company.
              </p>
              <p className="text-xs text-ink-500">
                The operator wires <code className="bg-ink-100 px-1">embeds.{active}.url</code> in
                <code className="bg-ink-100 px-1">content/companies/&lt;slug&gt;/company.json</code>.
                Until then this card documents the expected workflow.
              </p>
              {cfg?.title && (
                <p className="text-xs text-ink-700 mt-2">
                  Mount label: <strong>{cfg.title}</strong>
                </p>
              )}
            </div>
          )}
          {cfg?.url && (
            <a
              href={cfg.url}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-mono text-blue-700 inline-flex items-center"
            >
              <ExternalLink className="h-3 w-3 mr-1" /> open in new tab
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export default EmbedWorkspacePage;