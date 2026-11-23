"use client";

import { Check, Copy } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { copyText } from "./clipboard";

type Hl = import("shiki").Highlighter;
let highlighter: Promise<Hl> | null = null;

const THEMES = { light: "github-light", dark: "github-dark-dimmed" } as const;

/** Lazily load shiki (and the one grammar needed). Resolves null for unknown languages. */
async function highlight(code: string, lang: string): Promise<string | null> {
  const shiki = await import("shiki");
  const key = lang.toLowerCase();
  if (!(key in shiki.bundledLanguages)) return null;
  highlighter ??= shiki.createHighlighter({ themes: [THEMES.light, THEMES.dark], langs: [] });
  const h = await highlighter;
  if (!h.getLoadedLanguages().includes(key)) await h.loadLanguage(key as import("shiki").BundledLanguage);
  return h.codeToHtml(code, { lang: key, themes: THEMES, defaultColor: false });
}

/** Square code block on surface-2: language label, copy button, lazy syntax highlighting. */
export function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [hl, setHl] = useState<{ code: string; lang: string; html: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Debounced so a block that is still streaming is not re-highlighted on every word.
  useEffect(() => {
    if (!lang) return;
    let cancelled = false;
    const t = setTimeout(() => {
      highlight(code, lang)
        .then((html) => !cancelled && html && setHl({ code, lang, html }))
        .catch(() => {});
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [code, lang]);

  async function copy() {
    if (await copyText(code)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  }

  const ready = hl && hl.code === code && hl.lang === lang;
  return (
    <figure className="group/code my-4 border border-line bg-surface-2">
      <figcaption className="flex h-8 items-center justify-between border-b border-line pr-1 pl-3">
        <span className="font-mono text-xs text-fg-3">{lang || "text"}</span>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? "Copied" : "Copy code"}
          title="Copy code"
          className="inline-flex h-7 items-center gap-1.5 px-2 text-xs text-fg-2 hover:text-fg"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
        </button>
      </figcaption>
      {ready ? (
        <div
          className={cn(
            "overflow-x-auto [&_pre]:m-0 [&_pre]:min-w-max [&_pre]:bg-transparent [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-[13px] [&_pre]:leading-[1.6]",
            "[&_.shiki_span]:text-[var(--shiki-light)] dark:[&_.shiki_span]:text-[var(--shiki-dark)]",
          )}
          // shiki escapes the source; this is its own generated markup
          dangerouslySetInnerHTML={{ __html: hl.html }}
        />
      ) : (
        <pre className="overflow-x-auto p-3 font-mono text-[13px] leading-[1.6] text-fg">
          <code>{code}</code>
        </pre>
      )}
    </figure>
  );
}
