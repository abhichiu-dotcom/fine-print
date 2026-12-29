import data from "./model.json" with { type: "json" };

export type Kind = "arbitration" | "change" | "content" | "court" | "law" | "liability" | "termination" | "using";
type Weights = { cut: number; bias: number; w: [number, number][] };
const model = data as unknown as { phrases: string[]; idf: number[]; kinds: Record<Kind, Weights> };
const index = new Map(model.phrases.map((p, i) => [p, i]));
const weights = Object.fromEntries(Object.entries(model.kinds).map(([k, v]) => [k, new Map(v.w)])) as Record<Kind, Map<number, number>>;
export const KINDS = Object.keys(model.kinds) as Kind[];

/** Must match tokens() in scripts/train.py exactly. */
export function tokens(text: string): string[] {
  const t = text.toLowerCase().replace(/-[lr][rcs]b-|``|''/g, " ").replace(/[’']/g, " ");
  return (t.match(/[a-z]+|[0-9]+/g) ?? []).map((x) => (/^[0-9]/.test(x) ? "0" : x));
}

/** One logistic regression per kind of clause, over the words and short phrases in a sentence. */
export function margins(text: string): { of: Record<Kind, number>; why: (k: Kind) => string[] } {
  const t = tokens(text), found = new Set<number>();
  for (let n = 1; n <= 3; n++) for (let i = 0; i + n <= t.length; i++) { const k = index.get(t.slice(i, i + n).join(" ")); if (k !== undefined) found.add(k); }
  let norm = 0; for (const k of found) norm += model.idf[k]! ** 2; norm = Math.sqrt(norm) || 1;
  const of = {} as Record<Kind, number>;
  for (const kind of KINDS) { let s = model.kinds[kind].bias; for (const k of found) s += (weights[kind].get(k) ?? 0) * (model.idf[k]! / norm); of[kind] = s; }
  return { of, why: (kind) => [...found].map((k) => [model.phrases[k]!, (weights[kind].get(k) ?? 0) * model.idf[k]!] as const).filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p]) => p) };
}
export function clauses(text: string): Kind[] {
  if (tokens(text).length < 4) return [];
  const { of } = margins(text); return KINDS.filter((k) => of[k] > model.kinds[k].cut);
}
