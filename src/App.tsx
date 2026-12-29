import { useDeferredValue, useMemo, useRef, useState } from "react";
import { check, guess, type Finding, type Type } from "./engine/check.ts";
import { TYPES, read } from "./engine/files.ts";
import type { Weight } from "./engine/rules.ts";
import type { Sentence } from "./engine/split.ts";
import { LEASE, TERMS } from "./samples.ts";
import { About } from "./ui/About.tsx";

const NAMES: Record<Weight, string> = { push: "Push back on these", ask: "Ask about these", know: "Good to know" };
/** You can negotiate a lease. Nobody negotiates an app's terms. */
const WATCH = { name: "Watch out for these", small: "These take away ways to get help if something goes wrong." };
const SMALL: Record<Weight, string> = { push: "Very one-sided, and in many places not allowed.", ask: "Common, but the details matter.", know: "Normal, as long as it doesn't surprise you." };

export function App() {
  const [text, setText] = useState(""), [done, setDone] = useState(false), [type, setType] = useState<Type>(), [error, setError] = useState(""), [busy, setBusy] = useState(false), [over, setOver] = useState(false), [about, setAbout] = useState(false), [open, setOpen] = useState<string>();
  const input = useRef<HTMLInputElement>(null), page = useRef<HTMLDivElement>(null);
  const kind = type ?? guess(text), late = useDeferredValue(done ? text : ""), report = useMemo(() => check(late, kind), [late, kind]);
  const start = (t: string) => { setText(t); setType(undefined); setOpen(undefined); setError(""); setDone(true); scrollTo(0, 0); };
  const take = async (f?: File) => { if (!f) return; setBusy(true); setError(""); try { start(await read(f)); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } };
  const go = () => { if (text.trim().split(/\s+/).length < 8) return setError("Paste a bit more of the document first."); start(text); };
  const show = (f: Finding, i = 0) => { setOpen(f.id); requestAnimationFrame(() => page.current?.querySelector(`[data-at="${f.at[i]!.start}"]`)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); };
  const pick = (ids: string[]) => { const next = ids[(ids.indexOf(open ?? "") + 1) % ids.length]!; setOpen(next); requestAnimationFrame(() => document.getElementById(`f-${next}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" })); };
  const n = report.findings.length, push = report.findings.filter((f) => f.weight === "push").length;

  return (
    <>
      <header className="top"><button className="brand" onClick={() => { setDone(false); setText(""); }}>Fine Print</button><nav>{done && <button className="plain" onClick={() => { setDone(false); setText(""); }}><span className="long">Check another</span><span className="short">New</span> document</button>}<button className="plain" onClick={() => setAbout(true)}>How it works</button></nav></header>
      {!done ? (
        <main className="intro">
          <h1>Find the parts worth reading before you sign.</h1>
          <p>Paste a lease or an app's terms of service. Fine Print marks the clauses that could cost you and explains them in plain English. The document never leaves this device.</p>
          <div className="drop" data-over={over} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}>
            <textarea aria-label="Your document" value={text} onChange={(e) => { setText(e.target.value); setError(""); }} placeholder="Paste the document here, or drop a file." spellCheck={false} />
            <div className="row"><button className="solid" onClick={go} disabled={busy}>{busy ? "Reading the file…" : "Check it"}</button><button onClick={() => input.current?.click()} disabled={busy}>Choose a file</button><span>PDF, Word or text</span></div>
          </div>
          <input ref={input} type="file" accept={TYPES} hidden aria-label="Choose a document" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void take(f); }} />
          {error && <p className="error" role="alert">{error}</p>}
          <p className="try">Just looking? Try <button className="plain" onClick={() => start(LEASE)}>a bad lease</button> or <button className="plain" onClick={() => start(TERMS)}>an app's terms</button>. Both are made up.</p>
        </main>
      ) : (
        <main className="work">
          <section className="doc" aria-label="Your document"><div className="paper" ref={page}><Marked text={late} findings={report.findings} open={open} onPick={pick} /></div></section>
          <aside className="pad" aria-label="What we found">
            <h1>{n === 0 ? "No known clauses found" : push ? `${push} ${push === 1 ? "clause" : "clauses"} to ${kind === "lease" ? "push back on" : "watch out for"}` : `${n} ${n === 1 ? "clause" : "clauses"} worth reading`}</h1>
            <p>{n === 0 ? "That doesn't mean it's safe. This only knows the wordings it was taught, so read it yourself too." : push ? `And ${n - push} more worth knowing about.` : "Nothing here looks unusually one-sided."} <span className="kind">Read as <select aria-label="Kind of document" value={kind} onChange={(e) => { setType(e.target.value as Type); setOpen(undefined); }}><option value="lease">a lease</option><option value="terms">terms of service</option></select></span></p>
            {report.facts.length > 0 && <dl>{report.facts.map((f) => <div key={f.name}><dt>{f.name}</dt><dd>{f.value}</dd></div>)}</dl>}
            {(["push", "ask", "know"] as const).map((w) => { const list = report.findings.filter((f) => f.weight === w); return list.length > 0 && (
              <section key={w}><h2><mark className={w}>{kind === "terms" && w === "push" ? WATCH.name : kind === "terms" && w === "ask" ? "Worth a closer look" : NAMES[w]}</mark></h2><p className="small">{kind === "terms" && w === "push" ? WATCH.small : SMALL[w]}</p>
                <ul>{list.map((f) => <li key={f.id} id={`f-${f.id}`} data-open={open === f.id}>
                  <button aria-expanded={open === f.id} onClick={() => (open === f.id ? setOpen(undefined) : show(f))}>{f.title}</button>
                  {open === f.id && <div><p>{f.why}</p>{f.ask && <p className="say">{kind === "lease" ? <q>{f.ask}</q> : f.ask}</p>}{f.at.length > 1 && <Places f={f} show={show} />}</div>}
                </li>)}</ul></section>); })}
            {report.missing.length > 0 && <section><h2>Not found in this lease</h2><ul>{report.missing.map((m) => <li key={m.title} className="gone"><b>{m.title}</b><p>{m.why}</p></li>)}</ul></section>}
            <p className="small last">This isn't legal advice, and it misses things. In tests on real terms of service it found about 7 in 10 of the clauses that legal experts marked. For free help with a lease in the US, try <a href="https://www.lawhelp.org">LawHelp.org</a>.</p>
          </aside>
        </main>
      )}
      {about && <About close={() => setAbout(false)} />}
    </>
  );
}

function Places({ f, show }: { f: Finding; show: (f: Finding, i: number) => void }) {
  const [i, setI] = useState(0); const go = () => { const n = (i + 1) % f.at.length; setI(n); show(f, n); };
  return <p className="places">In {f.at.length} places. <button className="plain" onClick={go}>Show the next one</button></p>;
}

const RANK = { push: 0, ask: 1, know: 2 };
function Marked({ text, findings, open, onPick }: { text: string; findings: Finding[]; open?: string; onPick: (ids: string[]) => void }) {
  const marks = useMemo(() => { const m = new Map<number, { s: Sentence; f: Finding[] }>(); for (const f of findings) for (const s of f.at) { const x = m.get(s.start); if (x) x.f.push(f); else m.set(s.start, { s, f: [f] }); } return [...m.values()].sort((a, b) => a.s.start - b.s.start); }, [findings]);
  const out: React.ReactNode[] = []; let at = 0;
  for (const { s, f } of marks) {
    if (s.start > at) out.push(text.slice(at, s.start));
    const top = [...f].sort((a, b) => RANK[a.weight] - RANK[b.weight])[0]!, on = f.find((x) => x.id === open), pick = () => onPick(f.map((x) => x.id));
    out.push(<mark key={s.start} data-at={s.start} data-on={!!on} className={(on ?? top).weight} role="button" tabIndex={0} aria-label={`${f.map((x) => x.title).join(", ")}: ${s.text}`} onClick={pick} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}>{text.slice(s.start, s.end)}</mark>); at = s.end;
  }
  out.push(text.slice(at)); return <>{out}</>;
}
