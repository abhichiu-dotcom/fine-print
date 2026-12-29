export type Sentence = { start: number; end: number; text: string };
const SHORT = /(?:\b(?:no|nos|inc|ltd|co|corp|llc|st|ave|apt|mr|mrs|ms|dr|jr|sr|vs|sec|art|para|approx|e\.g|i\.e|u\.s|u\.s\.a|etc|a\.m|p\.m)|\b[A-Z]|(?:^|\s)\(?\d{1,2}(?:\.\d{1,2})*|(?:^|\s)\(?[a-z])\.$/i;

/** Cut text into sentences, keeping the exact position of each one so it can be marked on the page. */
export function sentences(text: string): Sentence[] {
  const out: Sentence[] = [];
  const push = (a: number, b: number) => { while (a < b && /\s/.test(text[a]!)) a++; while (b > a && /\s/.test(text[b - 1]!)) b--; if (b - a > 1) out.push({ start: a, end: b, text: text.slice(a, b).replace(/\s+/g, " ") }); };
  let from = 0;
  const cut = /[.!?]["”’)]*(?=\s)|\n[ \t]*\n|\n(?=[ \t]*(?:\(?[a-z0-9]{1,3}[.)]|[-•*])\s)/gi;
  for (let m = cut.exec(text); m; m = cut.exec(text)) {
    const end = m.index + m[0].length;
    if (/^[.!?]/.test(m[0])) { if (m[0][0] === "." && SHORT.test(text.slice(Math.max(0, m.index - 12), m.index + 1))) continue; if (!/^\s+["“(]?[A-Z0-9•-]/.test(text.slice(end, end + 6))) continue; }
    push(from, end); from = end;
  }
  push(from, text.length);
  return out;
}
