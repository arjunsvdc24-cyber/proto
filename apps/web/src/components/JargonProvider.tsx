// apps/web/src/components/JargonProvider.tsx
// Loads the current company's wiki glossary once, then exposes a `lookup(term)`
// helper that returns a short definition.
//
// Why: every DreamClerk company has a "code-review-guide" / "engineering-handbook"
// wiki. Jargon Hover surfaces that knowledge inline on every page — the user
// hovers any bolded term and learns what it means in this company's voice.
//
// This is the "knowledge layer" front-end for Feature 2 (Jargon Hover).

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiUrl } from '../lib/api-base';

export interface JargonEntry {
  term: string; // lower-cased
  shortDef: string; // 1-sentence definition
  sourceSlug: string; // which wiki page this came from
}

export interface JargonContextValue {
  ready: boolean;
  lookup: (term: string) => JargonEntry | null;
  terms: JargonEntry[];
}

const JargonContext = createContext<JargonContextValue | null>(null);

/**
 * Very lightweight markdown extractor:
 *   1. Inline form: a `## Glossary` section with `**term** — def` lines
 *   2. Sectioned form: each `## Term` heading followed by a paragraph becomes
 *      one entry. The first sentence of the paragraph is the short def.
 * We avoid a full markdown parser on the client because we only need a
 * one-line blurb and we want zero deps.
 */
function extractGlossary(markdown: string, slug: string): JargonEntry[] {
  const entries: JargonEntry[] = [];

  // Form 1: explicit ## Glossary section.
  const glossaryHeader = markdown.match(/^##\s+Glossary\s*$/m);
  if (glossaryHeader && glossaryHeader.index !== undefined) {
    const tail = markdown.slice(glossaryHeader.index);
    const lines = tail.split('\n').slice(1);
    for (const line of lines) {
      const m = line.match(/^\*\*([^*]+)\*\*\s*[—\-:]\s*(.+)$/);
      if (m && m[1] && m[2]) {
        entries.push({
          term: m[1].trim().toLowerCase(),
          shortDef: m[2].trim(),
          sourceSlug: slug,
        });
        continue;
      }
      if (line.startsWith('## ')) break;
    }
  }

  // Form 2: per-term `##` sections. Many DreamClerk wikis use this form.
  const sectionRe = /^##\s+([^\n]+)$/gm;
  let m: RegExpExecArray | null;
  while ((m = sectionRe.exec(markdown)) !== null) {
    const title = m[1].trim();
    if (title.toLowerCase() === 'glossary') continue;
    const tail = markdown.slice(m.index + m[0].length);
    const bodyMatch = tail.match(/^([^\n]+)\n\n([\s\S]*?)(?=\n## |\n# |\Z)/);
    if (!bodyMatch || bodyMatch[1] === undefined) continue;
    const firstPara = bodyMatch[1].trim();
    // Truncate to first sentence, capped at 200 chars.
    const firstSentence = firstPara.split(/(?<=[.!?])\s/)[0] ?? firstPara;
    const shortDef = firstSentence.length > 200 ? firstSentence.slice(0, 197) + '...' : firstSentence;
    entries.push({
      term: title.toLowerCase(),
      shortDef,
      sourceSlug: slug,
    });
  }

  return entries;
}

export function JargonProvider({
  companySlug,
  children,
}: {
  companySlug: string | null;
  children: ReactNode;
}) {
  const [entries, setEntries] = useState<JargonEntry[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!companySlug) {
      setEntries([]);
      setReady(true);
      return;
    }
    let cancelled = false;
    setReady(false);
    (async () => {
      try {
        const res = await fetch(apiUrl(`/companies/${companySlug}`), { credentials: 'include' });
        if (!res.ok) {
          setReady(true);
          return;
        }
        const data = (await res.json()) as { wikiPages?: { slug: string; markdown: string }[] };
        const pages = data.wikiPages ?? [];
        const all: JargonEntry[] = [];
        for (const p of pages) {
          all.push(...extractGlossary(p.markdown, p.slug));
        }
        if (!cancelled) {
          setEntries(all);
          setReady(true);
        }
      } catch {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [companySlug]);

  const value: JargonContextValue = {
    ready,
    terms: entries,
    lookup: (term: string) => {
      const t = term.toLowerCase();
      return entries.find((e) => e.term === t) ?? null;
    },
  };

  return <JargonContext.Provider value={value}>{children}</JargonContext.Provider>;
}

export function useJargon(): JargonContextValue {
  const ctx = useContext(JargonContext);
  if (!ctx) {
    // No provider — return a no-op implementation so callers don't crash.
    return { ready: false, terms: [], lookup: () => null };
  }
  return ctx;
}