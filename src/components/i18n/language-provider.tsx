"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { getDictionary } from "@/lib/i18n";
import { translateError } from "@/lib/i18n/error-map";
import type { Dict, Locale } from "@/lib/i18n/types";

const STORAGE_KEY = "nexara.lang";
const LOCALE_VALUES: Locale[] = ["tr", "en", "de", "es"];

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Dict;
  tError: (message: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function isLocale(value: string | null): value is Locale {
  return value !== null && (LOCALE_VALUES as string[]).includes(value);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("tr");

  useEffect(() => {
    // Persisted choice is applied after mount so the first client render
    // matches the deterministic SSR output (tr).
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!isLocale(stored)) return;
    const id = window.setTimeout(() => setLocaleState(stored), 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const tError = useCallback(
    (message: string) => translateError(message, locale),
    [locale]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t: getDictionary(locale), tError }),
    [locale, setLocale, tError]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside LanguageProvider");
  return ctx;
}
