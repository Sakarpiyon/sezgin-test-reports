"use client";

import { useContext } from "react";
import { I18nContext, I18nProvider, createT, type TFunction } from "./t";
import type { Dictionary, I18nContextValue } from "./server";

type UseI18nValue = {
	t: TFunction;
	locale: I18nContextValue["locale"];
	dictionary: Dictionary;
};

export function useI18n(): UseI18nValue {
	const context = useContext(I18nContext);
	if (!context) {
		throw new Error("I18nContext is not available");
	}

	return {
		t: createT(context.dictionary),
		locale: context.locale,
		dictionary: context.dictionary,
	};
}

export { I18nProvider };
