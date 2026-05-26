import argparse

from datasets import load_dataset
from transformers import (
    AutoModelForSequenceClassification,
    AutoTokenizer,
    DataCollatorWithPadding,
    Trainer,
    TrainingArguments,
)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-model", default="distilbert-base-uncased")
    parser.add_argument("--dataset", default="ai_detector_dataset.jsonl")
    parser.add_argument("--output-dir", default="trained-ai-detector")
    parser.add_argument("--epochs", type=int, default=3)
    args = parser.parse_args()

    label_to_id = {"human": 0, "ai": 1}
    tokenizer = AutoTokenizer.from_pretrained(args.base_model)
    model = AutoModelForSequenceClassification.from_pretrained(
        args.base_model,
        num_labels=2,
        id2label={0: "human", 1: "ai"},
        label2id=label_to_id,
    )

    dataset = load_dataset("json", data_files=args.dataset, split="train")
    dataset = dataset.train_test_split(test_size=0.15, seed=42)

    def tokenize(example):
        tokenized = tokenizer(example["text"], truncation=True, max_length=512)
        tokenized["labels"] = label_to_id[example["label"]]
        return tokenized

    tokenized = dataset.map(tokenize, remove_columns=dataset["train"].column_names)

    training_args = TrainingArguments(
        output_dir=args.output_dir,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=8,
        per_device_eval_batch_size=8,
        learning_rate=2e-5,
        evaluation_strategy="epoch",
        save_strategy="epoch",
        logging_steps=20,
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=tokenized["train"],
        eval_dataset=tokenized["test"],
        tokenizer=tokenizer,
        data_collator=DataCollatorWithPadding(tokenizer),
    )
    trainer.train()
    trainer.save_model(args.output_dir)
    tokenizer.save_pretrained(args.output_dir)


if __name__ == "__main__":
    main()
