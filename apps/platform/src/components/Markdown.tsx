import type { ReactNode } from 'react'
/** Markdown mínimo y seguro: crea elementos de React, nunca inserta HTML. */
const inline = (s: string): ReactNode[] => s.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g).map((x, i) => (x.startsWith('**') ? <strong key={i} className="font-semibold text-fg">{x.slice(2, -2)}</strong> : x.startsWith('`') ? <code key={i} className="num rounded-sm bg-raised px-1 py-0.5 text-[0.9em]">{x.slice(1, -1)}</code> : x.length > 2 && x.startsWith('*') && x.endsWith('*') ? <em key={i}>{x.slice(1, -1)}</em> : x))
export function Markdown({ text }: { text: string }) {
  const out: ReactNode[] = []; let list: { ol: boolean; items: string[] } | null = null
  const flush = () => { if (list) { const T = list.ol ? 'ol' : 'ul'; out.push(<T key={out.length} className={`${list.ol ? 'list-decimal' : 'list-disc'} space-y-1 pl-5 marker:text-mute`}>{list.items.map((x, i) => <li key={i}>{inline(x)}</li>)}</T>); list = null } }
  for (const l of text.split('\n')) {
    const li = l.match(/^\s*(?:([-*•])|(\d+)[.)])\s+(.*)/), h = l.match(/^#{1,4}\s+(.*)/)
    if (li) { const ol = !!li[2]; if (list && list.ol !== ol) flush(); (list ??= { ol, items: [] }).items.push(li[3]!); continue }
    flush(); if (h) out.push(<h3 key={out.length} className="pt-1 text-[16px]">{inline(h[1]!)}</h3>); else if (l.trim()) out.push(<p key={out.length}>{inline(l)}</p>)
  }
  flush(); return <div className="space-y-2.5 text-[15px] leading-relaxed text-soft">{out}</div>
}
