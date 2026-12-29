import { strFromU8, unzipSync } from "fflate";

export const TYPES = ".txt,.md,.pdf,.docx";
/** Read a document's text on this device. */
export async function read(file: File): Promise<string> {
  const name = file.name.toLowerCase(); let text = "";
  if (file.size > 25e6) throw new Error("That file is over 25 MB. Paste the text instead.");
  if (name.endsWith(".pdf")) text = await pdf(await file.arrayBuffer());
  else if (name.endsWith(".docx")) text = docx(new Uint8Array(await file.arrayBuffer()));
  else if (/\.(txt|md|text)$/.test(name) || file.type.startsWith("text/")) text = await file.text();
  else throw new Error("Use a PDF, a Word file (.docx) or a text file.");
  if (text.replace(/\s/g, "").length < 40) throw new Error(name.endsWith(".pdf") ? "There's no text in that PDF. It's probably a scan, so you'd need to copy the words out with your phone or another app first." : "There's hardly any text in that file.");
  return text.replace(/\r\n?/g, "\n");
}

async function pdf(data: ArrayBuffer) {
  const lib = await import("pdfjs-dist"); lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  let doc; try { doc = await lib.getDocument({ data }).promise; } catch (e) { throw new Error(e instanceof Error && e.name === "PasswordException" ? "That PDF has a password. Open it, save a copy without one, and try again." : "That PDF couldn't be opened. Paste the text instead."); }
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const { items } = await (await doc.getPage(p)).getTextContent(); let out = "", last: number | undefined, size = 10;
    for (const it of items) { if (!("str" in it)) continue; const y = it.transform[5] as number; if (last !== undefined && Math.abs(y - last) > 2) out += Math.abs(y - last) > size * 1.75 ? "\n\n" : "\n"; out += it.str; if (it.str.trim()) { last = y; size = it.height || size; } }
    pages.push(out);
  }
  // A sentence can run over a page break, so pages are joined with a single line break.
  return pages.join("\n");
}

export function docx(bytes: Uint8Array) {
  let xml: string; try { xml = strFromU8(unzipSync(bytes, { filter: (f) => f.name === "word/document.xml" })["word/document.xml"]!); } catch { throw new Error("That Word file couldn't be opened. Save it as .docx, or paste the text instead."); }
  const plain = (s: string) => s.replace(/&(lt|gt|quot|apos|amp);/g, (_, k: string) => ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[k]!).replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)));
  return (xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) ?? []).map((p) => [...p.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:(tab|br)\b[^>]*\/>/g)].map((m) => (m[2] ? (m[2] === "tab" ? "\t" : "\n") : plain(m[1] ?? ""))).join("")).join("\n\n");
}
