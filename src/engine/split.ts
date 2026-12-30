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

/** The same for any other language. Browsers know where sentences end in all of them. */
export function split(text: string, lang: string): Sentence[] {
  if (lang === "en") return sentences(text);
  const out: Sentence[] = [], cut = new Intl.Segmenter(lang, { granularity: "sentence" });
  let from = 0; const blocks: [number, number][] = [], gap = /\n[ \t]*\n|\n(?=[ \t]*(?:\(?[\p{L}\p{N}]{1,3}[.)]|[-•*])\s)/gu;
  for (let m = gap.exec(text); m; m = gap.exec(text)) { blocks.push([from, m.index]); from = m.index + m[0].length; } blocks.push([from, text.length]);
  for (const [a, b] of blocks) {
    // A single line break is just where the page ended the line, so it mustn't end the sentence.
    const block = text.slice(a, b).replace(/\n/g, " "); let start = 0, end = 0;
    const push = () => { let i = a + start, j = a + end; while (i < j && /\s/.test(text[i]!)) i++; while (j > i && /\s/.test(text[j - 1]!)) j--; if (j - i > 1) out.push({ start: i, end: j, text: text.slice(i, j).replace(/\s+/g, " ") }); start = end; };
    for (const { segment, index } of cut.segment(block)) { end = index + segment.length; if (/(?:^|[\s(])(?:\p{L}{1,2}|\d{1,2}(?:\.\d{1,2})*|art|abs|núm|num|sra|srta|dra|pág|inc|str|bzw|usw|ggf|dott|sig|avv|пункт|ст)\.\s*$/iu.test(block.slice(start, end))) continue; push(); }
    push();
  }
  return out;
}
