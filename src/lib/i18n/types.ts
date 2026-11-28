import type tr from "./dictionaries/tr";

export type Locale = "tr" | "en" | "de" | "es";

export type Dict = typeof tr;

export interface LocaleMeta {
  code: Locale;
  label: string;
  short: string;
}
