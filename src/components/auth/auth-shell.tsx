import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";

const facts = [
  { k: "Plan", v: "$10 / month" },
  { k: "Credit", v: "$20 every week" },
  { k: "Models", v: "2" },
];

/**
 * The auth "sheet": a narrow annotation column on the left (logo, plan facts),
 * the form on the plain background on the right. One column below lg.
 */
export function AuthShell({
  title,
  lead,
  children,
  footer,
  note,
}: {
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  note?: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(320px,400px)_1fr]">
      <aside className="flex flex-col gap-8 border-b border-line px-4 py-5 sm:px-6 lg:min-h-dvh lg:gap-0 lg:border-r lg:border-b-0 lg:px-10 lg:py-8">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="PinAI home" className="inline-flex rounded-[2px]">
            <Logo />
          </Link>
          <ThemeToggle className="lg:hidden" />
        </div>
        <div className="hidden lg:mt-auto lg:block">
          <dl className="border-t border-line">
            {facts.map((f) => (
              <div key={f.k} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
                <dt className="text-sm text-fg-2">{f.k}</dt>
                <dd className="font-mono text-sm text-fg">{f.v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 max-w-[34ch] font-mono text-[13px] leading-[1.5] text-fg-3">
            Early access. Plans are activated by the PinAI team. No card needed.
          </p>
        </div>
        <p className="font-mono text-[13px] leading-[1.5] text-fg-3 lg:hidden">
          $10 a month · $20 of credit every week · two models. Early access: plans are activated by the PinAI team, no card needed.
        </p>
      </aside>
      <main id="main" className="flex flex-col px-4 py-10 sm:px-6 lg:px-16 lg:py-8">
        <div className="hidden justify-end lg:flex">
          <ThemeToggle />
        </div>
        <div className="my-auto w-full max-w-[420px] py-4 lg:py-12">
          <h1 className="type-h1">{title}</h1>
          {lead ? <p className="mt-3 text-[15px] text-fg-2">{lead}</p> : null}
          <div className="mt-8">{children}</div>
          {footer ? <div className="mt-8 border-t border-line pt-5 text-sm text-fg-2">{footer}</div> : null}
          {note ? <div className="mt-4 font-mono text-[13px] text-fg-3">{note}</div> : null}
        </div>
      </main>
    </div>
  );
}

export const authLink =
  "text-accent underline decoration-[1px] underline-offset-[3px] hover:decoration-2 rounded-[2px]";
