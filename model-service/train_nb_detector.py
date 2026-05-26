import argparse
import csv
import hashlib
import json
import math
import re
from collections import Counter, defaultdict
from pathlib import Path


TOKEN_RE = re.compile(r"[a-z][a-z']+|\d+", re.IGNORECASE)


def normalize_label(value):
    label = str(value).strip().lower()
    if label in {"1", "1.0", "ai", "machine", "generated"}:
        return "ai"
    if label in {"0", "0.0", "human", "real"}:
        return "human"
    return None


def tokenize(text, max_words=240, use_bigrams=False):
    words = [item.lower() for item in TOKEN_RE.findall(text)[:max_words]]
    if not use_bigrams or len(words) < 2:
        return words
    bigrams = [f"{words[index]}_{words[index + 1]}" for index in range(len(words) - 1)]
    return words + bigrams


def stable_bucket(text):
    digest = hashlib.md5(text[:6000].encode("utf-8", errors="ignore")).hexdigest()
    return int(digest[:8], 16) % 100


def iter_rows(path):
    path = Path(path)
    if path.suffix.lower() == ".jsonl":
        with path.open("r", encoding="utf-8", errors="replace") as handle:
            for line in handle:
                if not line.strip():
                    continue
                row = json.loads(line)
                yield normalize_label(row.get("label")), str(row.get("text", "")).strip()
        return

    with path.open("r", encoding="utf-8", errors="replace", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            text = str(row.get("clean_text") or row.get("text") or "").strip()
            yield normalize_label(row.get("label")), text


def update_counts(counts, totals, text, label, max_words, use_bigrams):
    tokens = tokenize(text, max_words=max_words, use_bigrams=use_bigrams)
    counts[label].update(tokens)
    totals[label] += len(tokens)


def predict(model, text):
    tokens = Counter(
        tokenize(
            text,
            max_words=model.get("max_words", 240),
            use_bigrams=model.get("use_bigrams", False),
        )
    )
    vocab_size = model["vocab_size"]
    alpha = model["alpha"]
    scores = {}

    for label in model["labels"]:
        score = model["priors"][label]
        total = model["totals"][label]
        token_counts = model["token_counts"][label]
        denominator = total + (alpha * vocab_size)
        for token, count in tokens.items():
            if token not in model["vocabulary"]:
                continue
            numerator = token_counts.get(token, 0) + alpha
            score += count * math.log(numerator / denominator)
        scores[label] = score

    diff = max(min(scores["ai"] - scores["human"], 60), -60)
    ai_probability = 1 / (1 + math.exp(-diff))
    return "ai" if ai_probability >= 0.5 else "human", ai_probability


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, help="CSV or JSONL detector dataset")
    parser.add_argument("--output-dir", default="trained-ai-detector-nb")
    parser.add_argument("--max-train-per-label", type=int, default=50000)
    parser.add_argument("--max-eval-per-label", type=int, default=5000)
    parser.add_argument("--min-words", type=int, default=25)
    parser.add_argument("--max-vocab", type=int, default=120000)
    parser.add_argument("--min-token-count", type=int, default=3)
    parser.add_argument("--max-words", type=int, default=240)
    parser.add_argument("--use-bigrams", action="store_true")
    parser.add_argument("--alpha", type=float, default=0.6)
    args = parser.parse_args()

    labels = ["human", "ai"]
    train_counts = {label: 0 for label in labels}
    eval_counts = {label: 0 for label in labels}
    token_counts = {label: Counter() for label in labels}
    token_totals = {label: 0 for label in labels}
    eval_rows = []
    scanned = 0
    skipped = 0

    for label, text in iter_rows(args.input):
        scanned += 1
        if label not in train_counts or len(text.split()) < args.min_words:
            skipped += 1
            continue

        is_eval = stable_bucket(text) < 10
        if is_eval and eval_counts[label] < args.max_eval_per_label:
            eval_rows.append((label, text))
            eval_counts[label] += 1
        elif train_counts[label] < args.max_train_per_label:
            update_counts(token_counts, token_totals, text, label, args.max_words, args.use_bigrams)
            train_counts[label] += 1

        if all(train_counts[label] >= args.max_train_per_label for label in labels) and all(
            eval_counts[label] >= args.max_eval_per_label for label in labels
        ):
            break

    combined_vocab = Counter()
    for label in labels:
        combined_vocab.update(token_counts[label])

    vocabulary = {
        token
        for token, count in combined_vocab.most_common(args.max_vocab)
        if count >= args.min_token_count
    }

    pruned_counts = {}
    pruned_totals = {}
    for label in labels:
        filtered = {
            token: count
            for token, count in token_counts[label].items()
            if token in vocabulary
        }
        pruned_counts[label] = filtered
        pruned_totals[label] = sum(filtered.values())

    total_docs = sum(train_counts.values())
    priors = {
        label: math.log((train_counts[label] + 1) / (total_docs + len(labels)))
        for label in labels
    }

    model = {
        "version": 1,
        "type": "multinomial-naive-bayes",
        "source": str(Path(args.input)),
        "labels": labels,
        "alpha": args.alpha,
        "priors": priors,
        "totals": pruned_totals,
        "vocab_size": len(vocabulary),
        "max_words": args.max_words,
        "use_bigrams": args.use_bigrams,
        "vocabulary": sorted(vocabulary),
        "token_counts": pruned_counts,
        "train_docs": train_counts,
        "eval_docs": eval_counts,
    }

    correct = 0
    per_label = defaultdict(lambda: {"correct": 0, "total": 0})
    for expected, text in eval_rows:
        predicted, _probability = predict(model, text)
        per_label[expected]["total"] += 1
        if predicted == expected:
            correct += 1
            per_label[expected]["correct"] += 1

    accuracy = correct / len(eval_rows) if eval_rows else 0
    metrics = {
        "scanned_rows": scanned,
        "skipped_rows": skipped,
        "train_docs": train_counts,
        "eval_docs": eval_counts,
        "vocab_size": len(vocabulary),
        "accuracy": round(accuracy, 4),
        "per_label": {
            label: {
                "accuracy": round(values["correct"] / values["total"], 4) if values["total"] else 0,
                "total": values["total"],
            }
            for label, values in per_label.items()
        },
    }
    model["metrics"] = metrics

    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "model.json").write_text(json.dumps(model), encoding="utf-8")
    (output_dir / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
