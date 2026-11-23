import { marketing } from "./marketing";

/**
 * English copy. Each surface owns one namespace file (marketing.ts, app.ts, …)
 * and re-exports it here. Keep strings plain, specific and short (see docs/design/design-system.md §10).
 */
export const en = {
  common: {
    product: "PinAI",
    signIn: "Sign in",
    signUp: "Create account",
    signOut: "Sign out",
    openApp: "Open PinAI",
    notAvailableYet: "Not available yet",
  },
  marketing,
};
