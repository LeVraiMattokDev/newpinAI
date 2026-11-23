"use client";

import { Dialog } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/misc";
import { useIsMac } from "./sidebar";

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const mac = useIsMac();
  const mod = mac ? "⌘" : "Ctrl";
  const rows: { keys: string[]; label: string }[] = [
    { keys: [mod, "K"], label: "Search conversations" },
    { keys: [mod, "Shift", "O"], label: "New conversation" },
    { keys: ["Esc"], label: "Stop generating (composer focused)" },
    { keys: [mod, "Shift", "C"], label: "Copy last answer" },
    { keys: ["/"], label: "Focus the composer" },
    { keys: ["Enter"], label: "Send (Shift+Enter for a new line; see Account settings)" },
    { keys: ["?"], label: "Show this list (also " + mod + " /)" },
  ];
  return (
    <Dialog open={open} onClose={onClose} title="Keyboard shortcuts">
      <ul className="-my-2 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <span className="text-fg-2">{r.label}</span>
            <span className="flex shrink-0 gap-1">
              {r.keys.map((k) => (
                <Kbd key={k}>{k}</Kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
