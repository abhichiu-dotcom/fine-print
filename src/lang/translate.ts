import { MODELS, type Model } from "./languages.ts";

/** Translation always happens on this device: with the browser's own translator, or with a small model that's downloaded once. */
export type Plan = { by: "browser" | "model"; ready: boolean; bytes: number };
type BrowserTranslator = { translate: (t: string) => Promise<string>; destroy: () => void };
type BrowserApi = { availability: (o: object) => Promise<string>; create: (o: object) => Promise<BrowserTranslator> };
const api = () => (globalThis as { Translator?: BrowserApi }).Translator;
const CACHE = "fine-print-translators", HOST = "https://cdn.jsdelivr.net/npm/@langle/mt-";
const list = (m: Model) => Object.entries(m.files).flatMap(([kind, parts]) => parts.map(([path, size, sha]) => ({ kind, path, size, sha })));
const address = (pair: string, m: Model, path: string) => `${HOST}${pair}@${m.v}/${path}`;

/** Some browsers offer a translator that never answers, so it only gets a few seconds. */
const soon = <T,>(p?: Promise<T>) => Promise.race([p, new Promise<undefined>((ok) => setTimeout(ok, 2500))]);

export async function plan(from: string, to: string): Promise<Plan | undefined> {
  try { const state = await soon(api()?.availability({ sourceLanguage: from, targetLanguage: to })); if (state && state !== "unavailable") return { by: "browser", ready: state === "available", bytes: 0 }; } catch { /* this browser doesn't know the pair */ }
  const m = MODELS[`${from}-${to}`]; if (!m) return undefined;
  const files = list(m); let ready = false;
  try { const c = await caches.open(CACHE); ready = (await Promise.all(files.map((f) => c.match(address(`${from}-${to}`, m, f.path))))).every(Boolean); } catch { /* storage is off */ }
  return { by: "model", ready, bytes: files.reduce((s, f) => s + f.size, 0) };
}

export type Progress = (stage: "download" | "translate", share: number) => void;
const known = new Map<string, string>();

/** Translate a list of texts. Anything already translated on this page is reused. */
export async function translate(texts: string[], from: string, to: string, by: Plan["by"], tell: Progress = () => {}, live = () => true): Promise<string[]> {
  if (from === to) return texts;
  const key = (t: string) => `${from}-${to} ${t}`, todo = [...new Set(texts)].filter((t) => /\p{L}/u.test(t) && !known.has(key(t)));
  if (todo.length) {
    const run = by === "browser" ? await browser(from, to, tell) : await model(from, to, tell); let done = 0; tell("translate", 0);
    // Longest first within small groups would reorder the page, so texts go in reading order.
    const size = by === "browser" ? 4 : 8;
    for (let i = 0; i < todo.length; i += size) { if (!live()) throw new Error("stopped"); const some = todo.slice(i, i + size), out = await run(some); some.forEach((t, k) => known.set(key(t), out[k] || t)); done += some.length; tell("translate", done / todo.length); }
  }
  return texts.map((t) => known.get(key(t)) ?? t);
}

let last: { pair: string; run: (t: string[]) => Promise<string[]>; end: () => void } | undefined;
async function browser(from: string, to: string, tell: Progress) {
  const pair = `browser ${from}-${to}`; if (last?.pair === pair) return last.run;
  const t = await api()!.create({ sourceLanguage: from, targetLanguage: to, monitor: (m: EventTarget) => m.addEventListener("downloadprogress", (e) => tell("download", (e as ProgressEvent).loaded)) });
  last?.end(); last = { pair, run: (some) => Promise.all(some.map((x) => t.translate(x))), end: () => t.destroy() }; return last.run;
}

/** Mozilla's Firefox Translations models, run by the Bergamot engine in a worker. */
async function model(from: string, to: string, tell: Progress) {
  const pair = `${from}-${to}`; if (last?.pair === pair) return last.run;
  const m = MODELS[pair]!, buffers = await fetchAll(pair, m, tell);
  last?.end(); last = undefined;
  const worker = new Worker(new URL("translator/translator-worker.js", document.baseURI)), waiting = new Map<number, { ok: (x: never) => void; no: (e: Error) => void }>(); let ids = 0;
  worker.onmessage = ({ data }: MessageEvent<{ id: number; result: never; error?: { message: string } }>) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.error) w?.no(new Error(data.error.message)); else w?.ok(data.result); };
  worker.onerror = () => { for (const w of waiting.values()) w.no(new Error("The translator stopped. Try a shorter document, or Chrome on a computer.")); waiting.clear(); };
  const call = <T,>(name: string, ...args: unknown[]) => new Promise<T>((ok, no) => { waiting.set(++ids, { ok: ok as never, no }); worker.postMessage({ id: ids, name, args }); });
  try {
    await call("initialize", { cacheSize: 0 });
    await call("loadTranslationModel", { from, to }, { model: buffers.model, shortlist: buffers.lex, vocabs: buffers.vocab ? [buffers.vocab] : [buffers.srcvocab, buffers.trgvocab], config: { "gemm-precision": m.gemm } });
  } catch (e) { worker.terminate(); throw e; }
  const run = async (some: string[]) => (await call<{ target: { text: string } }[]>("translate", { models: [{ from, to }], texts: some.map((text) => ({ text, html: false, qualityScores: false })) })).map((r) => r.target.text);
  last = { pair, run, end: () => worker.terminate() }; return run;
}

async function fetchAll(pair: string, m: Model, tell: Progress): Promise<Record<string, ArrayBuffer>> {
  const files = list(m), all = files.reduce((s, f) => s + f.size, 0); let got = 0, cache: Cache | undefined; tell("download", 0);
  try { cache = await caches.open(CACHE); } catch { /* storage is off, so it'll be fetched again next time */ }
  const parts = await Promise.all(files.map(async (f) => {
    const url = address(pair, m, f.path); let r = await cache?.match(url), fresh = false;
    if (!r) { fresh = true; try { r = await fetch(url, { credentials: "omit" }); } catch { r = undefined; } if (!r?.ok) throw new Error("The translator couldn't be downloaded. Check your connection and try again."); }
    const data = await r.arrayBuffer();
    // Never run a file that isn't exactly the one this app was built with.
    const sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].map((b) => b.toString(16).padStart(2, "0")).join(""); if (sum !== f.sha) { await cache?.delete(url); throw new Error("The translator's files arrived damaged. Try again."); }
    if (fresh) try { await cache?.put(url, new Response(data)); } catch { /* no room to keep it */ }
    got += f.size; tell("download", got / all); return data;
  }));
  const out: Record<string, ArrayBuffer> = {};
  for (const kind of Object.keys(m.files)) { const mine = parts.filter((_, i) => files[i]!.kind === kind), whole = new Uint8Array(mine.reduce((s, b) => s + b.byteLength, 0)); let at = 0; for (const b of mine) { whole.set(new Uint8Array(b), at); at += b.byteLength; } out[kind] = whole.buffer; }
  return out;
}
