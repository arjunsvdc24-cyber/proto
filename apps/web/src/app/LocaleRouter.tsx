// apps/web/src/app/LocaleRouter.tsx
// Wraps the route tree and re-derives the active locale from the
// URL prefix on every navigation. Children are remounted when the
// locale changes so cached data and effects re-run in the new
// language (cheap, and avoids stale messages stuck mid-flight).
//
// We deliberately do NOT strip the /hi prefix from the URL. Deep
// links to /hi/certs are real, shareable, and respected by the
// router.

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { LocaleProvider, localeFromPathname, type Locale } from '../i18n/useT';

interface LocaleRouterProps {
  children: ReactNode;
}

export function LocaleRouter({ children }: LocaleRouterProps) {
  const location = useLocation();
  const [locale, setLocale] = useState<Locale>(() =>
    localeFromPathname(location.pathname),
  );

  useEffect(() => {
    const fromUrl = localeFromPathname(location.pathname);
    if (fromUrl !== locale) setLocale(fromUrl);
  }, [location.pathname, locale]);

  // Remount on locale change so children re-fetch and re-render
  // cleanly in the new language.
  const treeKey = useMemo(() => `locale:${locale}`, [locale]);

  return (
    <LocaleProvider locale={locale}>
      <div key={treeKey} data-locale={locale}>
        {children}
      </div>
    </LocaleProvider>
  );
}
