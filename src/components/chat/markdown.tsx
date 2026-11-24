/* eslint-disable @typescript-eslint/no-unused-vars -- react-markdown passes `node`; it must not reach the DOM */
"use client";

import { Children, isValidElement, memo, useMemo } from "react";
import ReactMarkdown, { type Components, type Options } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { CodeBlock } from "./code-block";

// ── block splitting (stream safety) ───────────────────────────────────────
const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
const LIST_ITEM = /^\s*([-*+]|\d+[.)])\s/;

/**
 * Split markdown into top-level blocks at blank lines (outside fences and $$ math, and not
 * inside a list). Finished blocks never change while streaming, so they are memoised and
 * only the tail block re-renders.
 */
export function splitBlocks(md: string): string[] {
  const blocks: string[] = [];
  let cur: string[] = [];
  let blanks: string[] = [];
  let fence: { ch: string; len: number } | null = null;
  let math = false;

  for (const line of md.split("\n")) {
    if (fence) {
      cur.push(line);
      const m = new RegExp(`^ {0,3}\\${fence.ch}{${fence.len},}\\s*$`).exec(line);
      if (m) fence = null;
      continue;
    }
    if (math) {
      cur.push(line);
      if (((line.match(/\$\$/g) ?? []).length & 1) === 1) math = false;
      continue;
    }
    if (line.trim() === "") {
      if (cur.length) blanks.push(line);
      continue;
    }
    if (cur.length && blanks.length && !/^\s/.test(line) && !LIST_ITEM.test(line)) {
      blocks.push(cur.join("\n"));
      cur = [];
    }
    if (blanks.length) {
      cur.push(...blanks);
      blanks = [];
    }
    cur.push(line);
    const open = FENCE_OPEN.exec(line);
    if (open) fence = { ch: open[1]![0]!, len: open[1]!.length };
    else if (((line.match(/\$\$/g) ?? []).length & 1) === 1) math = true;
  }
  if (cur.length) blocks.push(cur.join("\n"));
  return blocks;
}

// ── streaming insertion point ─────────────────────────────────────────────
type HNode = { type: string; value?: string; tagName?: string; properties?: Record<string, unknown>; children?: HNode[] };
const NO_DESCEND = new Set(["pre", "table", "code", "span", "svg", "img", "math"]);

/** Rehype plugin: append the accent square inside the last text-bearing element. */
function rehypeCaret() {
  return (tree: HNode) => {
    let node: HNode = tree;
    for (;;) {
      const last = node.children?.findLast((c) => !(c.type === "text" && !c.value?.trim()));
      if (last && last.type === "element" && !NO_DESCEND.has(last.tagName ?? "")) node = last;
      else break;
    }
    (node.children ??= []).push({ type: "element", tagName: "span", properties: { dataCaret: "" }, children: [] });
  };
}

const BASE_REMARK = [remarkGfm, remarkMath];
const BASE_REHYPE: NonNullable<Options["rehypePlugins"]> = [[rehypeKatex, { throwOnError: false, strict: false }]];
const CARET_REHYPE: NonNullable<Options["rehypePlugins"]> = [...BASE_REHYPE, rehypeCaret];

export const Caret = () => <span aria-hidden data-caret="" className="ml-[0.2em] inline-block size-[0.55em] bg-accent align-baseline" />;

const textOf = (node: React.ReactNode): string =>
  typeof node === "string" ? node : Array.isArray(node) ? node.map(textOf).join("") : isValidElement<{ children?: React.ReactNode }>(node) ? textOf(node.props.children) : "";

const NUMERIC = /^[\s$€£¥%+\-−–.,\d/()x×~≈<>kKMBb]*\d[\s$€£¥%+\-−–.,\d/()x×~≈<>kKMBb]*$/;

