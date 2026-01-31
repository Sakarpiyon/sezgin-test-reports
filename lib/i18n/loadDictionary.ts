import type { Locale } from "../../i18n";
import type { Dictionary } from "./server";

const cache: Partial<Record<Locale, Dictionary>> = {};

async function importDictionary(locale: Locale): Promise<Dictionary> {
  switch (locale) {
    case "en":
      return (await import("../../i18n/en.json")).default;
    case "de":
      return (await import("../../i18n/de.json")).default;
    case "tr":
    default:
      return (await import("../../i18n/tr.json")).default;
  }
}

export async function loadDictionary(locale: Locale): Promise<Dictionary> {
  if (cache[locale]) {
    return cache[locale]!;
  }

  const dictionary = await importDictionary(locale);
  cache[locale] = dictionary;
  return dictionary;
}
