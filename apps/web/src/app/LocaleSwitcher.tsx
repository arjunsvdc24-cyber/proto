// apps/web/src/app/LocaleSwitcher.tsx
// Tiny EN / हिं dropdown used in the dashboard sidebar.
// Persists choice to localStorage and rewrites the URL so the user
// can share a locale-specific link.

import { useState, useRef, useEffect } from 'react';
import { Languages, Check } from 'lucide-react';
import { useLocale, LOCALES, type Locale } from '../i18n/useT';

const LOCALE_LABEL: Record<Locale, string> = {
  en: 'English',
  hi: 'हिन्दी',
};

export function LocaleSwitcher() {
  const { locale, setLocale, t } = useLocale();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 text-xs text-ink-500 hover:text-ink-700 px-2 py-1 rounded hover:bg-ink-100"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('locale.switchHint')}
        data-testid="locale-switcher"
      >
        <Languages className="h-3.5 w-3.5" />
        <span className="font-medium">{LOCALE_LABEL[locale]}</span>
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute bottom-full left-0 mb-1 w-32 rounded-md border border-ink-200 bg-white shadow-lg overflow-hidden z-50"
        >
          {LOCALES.map((loc) => {
            const active = loc === locale;
            return (
              <li key={loc} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    setLocale(loc);
                    setOpen(false);
                  }}
                  className={
                    'w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left ' +
                    (active ? 'bg-ink-900 text-white' : 'text-ink-700 hover:bg-ink-50')
                  }
                  data-testid={`locale-option-${loc}`}
                >
                  <span>{LOCALE_LABEL[loc]}</span>
                  {active && <Check className="h-3 w-3" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default LocaleSwitcher;