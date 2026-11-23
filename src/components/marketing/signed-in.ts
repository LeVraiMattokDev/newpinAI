import "server-only";
import { getSessionUser } from "@/server/auth/session";

/** True when a valid session exists. Marketing pages must render even if the lookup fails. */
export async function isSignedIn(): Promise<boolean> {
  try {
    return (await getSessionUser()) !== null;
  } catch {
    return false;
  }
}
