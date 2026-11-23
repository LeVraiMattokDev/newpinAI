import "server-only";
import { redirect } from "next/navigation";
import { AppError } from "@/server/lib/errors";
import { getSessionUser, type SessionUser } from "./session";

/** For server components/pages: redirect to sign-in when unauthenticated. */
export async function requireUserPage(next?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in");
  return user;
}

/** For admin pages: non-admins get a 404-style redirect so the area is not advertised. */
export async function requireAdminPage(): Promise<SessionUser> {
  const user = await requireUserPage("/admin");
  if (user.role !== "admin") redirect("/chat");
  return user;
}

/** For route handlers and server actions. Throws AppError. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthenticated", "Please sign in.");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw new AppError("forbidden", "Administrator access required.");
  return user;
}
