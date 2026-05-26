# Data Quality Notes

`humanizer_dataset_10000.jsonl` was inspected and imported as a candidate dataset.

The file has 10,000 rows, but many examples are template-like and some rewrites change meaning. Examples include:

- Input: "Modern developments in cybersecurity are changing global trends."
- Output: "More people are starting to learn about cybersecurity."

That output is related, but it is not a faithful human rewrite of the input. Training heavily on pairs like this can make the humanizer produce vague text or change user meaning.

Decision:

- Keep the imported rows in `imported_humanizer_pairs.jsonl` for review.
- Do not merge them into `dataset.jsonl` by default.
- Merge only after manual review or after stronger semantic filtering.

To import without merging:

```powershell
node import_humanizer_jsonl.js "C:\Users\ASUS\Downloads\humanizer_dataset_10000.jsonl"
```

To force merge:

```powershell
node import_humanizer_jsonl.js "C:\Users\ASUS\Downloads\humanizer_dataset_10000.jsonl" --merge
```

## Large AI/Human classifier CSV

`Ai_H_data.csv` was inspected as a large labeled classifier dataset with `label,clean_text` columns. It is useful for AI-vs-human detection, not direct humanizer training, because it does not contain paired AI input and human rewrite output for the same text.

The first local detector was trained from a balanced sample of this file:

- 3,000 human documents
- 3,000 AI documents
- 500 human evaluation documents
- 500 AI evaluation documents
- Evaluation accuracy: 89.3%

This model is saved in `trained-ai-detector-nb/`. It is a commercial-beta detector, not proof of authorship. Improve it by training on larger balanced samples and testing against fresh data from outside this CSV.
