/**
 * Locale architecture. English is the only shipped locale; adding one means:
 * 1. add it to `locales`, 2. create `src/i18n/<locale>/` mirroring `en/`,
 * 3. register it in `dictionaries` below. Locale is resolved from the
 * `pinai_locale` cookie (see `getLocale`), falling back to the default.
 */
export const locales = ["en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const LOCALE_COOKIE = "pinai_locale";

export function isLocale(value: string | undefined): value is Locale {
  return !!value && (locales as readonly string[]).includes(value);
}
