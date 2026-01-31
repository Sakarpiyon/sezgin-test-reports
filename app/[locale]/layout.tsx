import type { ReactNode } from "react";
import { getLocale } from "../../lib/i18n/getLocale";
import { loadDictionary } from "../../lib/i18n/loadDictionary";
import { createT, I18nContext } from "../../lib/i18n/t";

type LayoutProps = {
  children: ReactNode;
  params: { locale: string };
};

export default async function LocaleLayout({ children, params }: LayoutProps) {
  const locale = getLocale(params.locale);
  const dictionary = await loadDictionary(locale);
  const t = createT(dictionary);

  return (
    <I18nContext.Provider value={{ t, locale }}>
      {children}
    </I18nContext.Provider>
  );
}
