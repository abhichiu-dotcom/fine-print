import { useMemo } from "react";
import type { Finding } from "../engine/check.ts";
import type { Sentence } from "../engine/split.ts";

const RANK = { push: 0, ask: 1, know: 2 };
type Props = { text: string; findings: Finding[]; open?: string; onPick: (ids: string[]) => void; say: (t: string) => string; swap?: Sentence[] };
/** The document with its clauses marked. With `swap`, every sentence is shown in translation instead. */
export function Marked({ text, findings, open, onPick, say, swap }: Props) {
  const marks = useMemo(() => { const m = new Map<number, { s: Sentence; f: Finding[] }>(); for (const f of findings) for (const s of f.at) { const x = m.get(s.start); if (x) x.f.push(f); else m.set(s.start, { s, f: [f] }); } return m; }, [findings]);
  const list = swap ?? [...marks.values()].map((m) => m.s).sort((a, b) => a.start - b.start), out: React.ReactNode[] = []; let at = 0;
  for (const s of list) {
    if (s.start < at) continue; if (s.start > at) out.push(text.slice(at, s.start)); at = s.end;
    const f = marks.get(s.start)?.f, words = swap ? s.text : text.slice(s.start, s.end); if (!f) { out.push(words); continue; }
    const top = [...f].sort((a, b) => RANK[a.weight] - RANK[b.weight])[0]!, on = f.find((x) => x.id === open), pick = () => onPick(f.map((x) => x.id));
    out.push(<mark key={s.start} data-at={s.start} data-on={!!on} className={(on ?? top).weight} role="button" tabIndex={0} aria-label={`${f.map((x) => say(x.title)).join(", ")}: ${words}`} onClick={pick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}>{words}</mark>);
  }
  out.push(text.slice(at)); return <>{out}</>;
}
