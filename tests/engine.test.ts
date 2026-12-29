import { describe, expect, it } from "vitest";
import python from "./python.json";
import { check, guess } from "../src/engine/check.ts";
import { KINDS, clauses, margins } from "../src/engine/model.ts";
import { sentences } from "../src/engine/split.ts";
import { FAIR, LEASE, TERMS } from "../src/samples.ts";

const ids = (t: string, type?: "lease" | "terms") => check(t, type).findings.map((f) => f.id);
describe("the trained model", () => {
  it("gives the same scores in the browser as it did in Python", () => { for (const { text, margins: m } of python) { const { of } = margins(text); for (const k of KINDS) expect(of[k]).toBeCloseTo((m as Record<string, number>)[k]!, 1); } });
  it("knows arbitration from everyday text", () => { expect(clauses("You agree that any dispute will be resolved by binding arbitration.")).toContain("arbitration"); expect(clauses("Choose a photo for your profile and tell people a bit about yourself.")).toEqual([]); });
});
describe("splitting", () => {
  it("keeps exact positions", () => { for (const t of [LEASE, TERMS, FAIR]) for (const s of sentences(t)) expect(t.slice(s.start, s.end).replace(/\s+/g, " ")).toBe(s.text); });
  it("doesn't break on numbers and abbreviations", () => expect(sentences("Rent is $1,150.00 at St. James Ave. in the U.S. today. Pay by the 1st.").length).toBe(2));
  it("joins lines that a PDF broke in the middle of a sentence", () => expect(sentences("The Landlord may enter\nthe premises at any time.\n\nNext part.").map((s) => s.text)[0]).toBe("The Landlord may enter the premises at any time."));
});
describe("leases", () => {
  const r = check(LEASE);
  it("knows a lease from terms of service", () => { expect(guess(LEASE)).toBe("lease"); expect(guess(FAIR)).toBe("lease"); expect(guess(TERMS)).toBe("terms"); });
  it("finds every planted clause and nothing else", () => expect(new Set(r.findings.map((f) => f.id))).toEqual(new Set(["joint", "renew", "late", "moveout", "accelerate", "violation", "asis", "repairs", "entry", "liable", "rules", "guests", "sublet", "fees", "jury", "holdover"])));
  it("stays quiet on a balanced lease", () => { expect(ids(FAIR)).toEqual([]); expect(check(FAIR).missing).toEqual([]); });
  it("reads the key facts", () => expect(Object.fromEntries(r.facts.map((f) => [f.name, f.value]))).toEqual({ Rent: "$1,150.00", "Security deposit": "$1,725.00", "Late fee": "$75.00", Starts: "August 1, 2027", Ends: "July 31, 2028", "Notice to leave": "at least 90 days" }));
  it("says what's missing", () => expect(r.missing).toHaveLength(3));
  it.each([
    ["entry", "Landlord may enter without notice in the event of an emergency.", false], ["entry", "Owner shall have access to the unit at all times.", true], ["fees", "The prevailing party shall recover its attorney's fees from Tenant.", false],
    ["lockout", "Upon default Landlord may change the locks and remove Tenant's belongings.", true], ["judgment", "Tenant authorizes any attorney to confess judgment against Tenant.", true], ["deposit", "The security deposit is non-refundable.", true],
    ["renew", "This lease will not automatically renew.", false], ["repairs", "Tenant shall pay for repairs caused by Tenant's misuse.", false], ["police", "More than two calls to the police in a year is a nuisance and grounds to evict.", true], ["notice", "Tenant waives any notice to quit.", true],
  ])("%s: %s", (id, text, yes) => expect(ids(text, "lease").includes(id)).toBe(yes));
});
describe("terms of service", () => {
  it("finds the clauses in the sample", () => { const f = ids(TERMS); for (const k of ["arbitration", "class", "renews", "refunds", "license", "training", "termination", "change", "liability", "law", "court", "using", "indemnify", "deadline", "share", "content"]) expect(f, k).toContain(k); });
  it("leaves the harmless sentences alone", () => { const marked = check(TERMS).findings.flatMap((f) => f.at.map((s) => s.text)).join(" "); for (const t of ["Keep your password private", "New members get a free week", "We usually reply in two working days", "You can choose your notification settings"]) expect(marked).not.toContain(t); });
  it("copes with nothing at all", () => expect(check("").findings).toEqual([]));
});
