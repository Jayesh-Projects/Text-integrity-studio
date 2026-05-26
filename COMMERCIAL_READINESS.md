# Commercial Readiness

## Current Status

The app has a working private model path:

- Local trained humanizer adapter: `model-service/trained-humanizer`
- Model API: `model-service/serve.py`
- Website backend connection through `MODEL_ENDPOINT`
- Evaluation harness: `model-service/evaluate_model.py`
- Evaluation prompts: `model-service/eval_prompts.jsonl`
- Latest evaluation output: `model-service/eval_results.jsonl`

The current model is safer after guardrails:

- It avoids unsupported facts by falling back to a conservative rewrite.
- It rejects very long input.
- It returns a model quality score and user-facing insight.
- The web backend has a basic rate limit for the humanizer API.

## Not Yet Commercial-Grade

The current model is a beta model. It is useful for testing the product flow, but it should not be marketed as a top-quality humanizer yet.

Main gaps:

- The training dataset is still too small for a strong paid product.
- Some model generations drift, so the safety fallback is currently doing important work.
- The 10,000-row imported dataset has weak pairs and should not be fully merged without review.
- The site still needs a real business email, final Privacy Policy, final Terms, and production domain setup.
- Ads should be added only after the site has useful content and stable traffic.

## Launch Gate

Before public launch, target:

- At least 5,000 high-quality humanizer pairs.
- Evaluation pass rate above 95% on at least 100 test prompts.
- No unsupported facts in evaluation outputs.
- Average response time under 10 seconds for typical short paragraphs.
- Clear privacy disclosure for submitted text.
- Abuse protection, logging, and monitoring on the deployed backend.

## Next Dataset Requirement

High-quality examples must preserve meaning:

```jsonl
{"input":"AI-style text with the original meaning","output":"Natural human rewrite with the same meaning"}
```

Avoid examples where the output only discusses a related topic.
