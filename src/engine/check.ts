import { clauses, margins, type Kind } from "./model.ts";
import { LEASE, MODEL, TERMS, type Topic } from "./rules.ts";
import { sentences, type Sentence } from "./split.ts";

export type Type = "lease" | "terms";
export type Finding = Topic & { id: string; at: Sentence[]; words: string[] };
export type Fact = { name: string; value: string; at: Sentence };
export type Report = { type: Type; sentences: number; findings: Finding[]; facts: Fact[]; missing: { title: string; why: string }[] };

const count = (t: string, re: RegExp) => (t.match(re) ?? []).length;
export const guess = (t: string): Type => (count(t, /\b(?:landlord|tenant|lessor|lessee|premises|security deposit|monthly rent)s?\b/gi) > count(t, /\b(?:account|service|website|content|user|app|subscription|platform)s?\b/gi) ? "lease" : "terms");
const ORDER = { push: 0, ask: 1, know: 2 };

/** `all` holds the sentences in English. For a translated document, their positions still point at the original. */
export function check(text: string, type: Type = guess(text), all: Sentence[] = sentences(text)): Report {
  const found = new Map<string, Finding>();
  const add = (id: string, topic: Topic, s: Sentence, words: string[]) => { const f = found.get(id); if (f) { f.at.push(s); f.words.push(...words); } else found.set(id, { id, title: topic.title, weight: topic.weight, why: topic.why, ask: topic.ask, at: [s], words: [...words] }); };
  for (const s of all) {
    for (const rule of type === "lease" ? LEASE : TERMS) { if (rule.not?.test(s.text)) continue; const m = rule.any.map((re) => re.exec(s.text)).find(Boolean); if (m) add(rule.id, rule, s, []); }
    // The model learned from terms of service, so it has nothing to say about leases.
    if (type === "terms") { const kinds = clauses(s.text); if (kinds.length) { const { why } = margins(s.text); for (const k of kinds as Kind[]) add(k, MODEL[k], s, why(k)); } }
  }
  const findings = [...found.values()].sort((a, b) => ORDER[a.weight] - ORDER[b.weight] || a.at[0]!.start - b.at[0]!.start);
  return { type, sentences: all.length, findings, facts: type === "lease" ? facts(all) : [], missing: type === "lease" ? missing(text) : [] };
}

// Amounts in the main currencies, written before or after the number.
const AMOUNT = String.raw`(?:(?:[$€£₹¥₩₽₺₫฿₴]|\b(?:Rs\.?|INR|USD|EUR|GBP|CHF|MXN|BRL|R\$))\s?\d[\d,. ]*\d|(?:[$€£₹¥₩₽₺₫฿₴]|\bRs\.?)\s?\d|\b\d[\d,. ]*\d\s?(?:€|£|₹|₽|zł|kr\b|(?:US )?dollars?\b|euros?\b|EUR\b|rupees?\b|pesos?\b|yen\b|yuan\b|rubles?\b|won\b|pounds?\b|reais\b|francs?\b))`;
const DAY = String.raw`(?:(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}(?:st|nd|rd|th)?,? \d{4}|\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:January|February|March|April|May|June|July|August|September|October|November|December),? \d{4}|\d{1,2}[/.]\d{1,2}[/.]\d{2,4})`;
const f = (s: string) => new RegExp(s.replaceAll("{$}", AMOUNT).replaceAll("{D}", DAY), "i"), MONEY = f("{$}");
const LOOK: [string, RegExp, RegExp][] = [
  ["Rent", /\brent\b/i, f("({$})(?=[^.]{0,40}(?:per|each|a|every) month|[^.]{0,20}monthly)|(?:monthly rent|rent (?:is|of|shall be|will be)|month(?:ly)?)[^.$]{0,50}?({$})")],
  ["Security deposit", /deposit|bond/i, f("(?:(?:security )?deposit|\\bbond)[^.$]{0,60}?({$})|({$})[^.$]{0,40}(?:(?:security )?deposit|\\bbond)")],
  ["Late fee", /late|delay|overdue/i, f("({$}(?: (?:per|each|a|every|for each|for every) day)?)")],
  ["Starts", /begin|commenc|start|from|term/i, f("(?:begin\\w*|commenc\\w*|start\\w*|from)[^.]{0,20}?({D})")],
  ["Ends", /end|expir|through|until|terminat/i, f("(?:end\\w*|expir\\w*|through|until|terminat\\w*|to)[^.]{0,15}?({D})")],
  ["Notice to leave", /notice/i, /(?:tenant|lessee|resident|you)\b[^.]{0,120}?((?:at least )?(?:\w+ \()?\d{2}\)? days)(?:'|’)?[^.]{0,30}notice[^.]{0,120}(?:vacat|renew|terminat|leav|mov)|(?:tenant|lessee|resident|you)\b[^.]{0,60}notice[^.]{0,30}?((?:at least )?(?:\w+ \()?\d{2}\)? days)[^.]{0,30}(?:before|prior)/i],
];
function facts(all: Sentence[]): Fact[] {
  const out: Fact[] = [];
  for (const [name, near, re] of LOOK) for (const s of all) { if (!near.test(s.text) || (name === "Rent" && /late|deposit/i.test(s.text) && !/monthly rent/i.test(s.text)) || (name === "Late fee" && !MONEY.test(s.text))) continue; const m = re.exec(s.text); const v = m && (m[1] ?? m[2]); if (v) { out.push({ name, value: v.replace(/\$\s/, "$"), at: s }); break; } }
  return out;
}

const EXPECT: [string, string, RegExp][] = [
  ["When you get your deposit back", "A lease that takes a deposit should say how many days they have to return it.", /deposit[^.]{0,200}(?:within|no later than)[^.]{0,30}days|within[^.]{0,30}days[^.]{0,120}(?:return|refund)[^.]{0,60}deposit/i],
  ["Notice before they come in", "Look for a number of hours or days. Your state may set one anyway.", /(?:\d+|twenty-four|forty-eight|reasonable)[^.]{0,30}(?:hours?|days?)?(?:'|’)?[^.]{0,30}notice[^.]{0,100}(?:enter|entry|inspect|access)|(?:enter|entry|inspect|access)[^.]{0,120}(?:\d+|twenty-four|forty-eight|reasonable)[^.]{0,30}notice/i],
  ["Who fixes things that wear out", "It should say the landlord keeps the heat, water and appliances working.", /(?:landlord|lessor|owner|management)[^.]{0,60}(?:shall|will|must|agrees? to|is responsible)[^.]{0,60}(?:maintain|repair|keep)/i],
];
const missing = (text: string) => EXPECT.filter(([, , re]) => !re.test(text.replace(/\s+/g, " "))).map(([title, why]) => ({ title, why }));
