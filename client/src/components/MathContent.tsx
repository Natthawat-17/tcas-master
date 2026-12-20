import { useMemo } from 'react';
import katex from 'katex';

interface MathContentProps {
  text: string;
  className?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return `<code>${escapeHtml(expr)}</code>`;
  }
}

function formatTextSegment(raw: string): string {
  let out = escapeHtml(raw);
  // Inline code `...`
  out = out.replace(
    /`([^`]+)`/g,
    '<code class="rounded bg-slate-100 px-1.5 py-0.5 text-[0.9em] text-indigo-700 dark:bg-slate-800 dark:text-indigo-300">$1</code>'
  );
  // Bold **...**
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold">$1</strong>');
  // Italic *...*
  out = out.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em class="italic">$1</em>');
  // Line breaks
  out = out.replace(/\n/g, '<br />');
  return out;
}

function renderRichMathHtml(input: string): string {
  if (!input) return '';
  // Tokenize display math $$...$$ and inline math $...$
  const pattern = /(\$\$[\s\S]+?\$\$|\$(?!\s)[^$\n]+?(?<!\s)\$)/g;
  const parts = input.split(pattern);

  return parts
    .map((part) => {
      if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
        return renderLatex(part.slice(2, -2), true);
      }
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        return renderLatex(part.slice(1, -1), false);
      }
      return formatTextSegment(part);
    })
    .join('');
}

export function MathContent({ text, className = '' }: MathContentProps) {
  const html = useMemo(() => renderRichMathHtml(text), [text]);
  return (
    <div
      className={`leading-relaxed break-words ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
