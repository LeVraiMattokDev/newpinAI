"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClasses } from "@/components/ui/button";

export default function AppError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto w-full max-w-[1264px] px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-md">
        <h1 className="type-h2">Something went wrong</h1>
        <p className="mt-3 text-[15px] text-fg-2">This page failed to load. Your conversations and credit are not affected.</p>
        {error.digest ? <p className="mt-3 font-mono text-[13px] text-fg-3">Reference {error.digest}</p> : null}
        <div className="mt-6 flex gap-2">
          <Button variant="primary" onClick={() => unstable_retry()}>
            Try again
          </Button>
          <Link href="/chat" className={buttonClasses("secondary", "md")}>
            Back to chat
          </Link>
        </div>
      </div>
    </div>
  );
}