const components: Components = {
  p: ({ node: _n, ...p }) => <p className="my-4 first:mt-0 last:mb-0" {...p} />,
  h1: ({ node: _n, ...p }) => <h2 className="mt-8 mb-3 text-xl font-semibold tracking-[-0.01em] first:mt-0" {...p} />,
  h2: ({ node: _n, ...p }) => <h3 className="mt-7 mb-3 text-lg font-semibold tracking-[-0.005em] first:mt-0" {...p} />,
  h3: ({ node: _n, ...p }) => <h4 className="mt-6 mb-2 text-base font-semibold first:mt-0" {...p} />,
  h4: ({ node: _n, ...p }) => <h5 className="mt-5 mb-2 text-base font-semibold text-fg-2 first:mt-0" {...p} />,
  h5: ({ node: _n, ...p }) => <h6 className="mt-5 mb-2 text-sm font-semibold first:mt-0" {...p} />,
  h6: ({ node: _n, ...p }) => <h6 className="mt-5 mb-2 text-sm font-semibold text-fg-2 first:mt-0" {...p} />,
  ul: ({ node: _n, ...p }) => <ul className="my-4 list-disc space-y-1.5 pl-6 marker:text-fg-3" {...p} />,
  ol: ({ node: _n, ...p }) => <ol className="my-4 list-decimal space-y-1.5 pl-6 marker:font-mono marker:text-fg-3" {...p} />,
  li: ({ node: _n, ...p }) => <li className="pl-1 [&>ol]:my-1.5 [&>p]:my-1.5 [&>ul]:my-1.5" {...p} />,
  a: ({ node: _n, ...p }) => <a className="text-accent underline" target="_blank" rel="noopener noreferrer" {...p} />,
  blockquote: ({ node: _n, ...p }) => <blockquote className="my-4 border-l border-line-strong pl-4 text-fg-2" {...p} />,
  hr: () => <hr className="my-6 border-line" />,
  strong: ({ node: _n, ...p }) => <strong className="font-semibold" {...p} />,
  // Remote images are not loaded from model output; show a link instead.
  img: ({ node: _n, src, alt }) =>
    typeof src === "string" ? (
      <a className="text-accent underline" href={src} target="_blank" rel="noopener noreferrer">
        {alt || src}
      </a>
    ) : null,
  span: ({ node: _n, ...p }) => (("data-caret" in p) ? <Caret /> : <span {...p} />),
  table: ({ node: _n, ...p }) => (
    <div className="-mx-4 my-5 overflow-x-auto border-y border-line-strong px-4 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label="Table">
      <table className="w-full min-w-max border-collapse text-left text-sm" {...p} />
    </div>
  ),
  thead: ({ node: _n, ...p }) => <thead className="border-b border-line-strong text-fg-2" {...p} />,
  tr: ({ node: _n, ...p }) => <tr className="border-b border-line last:border-b-0" {...p} />,
  th: ({ node: _n, style: _s, ...p }) => <th className="px-2 py-1.5 font-medium whitespace-nowrap first:pl-0 sm:px-3 sm:py-2" {...p} />,
  td: ({ node: _n, style: _s, children, ...p }) => (
    <td className={NUMERIC.test(textOf(children).trim()) ? "px-2 py-1.5 text-right font-mono first:pl-0 sm:px-3 sm:py-2" : "px-2 py-1.5 align-top first:pl-0 sm:px-3 sm:py-2"} {...p}>
      {children}
    </td>
  ),
  pre: ({ children }) => {
    const child = Children.only(children);
    if (isValidElement<{ className?: string; children?: React.ReactNode }>(child)) {
      const lang = /language-([\w+#-]+)/.exec(child.props.className ?? "")?.[1] ?? "";
      return <CodeBlock code={textOf(child.props.children).replace(/\n$/, "")} lang={lang} />;
    }
    return <pre>{children}</pre>;
  },
};

const Block = memo(
  function Block({ text, caret }: { text: string; caret: boolean }) {
    return (
      <ReactMarkdown remarkPlugins={BASE_REMARK} rehypePlugins={caret ? CARET_REHYPE : BASE_REHYPE} components={components}>
        {text}
      </ReactMarkdown>
    );
  },
  (a, b) => a.text === b.text && a.caret === b.caret,
);

/** Assistant markdown: GFM, math, square code blocks, scrollable tables. Stream-safe. */
export function Markdown({ content, streaming = false }: { content: string; streaming?: boolean }) {
  const blocks = useMemo(() => splitBlocks(content), [content]);
  return (
    <div className="md min-w-0 text-[16px] leading-[1.65] break-words [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_:not(pre)>code]:rounded-[2px] [&_:not(pre)>code]:bg-surface-2 [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.875em]">
      {blocks.map((b, i) => (
        <Block key={i} text={b} caret={streaming && i === blocks.length - 1} />
      ))}
      {streaming && blocks.length === 0 ? <Caret /> : null}
    </div>
  );
}
