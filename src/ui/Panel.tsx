import { useState } from "react";
import type { Finding, Report } from "../engine/check.ts";
import type { Weight } from "../engine/rules.ts";

const LEASE: Record<Weight, [string, string]> = { push: ["Push back on these", "Very one-sided, and in many places not allowed."], ask: ["Ask about these", "Common, but the details matter."], know: ["Good to know", "Normal, as long as it doesn't surprise you."] };
/** You can negotiate a lease. Nobody negotiates an app's terms. */
const TERMS: Record<Weight, [string, string]> = { push: ["Watch out for these", "These take away ways to get help if something goes wrong."], ask: ["Worth a closer look", LEASE.ask[1]], know: LEASE.know };
const NOT_LEGAL = "This isn't legal advice, and it misses things.";

/** Everything the panel can say, so it can all be translated in one go. */
export function wording(r: Report): string[] {
  const w = r.type === "lease" ? LEASE : TERMS;
  return [headline(r), summary(r), ...(["push", "ask", "know"] as const).flatMap((k) => (r.findings.some((f) => f.weight === k) ? w[k] : [])), ...r.findings.flatMap((f) => [f.title, f.why, f.ask]), ...r.facts.flatMap((f) => [f.name, f.value]), ...r.missing.flatMap((m) => [m.title, m.why]), "Not found in this lease", "What the clause says", "What you could ask", "Tip", NOT_LEGAL].filter(Boolean);
}
const headline = (r: Report) => { const n = r.findings.length, p = r.findings.filter((f) => f.weight === "push").length; return n === 0 ? "No known clauses found" : p ? `${p} ${p === 1 ? "clause" : "clauses"} to ${r.type === "lease" ? "push back on" : "watch out for"}` : `${n} ${n === 1 ? "clause" : "clauses"} worth reading`; };
const summary = (r: Report) => { const n = r.findings.length, p = r.findings.filter((f) => f.weight === "push").length; return n === 0 ? "That doesn't mean it's safe. This only knows the wordings it was taught, so read it yourself too." : p ? (n - p ? `There are ${n - p} more worth knowing about.` : "Nothing else stood out.") : "Nothing here looks unusually one-sided."; };

type Props = { report: Report; open?: string; show: (f: Finding, i?: number) => void; close: () => void; say: (t: string) => string; value: (t: string) => string; clause?: (f: Finding) => string | undefined; other?: { name: string; ask: (t: string) => Promise<string>; dir: string }; translated: boolean };
export function Panel({ report, open, show, close, say, value, clause, other, translated }: Props) {
  const w = report.type === "lease" ? LEASE : TERMS, lease = report.type === "lease";
  return (
    <>
      <div className="head"><h1>{say(headline(report))}</h1><p>{say(summary(report))}</p></div>
      {report.facts.length > 0 && <dl>{report.facts.map((f) => <div key={f.name}><dt>{say(f.name)}</dt><dd>{value(f.value)}</dd></div>)}</dl>}
      {(["push", "ask", "know"] as const).map((k) => { const list = report.findings.filter((f) => f.weight === k); return list.length > 0 && (
        <section key={k}><h2><i className={k} />{say(w[k][0])} <span>{list.length}</span></h2><p className="small">{say(w[k][1])}</p>
          <ul>{list.map((f) => { const on = open === f.id, said = on ? clause?.(f) : undefined; return <li key={f.id} id={`f-${f.id}`} data-open={on}>
            <button aria-expanded={on} onClick={() => (on ? close() : show(f))}>{say(f.title)}<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden><path d="M2 4l4 4 4-4" /></svg></button>
            {on && <div><p>{say(f.why)}</p>
              {said && <div className="said"><b>{say("What the clause says")}</b><p>{said}</p></div>}
              {f.ask && <div className="ask"><b>{say(lease ? "What you could ask" : "Tip")}</b><p>{say(f.ask)}</p>{lease && other && <Other key={f.id} text={f.ask} other={other} />}</div>}
              {f.at.length > 1 && <Places f={f} show={show} />}</div>}
          </li>; })}</ul></section>); })}
      {report.missing.length > 0 && <section><h2>{say("Not found in this lease")}</h2><ul>{report.missing.map((m) => <li key={m.title} className="gone"><b>{say(m.title)}</b><p>{say(m.why)}</p></li>)}</ul></section>}
      <p className="small last">{say(NOT_LEGAL)} <span lang="en" dir="ltr">{translated ? "The document was translated by a computer first, so some meaning can get lost. Check anything important against the original. Comments about what's allowed describe US law, and yours may be different." : "In tests on real terms of service it found about 7 in 10 of the clauses that legal experts marked."} {lease && !translated && <>For free help with a lease in the US, try <a href="https://www.lawhelp.org">LawHelp.org</a>.</>}</span></p>
    </>
  );
}

/** The same question in the language of the lease, ready to send to the landlord. */
function Other({ text, other }: { text: string; other: NonNullable<Props["other"]> }) {
  const [out, setOut] = useState(""), [busy, setBusy] = useState(false), [bad, setBad] = useState("");
  const go = async () => { setBusy(true); setBad(""); try { setOut(await other.ask(text)); } catch (e) { setBad(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } };
  return out ? <p className="say" dir={other.dir}>{out}</p> : <><button className="plain" onClick={go} disabled={busy}>{busy ? "Translating…" : `Say it in ${other.name}`}</button>{bad && <p className="error" role="alert">{bad}</p>}</>;
}
function Places({ f, show }: { f: Finding; show: Props["show"] }) {
  const [i, setI] = useState(0); const go = () => { const n = (i + 1) % f.at.length; setI(n); show(f, n); };
  return <p className="places">In {f.at.length} places. <button className="plain" onClick={go}>Show the next one</button></p>;
}
