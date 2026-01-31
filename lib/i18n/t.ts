"use client";

import { createContext, createElement, type ReactNode } from "react";
import type { Dictionary, I18nContextValue } from "./server";

export type TFunction = (key: string) => string;

export function createT(dictionary: Dictionary): TFunction {
  return (key: string) => dictionary[key] ?? `[missing: ${key}]`;
}

export const I18nContext = createContext<I18nContextValue | null>(null);

type I18nProviderProps = {
  value: I18nContextValue;
  children: ReactNode;
};

export function I18nProvider({ value, children }: I18nProviderProps) {
  return createElement(I18nContext.Provider, { value }, children);
}
