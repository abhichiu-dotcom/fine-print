"""Train the clause finder and score it on companies it has never seen.

Usage: python scripts/train.py path/to/ToS_100/dataset.csv
Data: https://github.com/federicoruggeri/memnet_tos (100 terms of service labelled by legal experts)
Needs: scikit-learn, numpy
"""
import csv, json, random, re, sys
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold

LABELS = {"A": "arbitration", "CH": "change", "CR": "content", "J": "court", "LAW": "law", "LTD": "liability", "TER": "termination", "USE": "using"}
# Companies whose terms are close copies of each other must land on the same side of the split.
FAMILIES = [{"TikTok", "musically"}, {"Slack_customer", "Slack_user"}, {"Tinder", "Match"}, {"Expedia", "TripAdvisor"}, {"Facebook", "Instagram", "WhatsApp", "Onavo", "Masquerade", "Moves", "Oculus", "Crowdtangle"}, {"Fitbit", "Pokemon"}, {"Microsoft", "Skype", "LinkedIn"}, {"Google", "YouTube"}, {"Yahoo", "Tumblr"}]
TERMS = 1500  # words and phrases kept for each kind of clause
HELD_OUT = 40


def tokens(text):
    text = re.sub(r"-[lr][rcs]b-|``|''", " ", text.lower()).replace("’", "'").replace("'", " ")
    return ["0" if t[0].isdigit() else t for t in re.findall(r"[a-z]+|[0-9]+", text)]


def phrases(text):
    t = tokens(text)
    return [" ".join(t[i : i + n]) for n in (1, 2, 3) for i in range(len(t) - n + 1)]


def fit(x, y, terms=TERMS):
    """Fit once to find the words that matter, then again on only those."""
    big = LogisticRegression(C=20, class_weight={0: 1, 1: 4}, max_iter=2000).fit(x, y)
    keep = np.sort(np.argsort(-np.abs(big.coef_[0]))[:terms])
    return keep, LogisticRegression(C=20, class_weight={0: 1, 1: 4}, max_iter=2000).fit(x[:, keep], y)


def score(y, hit):
    tp, fp, fn = int((hit & y).sum()), int((hit & ~y).sum()), int((~hit & y).sum())
    p, r = tp / max(1, tp + fp), tp / max(1, tp + fn)
    return {"clauses": int(y.sum()), "flagged": int(hit.sum()), "precision": round(p, 3), "recall": round(r, 3), "f1": round(2 * p * r / max(1e-9, p + r), 3)}


def main(path):
    csv.field_size_limit(10**9)
    rows = [r for r in csv.DictReader(open(path, encoding="utf-8")) if len(tokens(r["text"])) >= 4]
    family = lambda d: next((min(f) for f in FAMILIES if d in f), d)
    groups = sorted({family(r["document"]) for r in rows})
    random.Random(2026).shuffle(groups)
    docs, test_groups = 0, set()
    for g in groups:
        if docs >= HELD_OUT: break
        test_groups.add(g); docs += len({r["document"] for r in rows if family(r["document"]) == g})
    train, test = [r for r in rows if family(r["document"]) not in test_groups], [r for r in rows if family(r["document"]) in test_groups]
    truth = lambda part, key: np.array([float(r[key] or 0) > 0 for r in part])
    # First pass: find the phrases that matter for any kind. Second pass: measure sentences by those phrases alone,
    # so the browser can work out exactly the same numbers from a small file.
    first = TfidfVectorizer(analyzer=phrases, min_df=3, binary=True)
    X, names = first.fit_transform([r["text"] for r in train]), None
    names = first.get_feature_names_out()
    vocabulary = sorted({names[k] for key in LABELS for k in fit(X, truth(train, key))[0]})
    vec = TfidfVectorizer(analyzer=phrases, vocabulary=vocabulary, binary=True)
    X, Z = vec.fit_transform([r["text"] for r in train]), vec.transform([r["text"] for r in test])
    names, group = vec.get_feature_names_out(), np.array([family(r["document"]) for r in train])
    model, report, probs = {}, {}, {}
    any_y, any_hit = np.zeros(len(test), bool), np.zeros(len(test), bool)
    for key, name in LABELS.items():
        y, t = truth(train, key), truth(test, key)
        # The cut-off is chosen by cross-validation inside the training companies. The held-out ones play no part.
        p = np.zeros(len(train))
        for a, b in GroupKFold(5).split(X, y, group):
            keep, m = fit(X[a], y[a]); p[b] = m.predict_proba(X[b][:, keep])[:, 1]
        cut = max(np.arange(0.1, 0.95, 0.025), key=lambda c: score(y, p > c)["f1"])
        keep, m = fit(X, y)
        margin = m.decision_function(Z[:, keep]); hit = margin > np.log(cut / (1 - cut))
        # Does this contract contain such a clause at all? That's often the real question.
        doc = np.array([r["document"] for r in test]); has, says = [np.array([v[doc == d].any() for d in sorted(set(doc))]) for v in (t, hit)]
        report[name] = {**score(t, hit), "contracts_right": int((has == says).sum()), "contracts_with": int(has.sum())}
        probs[name] = margin
        any_y |= t; any_hit |= hit
        model[name] = {"cut": round(float(np.log(cut / (1 - cut))), 3), "bias": round(float(m.intercept_[0]), 3), "w": {int(k): round(float(w), 3) for k, w in zip(keep, m.coef_[0]) if abs(w) >= 0.05}}
    out = {"phrases": list(names), "idf": [round(float(v), 3) for v in vec.idf_], "kinds": {n: {"cut": v["cut"], "bias": v["bias"], "w": [[k, w] for k, w in v["w"].items()]} for n, v in model.items()}}
    check = [{"text": test[i]["text"], "margins": {n: round(float(v[i]), 3) for n, v in probs.items()}} for i in range(0, len(test), 45)]
    metrics = {"train_companies": len({r["document"] for r in train}), "test_companies": len({r["document"] for r in test}), "test_sentences": len(test), "any": score(any_y, any_hit), "kinds": report, "held_out": sorted({r["document"] for r in test})}
    print(json.dumps({k: v for k, v in metrics.items() if k != "held_out"}, indent=1)); print(len(names), "phrases")
    return out, metrics, check


if __name__ == "__main__":
    out, metrics, check = main(sys.argv[1])
    here = Path(__file__).parent.parent / "src" / "engine"
    here.mkdir(parents=True, exist_ok=True)
    (here / "model.json").write_text(json.dumps(out, separators=(",", ":")))
    (here.parent.parent / "tests" / "python.json").write_text(json.dumps(check))
    (here / "metrics.json").write_text(json.dumps(metrics, indent=1))
