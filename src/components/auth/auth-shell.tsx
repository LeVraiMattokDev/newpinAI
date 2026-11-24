import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/cn";
import { ThemeToggle } from "@/components/theme/theme-toggle";

const facts = [
  { k: "Plan", v: "$10 / month" },
  { k: "Credit", v: "$20 every week" },
  { k: "Models", v: "2" },
];

const steps = [
  "Create your account.",
  "The PinAI team activates your plan.",
  "Chat, with $20 of credit every week.",
];

const railLink = "inline-flex min-h-8 items-center text-sm text-fg-2 transition-colors duration-[90ms] hover:text-fg";

/**
 * The auth "sheet": a narrow annotation column on the left (logo, plan facts, early-access
 * steps, site links), the form centred on the plain background on the right. One column
 * below lg, where the rail collapses to a single line of facts.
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
    <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-rows-1 lg:grid-cols-[minmax(320px,400px)_1fr]">
      <aside className="flex flex-col gap-3 border-b border-line px-4 py-4 sm:px-6 lg:min-h-dvh lg:gap-0 lg:border-r lg:border-b-0 lg:px-10 lg:py-8">
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="PinAI home" className="inline-flex rounded-[2px]">
            <Logo />
          </Link>
          <div className="flex items-center gap-1 lg:hidden">
            <Link href="/pricing" className={`${railLink} px-2`}>
              Pricing
            </Link>
            <ThemeToggle />
          </div>
        </div>
        <div className="hidden lg:mt-14 lg:block">
          <dl className="border-t border-line">
            {facts.map((f) => (
              <div key={f.k} className="flex items-baseline justify-between gap-4 border-b border-line py-3">
                <dt className="text-sm text-fg-2">{f.k}</dt>
                <dd className="font-mono text-sm text-fg">{f.v}</dd>
              </div>
            ))}
          </dl>
          <h2 className="mt-8 text-[13px] font-medium text-fg-2">Early access</h2>
          <ol className="mt-3 space-y-2.5">
            {steps.map((s, i) => (
              <li key={s} className="flex gap-3 text-[13px] leading-[1.5] text-fg-3">
                <span aria-hidden className="mt-px font-mono text-[12px] text-fg-3">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
          <p className="mt-3 max-w-[34ch] text-[13px] leading-[1.5] text-fg-3">No card is collected.</p>
        </div>
        <p className="font-mono text-[13px] leading-[1.5] text-fg-3 lg:hidden">$10/mo · $20/wk · 2 models</p>
        <nav aria-label="Site" className="hidden lg:mt-auto lg:block">
          <ul className="flex flex-wrap gap-x-5">
            <li>
              <Link href="/" className={railLink}>
                Home
              </Link>
            </li>
            <li>
              <Link href="/pricing" className={railLink}>
                Pricing
              </Link>
            </li>
            <li>
              <Link href="/terms" className={railLink}>
                Terms
              </Link>
            </li>
            <li>
              <Link href="/privacy" className={railLink}>
                Privacy
              </Link>
            </li>
          </ul>
        </nav>
      </aside>
      <main id="main" className="flex flex-col px-4 py-8 sm:px-6 lg:px-16 lg:py-8">
        <div className="hidden justify-end lg:flex">
          <ThemeToggle />
        </div>
        <div className="mx-auto my-auto w-full max-w-[420px] py-4 lg:py-12">
          <h1 className="type-h1">{title}</h1>
          {lead ? <p className="mt-3 text-[15px] text-fg-2">{lead}</p> : null}
          <div className="mt-8">{children}</div>
          {footer ? <div className="mt-8 border-t border-line pt-5 text-sm text-fg-2">{footer}</div> : null}
          {note ? <div className="mt-4 text-[13px] leading-[1.5] text-fg-3 lg:hidden">{note}</div> : null}
          <p className={cn("mt-6 text-[13px] text-fg-3 lg:hidden", note && "hidden")}>
            <Link href="/terms" className="underline hover:text-fg">
              Terms
            </Link>
            {" · "}
            <Link href="/privacy" className="underline hover:text-fg">
              Privacy
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

/** Secondary link: ink with a quiet underline, so the primary button stays the one pink element. */
export const authLink =
  "rounded-[2px] text-fg underline decoration-line-strong decoration-[1px] underline-offset-[3px] transition-colors duration-[90ms] hover:text-accent hover:decoration-accent";
