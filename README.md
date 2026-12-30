# Fine Print

[![Test and deploy](https://github.com/abhichiu-dotcom/fine-print/actions/workflows/deploy.yml/badge.svg)](https://github.com/abhichiu-dotcom/fine-print/actions/workflows/deploy.yml)

Paste a lease or an app's terms of service, in English or another language, and see the clauses worth reading. The explanations can be in English, in the document's own language, or in one you choose.

**[Open the live app](https://abhichiu-dotcom.github.io/fine-print/)**. Your document never leaves your browser. There are two made-up examples to try.

![A lease in Spanish with its clauses marked, and explained in English](docs/lease.png)

> This isn't legal advice. It misses things, and what's allowed depends on where you live.

## What it does

- **Marks the clauses** and sorts them by how one-sided they are.
- **Explains each one** and, for leases, gives you a question to ask before signing. It can put that question into the language of the lease.
- **Reads other languages**, works out which one it is, and marks the original text. You can switch between the original and a translation.
- **Pulls out the key facts** in a lease: rent, deposit, dates and notice.
- **Says what's missing**, such as when you'd get your deposit back.
- **Reads PDF, Word and text files** on your device.

## How well it works

Terms of service are checked by a small model: one logistic regression per kind of clause, over words and short phrases. It learned from 59 companies' terms, where legal experts had marked the clauses that could be unfair. It was then scored on **41 companies it had never seen**.

| Kind of clause | Found | Marks that matched the experts | Right about the whole document |
|---|---|---|---|
| Forced arbitration | 56% | 48% | 41 of 41 |
| Changing the terms or service | 68% | 70% | 41 of 41 |
| Removing your content | 63% | 64% | 38 of 41 |
| Which court you'd use | 96% | 70% | 37 of 41 |
| Which law applies | 74% | 73% | 37 of 41 |
| Limiting what they owe you | 69% | 64% | 40 of 41 |
| Closing your account | 65% | 74% | 38 of 41 |
| Agreeing by using it | 74% | 65% | 40 of 41 |
| **Any of these** | **73%** | **70%** | |

"Found" is recall and "marks that matched" is precision. The last column asks whether the document has such a clause at all.

Sentences are split by company, and companies with near-identical terms are kept on the same side of the split. The cut-offs were chosen by cross-validation on the training companies only.

**Leases use written patterns and have no accuracy number.** I didn't have a set of marked home leases to score them on. They're tested on made-up leases, including a fair one that should produce no marks.

### In other languages

A document that isn't in English is translated on your device, sentence by sentence, and then checked. The marks go back on the original words.

| | Reads documents in | Explains in |
|---|---|---|
| Chrome or Edge on a computer, with the translator they have built in | 38 languages | 38 languages |
| Any other modern browser, with a small model it downloads once (20 to 55 MB) | 11: English, Arabic, Chinese, French, German, Italian, Japanese, Korean, Portuguese, Russian, Spanish | 28, including Hindi, Marathi, Tamil, Telugu, Bengali and Urdu |

Translation costs some accuracy:

| 12 of the unseen companies' terms (2,195 sentences) | Found | Marks that matched the experts | Right about the whole document |
|---|---|---|---|
| In English | 70% | 70% | 92 of 96 |
| Through Spanish and back | 65% | 69% | 91 of 96 |
| Through German and back | 67% | 68% | 90 of 96 |

The small models did the translating both ways. A document written by a person in that language could be harder than this.

- **Leases:** made-up leases in seven languages, each with about a dozen planted clauses. Five were used to work out how translators phrase things. On the two kept aside, Russian and Chinese, it found 18 of 24, with no false marks.
- What it says about the law is about the US, whatever language it's in.

## How it works

```
scripts/train.py        training and scoring (Python, scikit-learn)
src/engine/model.ts     the same model in the browser, 100 KB compressed
src/engine/rules.ts     patterns and plain-English explanations
src/engine/split.ts     sentences in any language, with their exact place in the text
src/engine/tidy.ts      puts contract wording back after a translation
src/lang/               detecting languages and translating on the device
src/engine/files.ts     PDF and Word reading
tests/                  includes a check that the browser and Python scores agree
```

## Run it yourself

You need Node 22.18 or newer.

```bash
npm install
npm run dev
npm test
```

To retrain the model:

```bash
git clone https://github.com/federicoruggeri/memnet_tos
pip install scikit-learn
python scripts/train.py memnet_tos/local_database/ToS_100/dataset.csv
```

## Credits

The marked documents come from [Ruggeri, Lagioia, Lippi and Torroni (2021)](https://doi.org/10.1007/s10506-021-09288-2), published with their [code](https://github.com/federicoruggeri/memnet_tos) under the MIT license. They extend [CLAUDETTE](https://arxiv.org/abs/1805.01217). `tests/python.json` includes a small sample of those sentences.

Translation uses [Mozilla's Firefox Translations models](https://github.com/mozilla/translations) and the [Bergamot](https://github.com/browsermt/bergamot-translator) engine, both under the MPL 2.0. The models come from npm (`@langle/mt-*`) through jsDelivr, and every file is checked against a known fingerprint before it's used. Languages are detected with [tinyld](https://github.com/komodojp/tinyld).

Built with AI assistance.
