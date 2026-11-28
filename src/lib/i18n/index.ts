import type { Dict, Locale, LocaleMeta } from "./types";
import tr from "./dictionaries/tr";
import en from "./dictionaries/en";
import de from "./dictionaries/de";
import es from "./dictionaries/es";

const DICTIONARIES: Record<Locale, Dict> = { tr, en, de, es };

export const LOCALES: LocaleMeta[] = [
  { code: "tr", label: "Türkçe", short: "TR" },
  { code: "en", label: "English", short: "EN" },
  { code: "de", label: "Deutsch", short: "DE" },
  { code: "es", label: "Español", short: "ES" },
];

export function getDictionary(locale: Locale): Dict {
  return DICTIONARIES[locale];
}

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match
  );
}

export function labelFor(map: Record<string, string>, key: string): string {
  return map[key] ?? key;
}

export type { Dict, Locale, LocaleMeta };
