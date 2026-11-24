"use client";

import { ChartBar, ChatCircle, Receipt, Desktop, GearSix, Moon, ShieldCheck, SignOut, Sun } from "@phosphor-icons/react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { setThemeWithTransition } from "@/components/theme/theme-toggle";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui/menu";
import { cn } from "@/lib/cn";

export type MenuUser = { name: string; email: string; role: "user" | "admin" };

/** Shared account menu for every signed-in surface (chat, account, admin). */
export function AccountMenu({ user, className, side = "bottom", align = "end" }: { user: MenuUser; className?: string; side?: "top" | "bottom"; align?: "start" | "end" }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const initials = user.name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function signOut() {
    await fetch("/api/auth/sign-out", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <Menu
      side={side}
      align={align}
      label="Account"
      trigger={(p) => (
        <button
          {...p}
          type="button"
          aria-label={`Account menu for ${user.name}`}
          className={cn("grid size-8 place-items-center rounded-[2px] bg-surface-2 font-mono text-[11px] font-medium text-fg hover:bg-line", className)}
        >
          {initials || "·"}
        </button>
      )}
    >
      <MenuLabel>
        <span className="block truncate text-sm font-medium text-fg">{user.name}</span>
        <span className="block truncate">{user.email}</span>
      </MenuLabel>
      <MenuSeparator />
      <MenuItem href="/chat" icon={<ChatCircle />}>
        Chat
      </MenuItem>
      <MenuItem href="/account/usage" icon={<ChartBar />}>
        Usage
      </MenuItem>
      <MenuItem href="/account/plan" icon={<Receipt />}>
        Plan
      </MenuItem>
      <MenuItem href="/account" icon={<GearSix />}>
        Account settings
      </MenuItem>
      {user.role === "admin" ? (
        <MenuItem href="/admin" icon={<ShieldCheck />}>
          Admin
        </MenuItem>
      ) : null}
      <MenuSeparator />
      <MenuItem icon={<Sun />} onSelect={() => setThemeWithTransition(setTheme, "light")} hint={theme === "light" ? "on" : undefined}>
        Light
      </MenuItem>
      <MenuItem icon={<Moon />} onSelect={() => setThemeWithTransition(setTheme, "dark")} hint={theme === "dark" ? "on" : undefined}>
        Dark
      </MenuItem>
      <MenuItem icon={<Desktop />} onSelect={() => setThemeWithTransition(setTheme, "system")} hint={theme === "system" ? "on" : undefined}>
        System
      </MenuItem>
      <MenuSeparator />
      <MenuItem icon={<SignOut />} onSelect={signOut}>
        Sign out
      </MenuItem>
    </Menu>
  );
}
