// apps/web/src/i18n/useT.ts
// Locale runtime. The hook and provider are intentionally tiny —
// all the string keys live in en.ts / hi.ts.
//
// Resolution rules:
// 1. Read the active locale from LocaleContext.
// 2. Resolve a dotted key like "landing.heroHeadline" by walking
//    the dictionary, falling back to the English dictionary on
//    any missing key, then to the key itself (so gaps surface in
//    dev rather than silently rendering empty strings).
// 3. Interpolation: `{{name}}` style placeholders get replaced
//    from the second argument.
//
// Why not react-intl / i18next? Two reasons:
// 1. The bundle here is ~3KB; those libs are 10x that with
//    plural rules and message-formats we don't use.
// 2. Strict TypeScript on the dictionary shape catches missing
//    translations at build time, which is the single most
//    important property for a v0.1 launch in two languages.

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import en from './en';
import hi from './hi';

export type Locale = 'en' | 'hi';

export const LOCALES: readonly Locale[] = ['en', 'hi'] as const;
export const DEFAULT_LOCALE: Locale = 'en';

const dictionaries: Record<Locale, StringDict> = { en: en as unknown as StringDict, hi: hi as unknown as StringDict };

const STORAGE_KEY = 'dreamclerk.locale';
const URL_PREFIX = '/hi';

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'hi';
}

/** Extract the locale segment from a pathname. '/hi/certs' → 'hi', '/certs' → 'en'. */
export function localeFromPathname(pathname: string): Locale {
  // Normalise trailing slash (except root).
  const p = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  if (p === URL_PREFIX || p.startsWith(`${URL_PREFIX}/`)) return 'hi';
  return 'en';
}

/** Convert a canonical English path to a locale-prefixed path. */
export function prefixPath(path: string, locale: Locale): string {
  if (locale === 'en') return path;
  if (path === URL_PREFIX) return URL_PREFIX;
  if (path.startsWith(`${URL_PREFIX}/`)) return path; // already prefixed
  if (path === '/') return `${URL_PREFIX}/`;
  return `${URL_PREFIX}${path.startsWith('/') ? '' : '/'}${path}`;
}

/** Strip the locale prefix from a pathname, returning the canonical path. */
export function stripLocalePrefix(pathname: string): string {
  const p = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  if (p === URL_PREFIX) return '/';
  if (p.startsWith(`${URL_PREFIX}/`)) return p.slice(URL_PREFIX.length);
  return p;
}

type Dict = typeof en;
// `StringDict` lets Hindi leaves be any string (the typeof-en literal
// shape would force Hindi values to literally match English).
type StringDict = { [k: string]: string | StringDict };
type Leaves<T> = T extends object
  ? { [K in keyof T & string]: T[K] extends string ? K : `${K}.${Leaves<T[K]>}` }[keyof T & string]
  : never;

export type TKey = Leaves<Dict>;

/** Walk a dotted key through a dictionary. Returns undefined if any segment is missing. */
function resolve(dict: Dict, key: string): string | undefined {
  const parts = key.split('.');
  let cur: unknown = dict;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof cur === 'string' ? cur : undefined;
}

/** Replace `{{name}}` placeholders. */
function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{\{\s*([\w]+)\s*\}\}/g, (_m, name: string) => {
    const v = params[name];
    return v == null ? `{{${name}}}` : String(v);
  });
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: (key: TKey, params?: Record<string, string | number>) => string;
  /**
   * Plural helper. Picks `_one` when n === 1, otherwise `_other`. The base
   * key passed in is the singular form (e.g. `landing.companiesHeadline`).
   * Base keys do not have to exist in the dictionary — the function appends
   * `_one` / `_other` to look up the actual entry.
   */
  plural: (
    key: string,
    params: { n: number; [k: string]: string | number },
  ) => string;
  /** Path prefix for the active locale, '' for English, '/hi' for Hindi. */
  prefix: string;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

interface LocaleProviderProps {
  children: ReactNode;
  /**
   * The locale to render with. If omitted, the provider derives it from
   * the current URL (so /hi/... routes render in Hindi automatically).
   */
  locale?: Locale;
  /** Persist the user's choice and rewrite the URL when setLocale is called. */
  syncUrl?: boolean;
}

export function LocaleProvider({ children, locale, syncUrl = true }: LocaleProviderProps) {
  // The order of precedence for the initial locale is:
  //   explicit prop → URL → localStorage → browser → 'en'.
  const [stored, setStored] = useState<Locale | null>(() => {
    if (typeof window === 'undefined') return null;
    const v = window.localStorage.getItem(STORAGE_KEY);
    return isLocale(v) ? v : null;
  });

  const detected: Locale = useMemo(() => {
    if (locale) return locale;
    if (typeof window !== 'undefined') return localeFromPathname(window.location.pathname);
    return DEFAULT_LOCALE;
  }, [locale]);

  const active: Locale = stored ?? detected;

  const setLocale = useCallback(
    (next: Locale) => {
      setStored(next);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY, next);
        if (syncUrl) {
          const canonical = stripLocalePrefix(window.location.pathname);
          const target = prefixPath(canonical, next) + window.location.search + window.location.hash;
          // Only push if it actually changes the URL.
          if (target !== window.location.pathname + window.location.search + window.location.hash) {
            window.history.pushState({}, '', target);
          }
        }
      }
    },
    [syncUrl],
  );

  const t = useCallback(
    (key: TKey, params?: Record<string, string | number>): string => {
      const primary = resolve(dictionaries[active] as unknown as Dict, key);
      const fallback = resolve(dictionaries[DEFAULT_LOCALE] as unknown as Dict, key);
      const raw = primary ?? fallback ?? key;
      return interpolate(raw, params);
    },
    [active],
  );

  // Plural helper. Use the dictionary's `_one` variant when n === 1,
  // otherwise `_other`. Falls back to English, then to the `_other` key
  // itself so a missing key still renders meaningfully.
  const plural = useCallback(
    (
      key: string,
      params: { n: number; [k: string]: string | number },
    ): string => {
      const variant = params.n === 1 ? `${key}_one` : `${key}_other`;
      return t(variant as TKey, params);
    },
    [t],
  );

  const value = useMemo<LocaleContextValue>(
    () => ({ locale: active, setLocale, t, plural, prefix: active === 'hi' ? URL_PREFIX : '' }),
    [active, setLocale, t, plural],
  );

  // If the URL changes via back/forward or a programmatic push, keep the
  // detected locale in sync with the URL (but don't clobber a stored
  // explicit choice).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPop = () => {
      // Drop the stored choice when the user navigates explicitly via URL.
      setStored(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  return createElement(LocaleContext.Provider, { value }, children);
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    // Outside the provider we still return English with no-op setLocale
    // so previews / unit tests can render without setup.
    return {
      locale: DEFAULT_LOCALE,
      setLocale: () => undefined,
      t: (key, params) =>
        interpolate(
          resolve(dictionaries[DEFAULT_LOCALE] as unknown as Dict, key) ?? key,
          params,
        ),
      plural: (key, params) => {
        const variant = params.n === 1 ? `${key}_one` : `${key}_other`;
        return interpolate(
          resolve(dictionaries[DEFAULT_LOCALE] as unknown as Dict, variant) ?? variant,
          params,
        );
      },
      prefix: '',
    };
  }
  return ctx;
}

/** Convenience hook returning just the translator. */
export function useT() {
  return useLocale().t;
}

/** Convenience hook returning just the plural helper. */
export function usePlural() {
  return useLocale().plural;
}
