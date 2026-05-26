# Model Service

This folder contains the private model training and serving code.

## Prepared Data

The provided CSV files were converted into:

- `dataset.jsonl`: humanizer training set, currently synthetic seed data plus exact-prompt real pairs
- `real_humanizer_pairs.jsonl`: only real prompt-matched humanizer pairs from the CSV files
- `synthetic_seed.jsonl`: generated starter examples
- `ai_detector_dataset.jsonl`: cleaned AI-vs-human classifier rows
- `trained-ai-detector-nb/`: fast local AI detector trained from large labeled CSV data

To rebuild the datasets from the original CSV files:

```powershell
node generate_dataset.js
node prepare_real_datasets.js "C:\Users\ASUS\Downloads\ai_human_detection_v1.csv" "C:\Users\ASUS\Downloads\ai_vs_human_text.csv"
```

## Train Humanizer

Use a GPU runtime such as Google Colab, Kaggle, or a Google Cloud GPU VM.

```bash
pip install -r requirements.txt
python train_lora.py --dataset dataset.jsonl --output-dir trained-humanizer --epochs 3
```

For a cleaner but smaller real-only test:

```bash
python train_lora.py --dataset real_humanizer_pairs.jsonl --output-dir trained-humanizer-real --epochs 5
```

## Train AI Detector

For the large `label,clean_text` CSV, train the fast local detector first:

```powershell
python train_nb_detector.py --input "C:\Users\ASUS\Downloads\Ai_H_data.csv" --output-dir trained-ai-detector-nb
```

Transformer option:

```bash
pip install -r requirements.txt
python train_detector.py --dataset ai_detector_dataset.jsonl --output-dir trained-ai-detector --epochs 3
```

## Serve Humanizer

```bash
uvicorn serve:app --host 0.0.0.0 --port 8080
```

Then connect the web app:

```powershell
$env:MODEL_ENDPOINT="http://localhost:8080/humanize"
npm start
```

## Quality Note

The CSV files help, but they are still not enough for a strong paid product. Many rows are detector/classifier examples, not true AI-to-human rewrite pairs. For a stronger humanizer, keep collecting real pairs where the input is AI-style text and the output is a high-quality human rewrite of the same meaning.
