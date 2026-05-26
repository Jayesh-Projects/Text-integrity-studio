const fs = require("fs");
const path = require("path");

const inputPath = process.argv[2] || "C:/Users/ASUS/Downloads/humanizer_dataset_10000.jsonl";
const shouldMerge = process.argv.includes("--merge");
const outDir = __dirname;
const importedPath = path.join(outDir, "imported_humanizer_pairs.jsonl");
const finalPath = path.join(outDir, "dataset.jsonl");

function normalize(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function tokenize(text) {
  return normalize(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2);
}

function wordCount(text) {
  return tokenize(text).length;
}

function overlapScore(input, output) {
  const inputWords = new Set(tokenize(input));
  const outputWords = new Set(tokenize(output));
  if (!inputWords.size || !outputWords.size) return 0;

  let overlap = 0;
  outputWords.forEach((word) => {
    if (inputWords.has(word)) overlap += 1;
  });

  return overlap / Math.min(inputWords.size, outputWords.size);
}

function looksBad(input, output) {
  const cleanInput = normalize(input);
  const cleanOutput = normalize(output);
  const inputWords = wordCount(cleanInput);
  const outputWords = wordCount(cleanOutput);

  if (!cleanInput || !cleanOutput) return true;
  if (inputWords < 8 || outputWords < 7) return true;
  if (inputWords > 260 || outputWords > 260) return true;
  if (cleanInput.toLowerCase() === cleanOutput.toLowerCase()) return true;
  if (/^(error|undefined|null|n\/a)\b/i.test(cleanInput)) return true;
  if (/^(error|undefined|null|n\/a)\b/i.test(cleanOutput)) return true;
  if (overlapScore(cleanInput, cleanOutput) < 0.12) return true;

  return false;
}

function readJsonl(filePath) {
  return fs.readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(`Invalid JSON on line ${index + 1}: ${error.message}`);
      }
    });
}

function writeJsonl(filePath, rows) {
  fs.writeFileSync(filePath, rows.map((row) => JSON.stringify(row)).join("\n") + "\n", "utf8");
}

function uniqueRows(rows) {
  const seen = new Set();

  return rows.filter((row) => {
    const key = `${normalize(row.input).toLowerCase()}\n${normalize(row.output).toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const incoming = readJsonl(inputPath);
const accepted = [];
const rejected = [];

for (const row of incoming) {
  const input = normalize(row.input || row.ai || row.source || row.original);
  const output = normalize(row.output || row.human || row.target || row.rewrite);

  if (looksBad(input, output)) {
    rejected.push({ input, output });
    continue;
  }

  accepted.push({
    input,
    output,
    source: "humanizer_dataset_10000"
  });
}

const cleanAccepted = uniqueRows(accepted);

writeJsonl(importedPath, cleanAccepted);

let finalDatasetRows = null;

if (shouldMerge) {
  const existing = fs.existsSync(finalPath)
    ? readJsonl(finalPath).filter((row) => row.input && row.output)
    : [];
  const merged = uniqueRows([
    ...existing.map((row) => ({ input: normalize(row.input), output: normalize(row.output) })),
    ...cleanAccepted.map((row) => ({ input: row.input, output: row.output }))
  ]);
  writeJsonl(finalPath, merged);
  finalDatasetRows = merged.length;
}

console.log(JSON.stringify({
  sourceRows: incoming.length,
  accepted: cleanAccepted.length,
  rejected: rejected.length,
  finalDatasetRows,
  mergedIntoMainDataset: shouldMerge,
  importedPath,
  finalPath
}, null, 2));
