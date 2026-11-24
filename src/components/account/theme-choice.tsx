"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";
import { setThemeWithTransition } from "@/components/theme/theme-toggle";
import { SegmentedControl } from "@/components/ui/switch";

const subscribe = () => () => {};

export function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div>
        <p className="text-sm font-medium">Theme</p>
        <p className="mt-0.5 text-[13px] text-fg-3">Saved on this device.</p>
      </div>
      <SegmentedControl
        label="Theme"
        value={(mounted ? theme : "system") as "light" | "dark" | "system"}
        onChange={(v) => setThemeWithTransition(setTheme, v)}
        options={[
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
          { value: "system", label: "System" },
        ]}
      />
    </div>
  );
}
