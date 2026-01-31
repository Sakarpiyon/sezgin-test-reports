import { createContext, useContext } from "react";
import type { Locale } from "../../i18n";

export type Dictionary = Record<string, string>;
export type TFunction = (key: string) => string;

export function createT(dictionary: Dictionary): TFunction {
  return (key: string) => dictionary[key] ?? `[missing: ${key}]`;
}

export type I18nContextValue = {
  t: TFunction;
  locale: Locale;
};

export const I18nContext = createContext<I18nContextValue | null>(null);

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("I18nContext is not available");
  }
  return context;
}
