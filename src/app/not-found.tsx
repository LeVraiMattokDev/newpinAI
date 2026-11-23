import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 w-full max-w-[1264px] items-center px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="PinAI home" className="inline-flex rounded-[2px]">
            <Logo />
          </Link>
        </div>
      </header>
      <main id="main" className="mx-auto flex w-full max-w-[1264px] flex-1 flex-col justify-center px-4 py-16 sm:px-6 lg:px-8">
        <p className="font-mono text-[13px] text-fg-3">404</p>
        <h1 className="type-display mt-2">Nothing at this address.</h1>
        <p className="mt-4 max-w-[48ch] text-base text-fg-2">The page you asked for does not exist, or it has moved. Nothing was charged and nothing was lost.</p>
        <div className="mt-8 flex flex-wrap gap-2">
          <Link href="/" className={buttonClasses("primary", "lg")}>
            Back to PinAI
          </Link>
          <Link href="/chat" className={buttonClasses("secondary", "lg")}>
            Open chat
          </Link>
        </div>
      </main>
    </div>
  );
}
