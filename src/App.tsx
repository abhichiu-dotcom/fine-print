import { useCallback, useMemo, useRef, useState } from "react";
import { check, guess, type Finding, type Report, type Type } from "./engine/check.ts";
import { TYPES, read } from "./engine/files.ts";
import { split, type Sentence } from "./engine/split.ts";
import { tidy } from "./engine/tidy.ts";
import { IN_CHROME, detect, direction, name } from "./lang/languages.ts";
import { plain } from "./lang/plain.ts";
import { plan, translate } from "./lang/translate.ts";
import { LEASE, LEASE_ES, TERMS } from "./samples.ts";
import { About } from "./ui/About.tsx";
import { Languages } from "./ui/Languages.tsx";
import { Marked } from "./ui/Marked.tsx";
import { Panel, wording } from "./ui/Panel.tsx";

type Doc = { text: string; title: string; lang: string };
/** `plain` is the translation as it reads, and `all` the same with contract wording put back for the checks. */
type Reading = { plain: Sentence[]; all: Sentence[]; english: string };
type Work = { label: string; share?: number };
type Gate = { lang: string; bytes: number; ok: () => void; no: () => void };
const stored = () => { try { return localStorage.getItem("fine-print-language") ?? "en"; } catch { return "en"; } };
const STOPPED = "stopped";

