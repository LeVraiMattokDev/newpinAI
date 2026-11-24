"use client";

import { Check, Copy } from "@phosphor-icons/react";
import { useEffect, useState, useSyncExternalStore } from "react";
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

function subNarrow(cb: () => void) {
  const mq = window.matchMedia("(max-width: 639px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/** Square code block on surface-2: language label, copy button, lazy syntax highlighting. */
export function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [hl, setHl] = useState<{ code: string; lang: string; html: string } | null>(null);
  const [copied, setCopied] = useState(false);
  // Phones wrap by default so code never runs under the screen edge; the toggle still overrides.
  const narrow = useSyncExternalStore(subNarrow, () => window.matchMedia("(max-width: 639px)").matches, () => false);
  const [wrapChoice, setWrap] = useState<boolean | null>(null);
  const wrap = wrapChoice ?? narrow;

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
  const btn = "inline-flex h-7 items-center gap-1.5 px-2 text-xs text-fg-2 hover:text-fg [@media(pointer:coarse)]:h-10";
  return (
    <figure className="group/code -mx-4 my-4 border-y border-line bg-surface-2 sm:mx-0 sm:border-x">
      <figcaption className="flex h-8 items-center justify-between border-b border-line pr-1 pl-4 sm:pl-3 [@media(pointer:coarse)]:h-10">
        <span className="font-mono text-xs text-fg-3">{lang || "text"}</span>
        <span className="flex items-center">
          <button type="button" onClick={() => setWrap(!wrap)} aria-pressed={wrap} title="Wrap long lines" className={cn(btn, wrap && "text-fg underline underline-offset-4")}>
            Wrap
          </button>
          <button type="button" onClick={copy} aria-label={copied ? "Copied" : "Copy code"} title="Copy code" className={btn}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
          </button>
        </span>
      </figcaption>
      {ready ? (
        <div
          className={cn(
            "overflow-x-auto [&_pre]:m-0 [&_pre]:bg-transparent [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-[13px] [&_pre]:leading-[1.6] max-sm:[&_pre]:px-4",
            wrap ? "[&_pre]:break-words [&_pre]:whitespace-pre-wrap" : "[&_pre]:min-w-max",
            "[&_.shiki_span]:text-[var(--shiki-light)] dark:[&_.shiki_span]:text-[var(--shiki-dark)]",
          )}
          // shiki escapes the source; this is its own generated markup
          dangerouslySetInnerHTML={{ __html: hl.html }}
        />
      ) : (
        <pre className={cn("overflow-x-auto p-3 font-mono text-[13px] leading-[1.6] text-fg max-sm:px-4", wrap && "break-words whitespace-pre-wrap")}>
          <code>{code}</code>
        </pre>
      )}
    </figure>
  );
}
