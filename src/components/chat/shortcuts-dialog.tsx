"use client";

import { useEffect, useRef } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/misc";
import { useIsMac } from "./sidebar";

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const mac = useIsMac();
  const mod = mac ? "⌘" : "Ctrl";
  const body = useRef<HTMLDivElement>(null);
  // The native dialog focuses its first control (the close button, which shows the accent ring). Park focus on the list instead.
  useEffect(() => {
    if (open) body.current?.focus({ preventScroll: true });
  }, [open]);
  const rows: { keys: string[]; label: string }[] = [
    { keys: [mod, "K"], label: "Search conversations" },
    { keys: [mod, "Shift", "O"], label: "New conversation" },
    { keys: ["Esc"], label: "Stop generating (composer focused)" },
    { keys: [mod, "Shift", "C"], label: "Copy last answer" },
    { keys: ["/"], label: "Focus the composer" },
    { keys: ["Enter"], label: "Send" },
    { keys: ["Shift", "Enter"], label: "New line" },
    { keys: ["?"], label: "Show this list" },
    { keys: [mod, "/"], label: "Show this list" },
  ];
  return (
    <Dialog open={open} onClose={onClose} title="Keyboard shortcuts">
      <div ref={body} tabIndex={-1} className="outline-none">
      <ul className="-my-2 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.label + r.keys.join()} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <span className="text-fg-2">{r.label}</span>
            <span className="flex shrink-0 gap-1">
              {r.keys.map((k) => (
                <Kbd key={k} className="shrink-0 whitespace-nowrap">{k}</Kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
      </div>
    </Dialog>
  );
}
