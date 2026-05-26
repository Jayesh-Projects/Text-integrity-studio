import argparse
import json
import re
import time
from urllib import request


FORBIDDEN_MARKERS = ["Output:", "Input:", "Note:", "[Note", "Rewrite the text"]
UNSUPPORTED_PATTERNS = [
    r"\baccording to\b",
    r"\bstudy by\b",
    r"\bresearch by\b",
    r"\bfound that\b",
    r"\bfor example\b",
    r"\bfor instance\b",
    r"\bthis can include\b",
    r"\b\d+%",
]
UNFINISHED_ENDINGS = {"and", "or", "to", "with", "for", "can", "by", "while", "including", "such", "as"}


def tokenize(text):
    return re.findall(r"[a-z0-9]+", text.lower())


def overlap_score(source, output):
    source_words = set(word for word in tokenize(source) if len(word) > 2)
    output_words = set(word for word in tokenize(output) if len(word) > 2)
    if not source_words or not output_words:
        return 0
    return len(source_words & output_words) / min(len(source_words), len(output_words))


def score_result(source, output):
    source_words = tokenize(source)
    output_words = tokenize(output)
    length_ratio = len(output_words) / max(1, len(source_words))
    overlap = overlap_score(source, output)
    has_forbidden = any(marker in output for marker in FORBIDDEN_MARKERS)
    has_unsupported = any(re.search(pattern, output.lower()) for pattern in UNSUPPORTED_PATTERNS)
    is_empty = len(output_words) < 5
    is_too_long = length_ratio > 2.4
    is_too_short = length_ratio < 0.35
    is_copy = source.strip().lower() == output.strip().lower()
    is_unfinished = not output.strip().endswith((".", "!", "?")) or (output_words and output_words[-1] in UNFINISHED_ENDINGS)

    score = 100
    if overlap < 0.18:
        score -= 35
    if is_too_long:
        score -= 25
    if is_too_short:
        score -= 20
    if has_forbidden:
        score -= 30
    if has_unsupported:
        score -= 25
    if is_unfinished:
        score -= 25
    if is_copy:
        score -= 20
    if is_empty:
        score = 0

    return {
        "score": max(0, score),
        "length_ratio": round(length_ratio, 2),
        "overlap": round(overlap, 2),
        "has_forbidden": has_forbidden,
        "has_unsupported": has_unsupported,
        "is_too_long": is_too_long,
        "is_too_short": is_too_short,
        "is_copy": is_copy,
        "is_empty": is_empty,
        "is_unfinished": is_unfinished,
    }


def post_json(url, payload):
    body = json.dumps(payload).encode("utf-8")
    req = request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with request.urlopen(req, timeout=120) as response:
        return json.loads(response.read().decode("utf-8"))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--endpoint", default="http://127.0.0.1:8080/humanize")
    parser.add_argument("--input", default="eval_prompts.jsonl")
    parser.add_argument("--output", default="eval_results.jsonl")
    args = parser.parse_args()

    prompts = [
        json.loads(line)
        for line in open(args.input, "r", encoding="utf-8")
        if line.strip()
    ]
    results = []

    for item in prompts:
        started = time.time()
        response = post_json(args.endpoint, item)
        output = response.get("text", "")
        metrics = score_result(item["text"], output)
        result = {
            "input": item["text"],
            "output": output,
            "elapsed_seconds": round(time.time() - started, 2),
            **metrics,
        }
        results.append(result)
        print(json.dumps(result, ensure_ascii=False))

    average = sum(item["score"] for item in results) / max(1, len(results))
    pass_count = sum(1 for item in results if item["score"] >= 70)

    with open(args.output, "w", encoding="utf-8") as handle:
        for result in results:
            handle.write(json.dumps(result, ensure_ascii=False) + "\n")

    print(json.dumps({
        "average_score": round(average, 2),
        "passed": pass_count,
        "total": len(results),
        "pass_rate": round(pass_count / max(1, len(results)), 2),
        "output_file": args.output,
    }, ensure_ascii=False))


if __name__ == "__main__":
    main()
