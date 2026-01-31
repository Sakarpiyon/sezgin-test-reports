import { defaultLocale, locales, type Locale } from "../../i18n";

export function getLocale(localeParam?: string): Locale {
  if (!localeParam) {
    return defaultLocale;
  }

  const normalized = localeParam.toLowerCase();
  if (locales.includes(normalized as Locale)) {
    return normalized as Locale;
  }

  return defaultLocale;
}
