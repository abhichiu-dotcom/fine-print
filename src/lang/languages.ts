import models from "./models.json" with { type: "json" };

/** Languages that Chrome and Edge can translate by themselves on a computer. */
const BUILT_IN = "ar bg bn cs da de el en es fi fr he hi hr hu id it ja kn ko lt mr nl no pl pt ro ru sk sl sv ta te th tr uk vi zh".split(" ");
export const IN_CHROME = new Set(BUILT_IN);
type Files = Record<string, [path: string, size: number, sha: string][]>;
export type Model = { v: string; gemm: string; files: Files };
export const MODELS = models as unknown as Record<string, Model>;
export const LANGUAGES = [...new Set([...BUILT_IN, ...Object.keys(MODELS).flatMap((k) => k.split("-"))])];

const english = new Intl.DisplayNames(["en"], { type: "language" });
export const name = (code: string) => { try { return english.of(code) ?? code; } catch { return code; } };
/** The language's name for itself. */
export const own = (code: string) => { try { const n = new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code; return n.charAt(0).toLocaleUpperCase(code) + n.slice(1); } catch { return code; } };
export const direction = (code: string) => (["ar", "fa", "he", "ur"].includes(code) ? "rtl" : "ltr");
export const BY_NAME = [...LANGUAGES].sort((a, b) => name(a).localeCompare(name(b)));

/** Work out what language a text is in. Loaded only when needed, because its word lists are big. */
export async function detect(text: string): Promise<string> {
  const { detect: guess } = await import("tinyld"), all = text.replace(/\s+/g, " ").trim(), third = Math.floor(all.length / 3), votes = new Map<string, number>();
  // Three separate pieces vote, so an English heading or a foreign address can't decide it.
  for (const at of all.length > 1500 ? [0, third, 2 * third] : [0]) { const code = guess(all.slice(at, at + 1200)); if (code) votes.set(code, (votes.get(code) ?? 0) + 1); }
  return [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "en";
}
