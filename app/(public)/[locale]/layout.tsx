import type { ReactNode } from "react";
import { getLocale } from "../../../lib/i18n/getLocale";
import { loadDictionary } from "../../../lib/i18n/loadDictionary";
import { I18nProvider } from "../../../lib/i18n/client";

type LayoutProps = {
  children: ReactNode;
  params: { locale: string };
};

export default async function PublicLocaleLayout({ children, params }: LayoutProps) {
  const locale = getLocale(params.locale);
  const dictionary = await loadDictionary(locale);
  return <I18nProvider value={{ locale, dictionary }}>{children}</I18nProvider>;
}
