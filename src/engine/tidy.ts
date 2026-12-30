/** Translators choose everyday words where a contract in English would use a set phrase. This puts the set phrase back,
 *  so the same clause is recognized in any language. It's only used on translated text. */
const SWAP: [RegExp, string][] = [
  [/\b(?:renter|lessee|leaseholder|hirer|conductor|locatee|letter-out)\b/gi, "tenant"], [/\b(?:renters|lessees|conductors)\b/gi, "tenants"], [/\bcontract\b/gi, "agreement"], [/\b(?:the )?(?:property owner|lawner|leaser|rentor)\b/gi, "the landlord"], [/\brents\b/gi, "rent"],
  [/\b(?:delay|overdue|arrears|lateness|default)(?: payment)? (?:fee|surcharge|charge|penalty)s?\b/gi, "late fee"], [/\b(?:surcharge|penalty|fee|charge) (?:for|of) (?:the )?(?:delay|late payment|arrears|default)\b/gi, "late fee"],
  [/\bjointly and (?:in solidarity|solidarily|severely|separately)\b|\bin solidarity\b|\bsolidarily\b|\bjoint(?:ly)? and several(?:ly)? debtors\b|\bjoint debtors\b/gi, "jointly and severally"],
  [/\bas (?:it (?:is|stands)|(?:if )?(?:viewed|seen|inspected|found))\b|\bin (?:its|the) (?:current|present|existing) (?:state|condition)\b|\bin the state in which it is\b/gi, "as is"],
  [/\b(?:obliged|obligated|bound|liable) (?:in solid|as a whole)\b/gi, "jointly and severally liable"], [/\b(monthly|remaining|residual) (?:fee|canon|charge)\b/gi, "$1 rent"], [/\bcanon\b/gi, "rent"], [/\bvisits (?=can|may|must|shall|will)/gi, "guests "],
  [/\b((?:delay|late|overdue|arrears)[^.]{0,60}) (?:fine|penalty)\b/gi, "$1 late fee"], [/\b(?:regulations?|rules) of the (?:house|building|property|condominium)\b/gi, "house rules"], [/\b(repairs?|maintenance)( costs)? (?:are|is|shall be|will be) (?:borne by|the responsibility of|at the expense of|the obligation of|charged to|on) the tenant\b/gi, "$1$2 are paid by the tenant"],
  [/\b(automatic(?:ally)?)( be)? (?:extended|prolonged|prorogued)\b/gi, "$1$2 renewed"], [/\b(?:extended|prolonged) automatically\b/gi, "automatically renewed"], [/\bautomatic (?:extension|prolongation)\b/gi, "automatic renewal"],
  [/\b(?:immediately|directly) (?:required|demandable|enforceable|payable|claimable|exigible)\b/gi, "immediately due"], [/\b(?:due|payable) (?:immediately|at once|right away)\b/gi, "immediately due"],
  [/\b(?:entirety|totality)\b/gi, "entire"], [/^(?:It|This)( will| shall)?( be| is)? automatically renew(?:ed|s)?\b/i, "The lease will be automatically renewed"],
  [/\b(entire|whole|all)( of)?( the)? (outstanding|remaining|pending|residual) income\b/gi, "$1$2$3 $4 rent"],
  [/\b(?:will|shall|is|are|can|may)(?: not|not) (?:be )?(?:repaid|paid back|reimbursed|returned|refunded)\b/gi, "is not refundable"], [/\bnon-?reimbursable\b|\bnon-?returnable\b/gi, "non-refundable"],
  [/\b(?:change|replace)( the)? locks?\b/gi, "change the locks"], [/\b(?:go|going|resort|resorting|turn|turning) to (?:the )?courts?\b/gi, "resort to the courts"], [/\bjudicial (?:costs|expenses)\b/gi, "court costs"],
  [/\b(?:lawyers?|solicitors?|legal counsel|counsel)(?:['’]s?|s['’])? (?:fees|costs|expenses)\b/gi, "attorney's fees"], [/\blegal fees\b/gi, "attorney's fees"], [/\battorneys['’] fees\b/gi, "attorney's fees"],
  [/\bsub-?(?:rent|let|lease)(?:ted|ting|ed|ing)?\b/gi, "sublet"], [/\b(?:rules of procedure|internal (?:rules|regulations)|domestic (?:rules|regulations)|house regulations)\b/gi, "house rules"],
  [/\b(\d{1,2})(?:st|nd|rd|th|\.)? (January|February|March|April|May|June|July|August|September|October|November|December)\b/g, "$1 $2"],
  [/\b(?:arbitral|arbitrational) (?:tribunal|court|proceedings?|procedure)\b/gi, "arbitration"], [/\b(?:group|collective|mass) (?:action|lawsuit|claim)s?\b/gi, "class action"],
];
export const tidy = (text: string) => SWAP.reduce((t, [from, to]) => t.replace(from, to), text);
