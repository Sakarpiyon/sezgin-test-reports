import type { Locale } from "../../i18n";

export type Dictionary = Record<string, string>;

export type I18nContextValue = {
  locale: Locale;
  dictionary: Dictionary;
};
