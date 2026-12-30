import { BY_NAME, name, own } from "../lang/languages.ts";
const label = (c: string) => (own(c).toLowerCase() === name(c).toLowerCase() ? name(c) : `${name(c)} (${own(c)})`);
/** A language picker. `doc` adds a choice that follows whatever language the document is in. */
export function Languages({ value, pick, doc, id }: { value: string; pick: (c: string) => void; doc?: string; id: string }) {
  return <select id={id} value={value} onChange={(e) => pick(e.target.value)}>
    {doc !== undefined && <><option value="en">English</option><option value="doc">{doc && doc !== "en" ? `Same as the document (${name(doc)})` : "Same as the document"}</option></>}
    {doc !== undefined ? <optgroup label="Another language">{BY_NAME.filter((c) => c !== "en").map((c) => <option key={c} value={c}>{label(c)}</option>)}</optgroup> : [...(BY_NAME.includes(value) ? [] : [value]), ...BY_NAME].map((c) => <option key={c} value={c}>{label(c)}</option>)}
  </select>;
}
