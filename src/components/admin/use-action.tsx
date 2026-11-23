"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ActionResult } from "@/app/admin/actions";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";

/**
 * Runs a server action: pending state, inline error text, a short-lived inline
 * confirmation and router.refresh() on success. No optimistic updates.
 */
export function useAction() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const run = useCallback(
    async <T,>(fn: () => Promise<ActionResult<T>>, okMessage = "Saved"): Promise<ActionResult<T>> => {
      setPending(true);
      setError(null);
      setDone(null);
      try {
        const res = await fn();
        if (res.ok) {
          setDone(okMessage);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setDone(null), 3500);
          router.refresh();
        } else setError(res.error);
        return res;
      } catch {
        const res = { ok: false as const, error: "Request failed. Check your connection and try again." };
        setError(res.error);
        return res;
      } finally {
        setPending(false);
      }
    },
    [router],
  );
  const reset = useCallback(() => {
    setError(null);
    setDone(null);
  }, []);
  return { pending, error, done, run, reset };
}

/** Inline outcome text, announced politely. */
export function Feedback({ error, done, className }: { error?: string | null; done?: string | null; className?: string }) {
  return (
    <span role="status" aria-live="polite" className={cn("text-[13px]", className)}>
      {error ? <span className="text-danger">{error}</span> : done ? <span className="text-success">{done}</span> : null}
    </span>
  );
}

/** Button that opens a confirm dialog before running an action. */
export function ConfirmAction({
  label,
  title,
  description,
  confirmLabel,
  variant = "secondary",
  size = "sm",
  danger,
  onConfirm,
  okMessage,
  disabled,
  children,
  requireText,
  onDone,
}: {
  label: string;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  danger?: boolean;
  onConfirm: () => Promise<ActionResult<unknown>>;
  okMessage?: string;
  disabled?: boolean;
  children?: React.ReactNode;
  /** Typed confirmation (e.g. the account label). */
  requireText?: string;
  /** Called after success, for callers whose button unmounts once the state flips. */
  onDone?: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const { pending, error, done, run, reset } = useAction();
  const close = () => {
    setOpen(false);
    setTyped("");
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button variant={variant} size={size} disabled={disabled} onClick={() => {
          reset();
          setOpen(true);
        }}>
        {label}
      </Button>
      {!open ? <Feedback done={done} /> : null}
      <Dialog
        open={open}
        onClose={close}
        title={title}
        description={description}
        footer={
          <>
            <Button variant="ghost" onClick={close} disabled={pending}>
              Cancel
            </Button>
            <Button
              variant={danger ? "danger" : "primary"}
              loading={pending}
              disabled={requireText !== undefined && typed !== requireText}
              onClick={async () => {
                const r = await run(onConfirm, okMessage);
                if (r.ok) {
                  setOpen(false);
                  onDone?.(okMessage ?? "Saved");
                }
              }}
            >
              {confirmLabel}
            </Button>
          </>
        }
      >
        {children}
        {requireText !== undefined ? (
          <div className="space-y-1.5">
            <label htmlFor="confirm-text" className="block text-sm font-medium">
              Type <span className="font-mono">{requireText}</span> to confirm
            </label>
            <input
              id="confirm-text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              className="h-9 w-full rounded-[2px] border border-line-strong bg-surface px-3 text-sm focus-visible:border-accent focus-visible:outline-none"
            />
          </div>
        ) : null}
        {error ? (
          <p role="alert" className="mt-3 text-[13px] text-danger">
            {error}
          </p>
        ) : null}
      </Dialog>
    </span>
  );
}
