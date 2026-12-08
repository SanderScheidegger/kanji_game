import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { loadLocale, saveLocale } from "../game/storage";
import ptBR from "./locales/pt-BR.json";

export interface LocaleMeta {
  code: string;
  name: string;
  short: string;
}

export type TranslationDict = typeof ptBR;

type RawLocaleModule = { default: Partial<TranslationDict> & { _meta?: Partial<LocaleMeta> } };

// Auto-discover every JSON file placed inside src/i18n/locales/
// Community contributors only need to drop a new <lang>.json file here!
const modules = import.meta.glob<RawLocaleModule>("./locales/*.json", { eager: true });

const LOCALES = new Map<string, { meta: LocaleMeta; data: Record<string, unknown> }>();

for (const [path, mod] of Object.entries(modules)) {
  const fileCode = path.replace(/^.*\/([^/]+)\.json$/, "$1");
  const data = (mod?.default ?? mod) as Record<string, unknown>;
  const rawMeta = (data._meta ?? {}) as Partial<LocaleMeta>;
  const code = typeof rawMeta.code === "string" && rawMeta.code.trim() ? rawMeta.code.trim() : fileCode;
  const meta: LocaleMeta = {
    code,
    name: typeof rawMeta.name === "string" && rawMeta.name.trim() ? rawMeta.name.trim() : code,
    short: typeof rawMeta.short === "string" && rawMeta.short.trim() ? rawMeta.short.trim() : code.slice(0, 2).toUpperCase()
  };
  LOCALES.set(code, { meta, data });
}

export const AVAILABLE_LOCALES: LocaleMeta[] = [...LOCALES.values()]
  .map((entry) => entry.meta)
  .sort((a, b) => {
    // Keep Portuguese and English first, then alphabetical for community locales
    const order = (code: string) => (code === "pt-BR" ? 0 : code === "en" ? 1 : 2);
    return order(a.code) - order(b.code) || a.name.localeCompare(b.name);
  });

function resolveLocaleCode(candidate: string | null | undefined): string {
  if (candidate) {
    if (LOCALES.has(candidate)) return candidate;
    const lower = candidate.toLowerCase();
    for (const code of LOCALES.keys()) {
      if (code.toLowerCase() === lower) return code;
    }
    const base = lower.split("-")[0];
    for (const code of LOCALES.keys()) {
      if (code.toLowerCase() === base || code.toLowerCase().startsWith(`${base}-`)) return code;
    }
  }
  return LOCALES.has("en") ? "en" : "pt-BR";
}

function detectInitialLocale(): string {
  const saved = loadLocale();
  if (saved) return resolveLocaleCode(saved);
  if (typeof navigator !== "undefined") {
    const prefs = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const lang of prefs) {
      if (!lang) continue;
      const lower = lang.toLowerCase();
      for (const code of LOCALES.keys()) {
        const codeLower = code.toLowerCase();
        if (codeLower === lower || codeLower.split("-")[0] === lower.split("-")[0]) {
          return code;
        }
      }
    }
  }
  return LOCALES.has("pt-BR") ? "pt-BR" : AVAILABLE_LOCALES[0]?.code ?? "en";
}

function lookupPath(obj: Record<string, unknown> | undefined, key: string): unknown {
  if (!obj) return undefined;
  let current: unknown = obj;
  for (const part of key.split(".")) {
    if (!current || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => (name in vars ? String(vars[name]) : `{${name}}`));
}

export function getSampleDeckForLocale(code: string): string {
  const resolved = resolveLocaleCode(code);
  const deck =
    lookupPath(LOCALES.get(resolved)?.data, "sampleDeck") ??
    lookupPath(LOCALES.get("en")?.data, "sampleDeck") ??
    ptBR.sampleDeck;
  return Array.isArray(deck) ? deck.join("\n") : ptBR.sampleDeck.join("\n");
}

export function isAnySampleDeck(text: string): boolean {
  const normalized = text.replace(/\r/g, "").trim();
  for (const code of LOCALES.keys()) {
    if (getSampleDeckForLocale(code).trim() === normalized) return true;
  }
  return false;
}

export function getDefaultPlayerNames(): Set<string> {
  const names = new Set<string>();
  for (const entry of LOCALES.values()) {
    const val = lookupPath(entry.data, "common.defaultPlayerName");
    if (typeof val === "string" && val.trim()) names.add(val.trim().toUpperCase());
  }
  return names;
}

export function getDefaultPlayerNameForLocale(code: string): string {
  const resolved = resolveLocaleCode(code);
  const val =
    lookupPath(LOCALES.get(resolved)?.data, "common.defaultPlayerName") ??
    lookupPath(LOCALES.get("en")?.data, "common.defaultPlayerName") ??
    "PLAYER";
  return typeof val === "string" && val.trim() ? val.trim().toUpperCase() : "PLAYER";
}

export interface I18nContextValue {
  locale: string;
  locales: LocaleMeta[];
  setLocale: (code: string) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  sampleDeck: string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<string>(detectInitialLocale);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((code: string) => {
    const resolved = resolveLocaleCode(code);
    setLocaleState(resolved);
    saveLocale(resolved);
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>): string => {
      const primary = lookupPath(LOCALES.get(locale)?.data, key);
      if (typeof primary === "string") return interpolate(primary, vars);

      const english = lookupPath(LOCALES.get("en")?.data, key);
      if (typeof english === "string") return interpolate(english, vars);

      const fallback = lookupPath(ptBR as unknown as Record<string, unknown>, key);
      if (typeof fallback === "string") return interpolate(fallback, vars);

      return key;
    },
    [locale]
  );

  const sampleDeck = useMemo(() => getSampleDeckForLocale(locale), [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      locales: AVAILABLE_LOCALES,
      setLocale,
      t,
      sampleDeck
    }),
    [locale, setLocale, t, sampleDeck]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
