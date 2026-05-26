const fs = require("fs");
const path = require("path");

const feedbackPath = process.argv[2] || "C:/Users/ASUS/Downloads/bad_outputs.jsonl";
const outDir = __dirname;
const feedbackOutPath = path.join(outDir, "feedback_humanizer_pairs.jsonl");
const finalPath = path.join(outDir, "dataset.jsonl");

function normalize(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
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

function wordCount(text) {
  return normalize(text).split(/\s+/).filter(Boolean).length;
}

function isGoodPair(input, output) {
  const inputWords = wordCount(input);
  const outputWords = wordCount(output);
  if (inputWords < 8 || outputWords < 8) return false;
  if (inputWords > 700 || outputWords > 900) return false;
  if (normalize(input).toLowerCase() === normalize(output).toLowerCase()) return false;
  return true;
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

const feedbackRows = readJsonl(feedbackPath);
const accepted = [];
const rejected = [];

for (const row of feedbackRows) {
  const input = normalize(row.input);
  const output = normalize(row.good_output || row.output);

  if (!isGoodPair(input, output)) {
    rejected.push(row);
    continue;
  }

  accepted.push({
    input,
    output,
    source: "feedback_bad_outputs",
    category: normalize(row.category || "general")
  });
}

const existing = fs.existsSync(finalPath)
  ? readJsonl(finalPath).filter((row) => row.input && row.output)
  : [];

const cleanAccepted = uniqueRows(accepted);
const merged = uniqueRows([
  ...existing.map((row) => ({ input: normalize(row.input), output: normalize(row.output) })),
  ...cleanAccepted.map((row) => ({ input: row.input, output: row.output }))
]);

writeJsonl(feedbackOutPath, cleanAccepted);
writeJsonl(finalPath, merged);

console.log(JSON.stringify({
  sourceRows: feedbackRows.length,
  accepted: cleanAccepted.length,
  rejected: rejected.length,
  finalDatasetRows: merged.length,
  feedbackOutPath,
  finalPath
}, null, 2));
