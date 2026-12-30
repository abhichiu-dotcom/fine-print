import { useEffect, useRef } from "react";
import m from "../engine/metrics.json";

const NAMES: Record<string, string> = { arbitration: "Forced arbitration", change: "Changing the terms or service", content: "Removing your content", court: "Which court you'd use", law: "Which law applies", liability: "Limiting what they owe you", termination: "Closing your account", using: "Agreeing by using it" };
const pct = (x: number) => `${Math.round(x * 100)}%`;
export function About({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={close} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}><div>
      <h2>How it works, and how far to trust it</h2>
      <p><b>This isn't legal advice.</b> A document with no marks can still be a bad deal, and some marked clauses are perfectly fair. What's allowed depends on where you live.</p>
      <h3>Terms of service</h3>
      <p>A small model learned from {m.train_companies} real terms of service, where legal experts had marked each clause that could be unfair to users. It weighs the words and short phrases in every sentence. A second set of written patterns looks for things the experts didn't mark, such as automatic renewals and AI training.</p>
      <p>The model was then tested on {m.test_companies} other companies it had never seen. It found <b>{pct(m.any.recall)}</b> of the clauses the experts marked, and <b>{pct(m.any.precision)}</b> of its own marks matched theirs.</p>
      <div className="scroll"><table><thead><tr><th>Kind of clause</th><th>Found</th><th>Marks that matched</th><th>Right about the whole document</th></tr></thead><tbody>{Object.entries(m.kinds).map(([k, v]) => <tr key={k}><td>{NAMES[k]}</td><td>{pct(v.recall)}</td><td>{pct(v.precision)}</td><td>{v.contracts_right} of {m.test_companies}</td></tr>)}</tbody></table></div>
      <p>The last column asks a simpler question: does this document have such a clause anywhere?</p>
      <h3>Other languages</h3>
      <p>A document in another language is translated into English first, sentence by sentence, and then checked. The marks go back on the original words. Chrome and Edge on a computer have a translator built in. Other browsers can download a small one, made by Mozilla for Firefox.</p>
      <p>Computers translate contracts unevenly, so <b>expect it to miss more than it does in English</b>. When 12 of the test companies' terms were put through Spanish and back, it found 65% of the marked clauses instead of 70%. In made-up leases it found 18 of 24 planted clauses in Russian and Chinese, the two languages kept aside to test on. What it says about the law is about the US, whatever language you read it in.</p>
      <h3>Leases</h3>
      <p>Leases use written patterns only. They were checked against made-up leases and read against about 3,400 sentences from real commercial leases to remove false alarms. They <b>haven't been scored on a set of real home leases</b>, so there's no accuracy number for them.</p>
      <h3>Privacy</h3>
      <p>Everything runs in this tab, including the translation. Your document isn't uploaded or saved.</p>
      <h3>Sources</h3>
      <ul>
        <li><a href="https://doi.org/10.1007/s10506-021-09288-2">Ruggeri and others (2021)</a>, who built the 100 marked documents. It extends <a href="https://arxiv.org/abs/1805.01217">CLAUDETTE</a> by Lippi and others (2019).</li>
        <li><a href="https://attorneygeneral.delaware.gov/wp-content/uploads/sites/50/2024/10/2024-12-22-Open-Letter-to-Landlords.pdf">Delaware's attorney general</a>, on lease terms landlords there can't use.</li>
        <li><a href="https://www.uwlax.edu/globalassets/offices-services/it-make$-cents/10-deadly-sins-of-a-lease.pdf">University of Wisconsin–La Crosse</a>, on ten terms that can void a Wisconsin lease.</li>
        <li><a href="https://www.findlaw.com/realestate/landlord-tenant-law/standard-lease-provisions.html">FindLaw</a>, on lease clauses that often can't be enforced.</li>
        <li><a href="https://github.com/mozilla/translations">Mozilla's translation models</a> and the <a href="https://github.com/browsermt/bergamot-translator">Bergamot</a> engine, under the MPL 2.0. The models are fetched from <a href="https://www.npmjs.com/org/langle">npm</a> through jsDelivr.</li>
      </ul>
      <p><a href="https://github.com/abhichiu-dotcom/fine-print">Source code on GitHub</a></p>
      <button className="solid" onClick={() => ref.current?.close()}>Close</button>
    </div></dialog>
  );
}
