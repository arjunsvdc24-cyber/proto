// apps/web/src/components/JargonTooltip.tsx
// Wraps any inline term with a hover/click tooltip showing its definition.
//
// Usage:
//   <JargonTooltip term="blameless">blameless</JargonTooltip>
//   <JargonTooltip term="async" as="span">async</JargonTooltip>
//
// If the term isn't in the current company glossary, the children render
// normally — no UI hint that anything was wrapped.

import { useState, useRef, useEffect, type ReactNode, type ElementType } from 'react';
import { useJargon } from './JargonProvider';

export interface JargonTooltipProps {
  term: string;
  children: ReactNode;
  as?: ElementType;
  className?: string;
}

export function JargonTooltip({ term, children, as: Tag = 'span', className = '' }: JargonTooltipProps) {
  const { lookup, ready } = useJargon();
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  const entry = ready ? lookup(term) : null;
  if (!entry) {
    return <Tag className={className}>{children}</Tag>;
  }

  return (
    <span ref={popoverRef} className={`relative inline-block ${className}`}>
      <Tag
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onClick={(e: React.MouseEvent) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className="cursor-help border-b border-dotted border-amber-500 text-amber-700"
        aria-describedby={`jargon-${entry.term}`}
      >
        {children}
      </Tag>
      {open && (
        <span
          id={`jargon-${entry.term}`}
          role="tooltip"
          className="absolute left-0 top-full z-50 mt-1 w-72 rounded-md border border-ink-200 bg-white p-3 text-xs shadow-lg"
        >
          <span className="block font-semibold text-ink-800">{entry.term}</span>
          <span className="mt-1 block text-ink-700">{entry.shortDef}</span>
          <span className="mt-2 block text-[10px] uppercase tracking-wide text-ink-500">
            from wiki: {entry.sourceSlug}
          </span>
        </span>
      )}
    </span>
  );
}