"use client";

import { Eye, EyeSlash } from "@phosphor-icons/react";
import { useState } from "react";
import { Field, Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";

/** Password input with a show/hide toggle. Font is 16px below sm so iOS does not zoom. */
export function PasswordField({
  label,
  name,
  value,
  onChange,
  error,
  hint,
  autoComplete,
  required = true,
  className,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  hint?: React.ReactNode;
  autoComplete: "current-password" | "new-password";
  required?: boolean;
  className?: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} error={error} hint={hint} className={className}>
      {(p) => (
        <div className="relative">
          <Input
            {...p}
            name={name}
            type={shown ? "text" : "password"}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            autoComplete={autoComplete}
            required={required}
            autoCapitalize="none"
            spellCheck={false}
            className={cn("pr-11 text-base sm:text-sm")}
          />
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            className="absolute inset-y-0 right-0 grid w-10 place-items-center text-fg-3 hover:text-fg"
          >
            {shown ? <EyeSlash size={16} /> : <Eye size={16} />}
          </button>
        </div>
      )}
    </Field>
  );
}
