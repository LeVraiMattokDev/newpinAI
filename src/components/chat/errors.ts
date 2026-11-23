import { renewDate } from "./format";

export type ErrorView = { title: string; body: string; link?: { href: string; label: string }; retry: boolean };

/** Map a server error code to plain, specific copy. `message` is the server's own text, used as a fallback. */
export function describeError(code: string | null, message?: string | null, details?: Record<string, unknown> | null): ErrorView {
  switch (code) {
    case "no_subscription":
      return {
        title: "A plan is needed to send messages.",
        body: "Your account doesn't have an active plan yet. See what's included and how early access is activated.",
        link: { href: "/pricing", label: "See pricing" },
        retry: false,
      };
    case "quota_exhausted": {
      const renews = typeof details?.renewsAt === "string" ? renewDate(details.renewsAt) : null;
      return {
        title: "You've used this week's credits.",
        body: renews ? `Your credit renews on ${renews}. Until then messages can't be sent.` : "Your credit renews at the start of your next weekly period.",
        link: { href: "/account/usage", label: "View usage" },
        retry: false,
      };
    }
    case "capacity_exhausted":
      return { title: "PinAI is at capacity right now.", body: message || "Provider capacity for this period is used up. Please try again later.", retry: true };
    case "provider_rate_limited":
    case "provider_unavailable":
    case "provider_error":
    case "provider_auth":
    case "model_unavailable":
      return { title: "The model couldn't answer.", body: message || "The model provider is unavailable. Please retry in a moment.", retry: true };
    case "rate_limited":
      return { title: "You're sending messages too quickly.", body: "Wait a few seconds, then retry.", retry: true };
    case "unauthenticated":
      return { title: "You've been signed out.", body: "Sign in again to continue.", link: { href: "/sign-in?next=/chat", label: "Sign in" }, retry: false };
    default:
      return { title: "Something went wrong.", body: message || "The reply could not be completed.", retry: true };
  }
}