export function App() {
  const [text, setText] = useState(""), [doc, setDoc] = useState<Doc>(), [reading, setReading] = useState<Reading>(), [type, setType] = useState<Type>(), [want, setWant] = useState(stored);
  const [words, setWords] = useState<{ to: string; map: Map<string, string> }>({ to: "en", map: new Map() }), [work, setWork] = useState<Work>(), [gate, setGate] = useState<Gate>();
  const [error, setError] = useState(""), [trouble, setTrouble] = useState(""), [busy, setBusy] = useState(false), [over, setOver] = useState(false), [about, setAbout] = useState(false), [open, setOpen] = useState<string>(), [view, setView] = useState<"original" | "english">("original");
  const input = useRef<HTMLInputElement>(null), page = useRef<HTMLDivElement>(null), job = useRef(0);
  const kind = type ?? guess(reading?.english ?? ""), report = useMemo(() => (reading ? check(reading.english, kind, reading.all) : undefined), [reading, kind]);

  /** Translate on this device, asking first if something has to be downloaded. */
  const carry = useCallback(async (texts: string[], from: string, to: string, me: number, label: string) => {
    if (from === to) return texts;
    const live = () => me === job.current, p = await plan(from, to), other = name(from === "en" ? to : from);
    if (!p) throw new Error(from === "en" ? `This browser can't translate into ${other}.${IN_CHROME.has(to) ? " Chrome or Edge on a computer can." : ""}` : `${IN_CHROME.has(from) ? `This browser can't translate from ${other}. Open Fine Print in Chrome or Edge on a computer, which can.` : `Fine Print can't read ${other} yet.`} You can also paste an English translation of the document.`);
    if (!live()) throw new Error(STOPPED);
    if (!p.ready) await new Promise<void>((ok, no) => setGate({ lang: other, bytes: p.bytes, ok: () => { setGate(undefined); ok(); }, no: () => { setGate(undefined); no(new Error(STOPPED)); } }));
    setWork({ label });
    try { return await translate(texts, from, to, p.by, (stage, share) => live() && setWork({ label: stage === "download" ? `Getting the ${other} translator` : label, share }), live); } finally { if (live()) setWork(undefined); }
  }, []);

  const start = async (t: string, title: string, lang?: string) => {
    const me = ++job.current; setError(""); setTrouble(""); setGate(undefined); setOpen(undefined); setReading(undefined); setView("original"); setWork({ label: "Reading the document" }); scrollTo(0, 0);
    try {
      const from = lang ?? (await detect(t)), parts = split(t, from); if (me !== job.current) return;
      setDoc({ text: t, title, lang: from }); if (!lang) setType(undefined);
      const out = await carry(parts.map((s) => s.text), from, "en", me, `Translating from ${name(from)}`); if (me !== job.current) return;
      const read = parts.map((s, i) => ({ ...s, text: out[i]! })), all = from === "en" ? read : read.map((s) => ({ ...s, text: tidy(s.text) })), english = from === "en" ? t : all.map((s) => s.text).join("\n\n"), next = { plain: read, all, english };
      setReading(next); setWork(undefined);
      const to = want === "doc" ? from : want, r = check(english, lang ? kind : guess(english), all); setWords({ to: "en", map: new Map() });
      if (to !== "en") await explain(next, r, to, me);
    } catch (e) { if (me !== job.current) return; setWork(undefined); const m = e instanceof Error ? e.message : String(e); setTrouble(m === STOPPED ? "" : m); }
  };
  /** Put the findings into the chosen language. */
  const explain = async (next: Reading, r: Report, to: string, me: number) => {
    const list = [...wording(r), ...r.findings.map((f) => tame(f.at[0]!, next))];
    try { const out = await carry(list.map(plain), "en", to, me, `Writing the results in ${name(to)}`); if (me === job.current) setWords({ to, map: new Map(list.map((t, i) => [t, out[i]!])) }); }
    catch (e) { if (me !== job.current) return; setWords({ to: "en", map: new Map() }); const m = e instanceof Error ? e.message : String(e); setTrouble(m === STOPPED ? "The results are in English." : `${m} The results are in English for now.`); }
  };
  const choose = (w: string) => {
    setWant(w); try { localStorage.setItem("fine-print-language", w); } catch { /* it just won't be remembered */ }
    if (!doc || !report) return; const to = w === "doc" ? doc.lang : w, me = ++job.current; setGate(undefined); setWork(undefined); setTrouble("");
    if (to === "en") setWords({ to, map: new Map() }); else void explain(reading!, report, to, me);
  };
  const as = (t: Type) => { setType(t); setOpen(undefined); if (reading && words.to !== "en") void explain(reading, check(reading.english, t, reading.all), words.to, ++job.current); };
  const leave = () => { job.current++; setDoc(undefined); setReading(undefined); setText(""); setWork(undefined); setGate(undefined); setTrouble(""); setError(""); };
  const take = async (f?: File) => { if (!f) return; setBusy(true); setError(""); try { await start(await read(f), f.name); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); } };
  const go = () => { if (text.trim().length < 40) return setError("Paste a bit more of the document first."); void start(text, "Pasted text"); };
  const show = (f: Finding, i = 0) => { setOpen(f.id); requestAnimationFrame(() => page.current?.querySelector(`[data-at="${f.at[i]!.start}"]`)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })); };
  const pick = (ids: string[]) => { const next = ids[(ids.indexOf(open ?? "") + 1) % ids.length]!; setOpen(next); requestAnimationFrame(() => document.getElementById(`f-${next}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" })); };

  const say = (t: string) => words.map.get(t) ?? t, foreign = !!doc && doc.lang !== "en";
  const value = (t: string) => { const d = /[a-z]{3}/i.test(t) && /\d{4}/.test(t) ? new Date(`${t.replace(/(\d)(?:st|nd|rd|th)/, "$1")} UTC`) : undefined; return d && !Number.isNaN(+d) ? d.toLocaleDateString(words.to, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }) : say(t); };
  // Only worth repeating when it isn't already on the page in a language the reader chose.
  const clause = foreign && words.to !== doc!.lang ? (f: Finding) => say(tame(f.at[0]!, reading)) : !foreign && words.to !== "en" ? (f: Finding) => say(f.at[0]!.text) : undefined;
  const other = doc && words.to !== doc.lang ? { name: name(doc.lang), dir: direction(doc.lang), ask: async (t: string) => (doc.lang === "en" ? t : (await carry([plain(t)], "en", doc.lang, job.current, `Translating into ${name(doc.lang)}`))[0]!) } : undefined;

  return (
    <>
      <header className="bar"><button className="brand" onClick={leave}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><rect x="3" y="2" width="18" height="20" rx="2.5" /><path d="M7 7h10M7 16.5h7" /><path d="M7 11.75h10" className="hot" /></svg>Fine Print</button><nav>{doc && <button className="plain" onClick={leave}><span className="long">Check another document</span><span className="short">New document</span></button>}<button className="plain" onClick={() => setAbout(true)}>How it works</button></nav></header>
      {!doc && !work ? (
        <main className="intro">
          <h1>Know what you're signing, even in another language.</h1>
          <p>Fine Print marks the clauses in a lease or an app's terms that could cost you, and explains them in the language you choose. The document never leaves this device.</p>
          <div className="drop" data-over={over} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); }}>
            <textarea aria-label="Your document" dir="auto" value={text} onChange={(e) => { setText(e.target.value); setError(""); }} placeholder="Paste the document here, or drop a PDF, Word or text file." spellCheck={false} />
            <div className="row"><label htmlFor="want">Explain it in</label><Languages id="want" value={want} pick={choose} doc="" /><span className="push" /><button onClick={() => input.current?.click()} disabled={busy}>Choose a file</button><button className="solid" onClick={go} disabled={busy}>{busy ? "Reading…" : "Check it"}</button></div>
          </div>
          <input ref={input} type="file" accept={TYPES} hidden aria-label="Choose a document" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void take(f); }} />
          {error && <p className="error" role="alert">{error}</p>}
          <p className="try">Try an example: <button className="plain" onClick={() => start(LEASE, "Example lease")}>a bad lease</button>, <button className="plain" onClick={() => start(LEASE_ES, "Example lease in Spanish")}>one in Spanish</button>, or <button className="plain" onClick={() => start(TERMS, "Example app terms")}>an app's terms</button>. All of them are made up.</p>
        </main>
      ) : (
        <main className="desk">
          <section className="doc" aria-label="Your document">
            {doc && <div className="tools"><b title={doc.title}>{doc.title}</b><span className="pair"><label htmlFor="from">Written in</label><Languages id="from" value={doc.lang} pick={(c) => start(doc.text, doc.title, c)} /></span>{foreign && reading && <div className="seg" role="group" aria-label="Show the document"><button aria-pressed={view === "original"} onClick={() => setView("original")}>Original</button><button aria-pressed={view === "english"} onClick={() => setView("english")}>English</button></div>}</div>}
            <div className="sheet"><div className="paper" ref={page} dir={view === "english" ? "ltr" : "auto"} lang={view === "english" ? "en" : doc?.lang}>{doc && <Marked text={doc.text} findings={report?.findings ?? []} open={open} onPick={pick} say={say} swap={view === "english" ? reading?.plain : undefined} />}</div></div>
          </section>
          <aside className="panel" aria-label="What we found">
            {doc && <div className="tools">{report && <span className="pair"><label htmlFor="kind">Read as</label><select id="kind" value={kind} onChange={(e) => as(e.target.value as Type)}><option value="lease">a lease</option><option value="terms">terms of service</option></select></span>}<span className="push" /><span className="pair"><label htmlFor="to">Explain in</label><Languages id="to" value={want} pick={choose} doc={doc.lang} /></span></div>}
            <div className="found" dir={direction(words.to)} lang={words.to}>
              {gate && <Ask gate={gate} />}
              {work && !gate && <div className="work" role="status" dir="ltr"><p>{work.label}…{work.share !== undefined && ` ${Math.round(work.share * 100)}%`}</p><div><i style={{ width: `${(work.share ?? 0.04) * 100}%` }} /></div></div>}
              {trouble && <p className="warn" role="alert" dir="ltr">{trouble}</p>}
              {!report && !work && !gate && !trouble && doc && <div className="gate"><h2>Not checked yet</h2><p>This document is in {name(doc.lang)}, and it has to be translated before it can be checked. If that's the wrong language, pick the right one above it.</p><button className="solid" onClick={() => start(doc.text, doc.title, doc.lang)}>Translate and check</button></div>}
              {report && doc && <Panel report={report} open={open} show={show} close={() => setOpen(undefined)} say={say} value={value} clause={clause} other={other} translated={foreign} />}
            </div>
          </aside>
        </main>
      )}
      {about && <About close={() => setAbout(false)} />}
    </>
  );
}

/** The clause as the translator wrote it, before any contract wording was put back. */
const tame = (s: Sentence, r?: Reading) => r?.plain.find((x) => x.start === s.start)?.text ?? s.text;

function Ask({ gate }: { gate: Gate }) {
  return <div className="gate" dir="ltr" lang="en"><h2>Download the {gate.lang} translator?</h2><p>{gate.bytes ? `It's ${Math.round(gate.bytes / 1e6)} MB, and it's kept for next time.` : "Your browser has one built in. It downloads once and is kept for next time."} It runs on this device, so your document still isn't sent anywhere.</p><div><button className="solid" onClick={gate.ok}>Download and continue</button><button onClick={gate.no}>Not now</button></div></div>;
}
