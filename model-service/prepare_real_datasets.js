const fs = require("fs");
const path = require("path");

const defaultV1 = "C:/Users/ASUS/Downloads/ai_human_detection_v1.csv";
const defaultV2 = "C:/Users/ASUS/Downloads/ai_vs_human_text.csv";
const v1Path = process.argv[2] || defaultV1;
const v2Path = process.argv[3] || defaultV2;
const outDir = __dirname;

function parseCsv(content) {
  const rows = [];
  let row = [];
  let value = "";
  let inQuotes = false;

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    const next = content[index + 1];

    if (char === "\"" && inQuotes && next === "\"") {
      value += "\"";
      index += 1;
      continue;
    }

    if (char === "\"") {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === "," && !inQuotes) {
      row.push(value);
      value = "";
      continue;
    }

    if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(value);
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      value = "";
      continue;
    }

    value += char;
  }

  if (value || row.length) {
    row.push(value);
    rows.push(row);
  }

  const headers = rows.shift().map((header) => header.trim());
  return rows.map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index] || ""])));
}

function normalize(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function wordCount(text) {
  return normalize(text).split(/\s+/).filter(Boolean).length;
}

function isBadText(text) {
  const clean = normalize(text).toLowerCase();
  return !clean
    || clean.startsWith("error:")
    || clean.includes("client error")
    || clean.includes("api.groq.com")
    || wordCount(clean) < 20;
}

function tokenize(text) {
  return normalize(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2);
}

function cosine(left, right) {
  const leftWords = tokenize(left);
  const rightWords = tokenize(right);
  const leftMap = new Map();
  const rightMap = new Map();
  leftWords.forEach((word) => leftMap.set(word, (leftMap.get(word) || 0) + 1));
  rightWords.forEach((word) => rightMap.set(word, (rightMap.get(word) || 0) + 1));

  let dot = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;

  leftMap.forEach((count, word) => {
    dot += count * (rightMap.get(word) || 0);
    leftMagnitude += count * count;
  });

  rightMap.forEach((count) => {
    rightMagnitude += count * count;
  });

  if (!leftMagnitude || !rightMagnitude) return 0;
  return dot / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

function qualityText(text) {
  return normalize(text)
    .replace(/^AI-generated content sample \d+:\s*/i, "")
    .replace(/^Human-written text sample \d+:\s*/i, "")
    .replace(/\s+([.,!?;:])/g, "$1");
}

function uniqueByInputOutput(examples) {
  const seen = new Set();
  return examples.filter((example) => {
    const key = `${example.input}\n---\n${example.output}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function buildHumanizerPairs(v1Rows) {
  const cleanRows = v1Rows
    .filter((row) => row.language === "en")
    .filter((row) => !isBadText(row.text))
    .map((row) => ({
      ...row,
      text: qualityText(row.text),
      prompt: normalize(row.prompt),
      domain: normalize(row.domain) || "General",
      words: wordCount(row.text)
    }))
    .filter((row) => row.words >= 25 && row.words <= 700);

  const aiRows = cleanRows.filter((row) => row.human_or_ai === "ai");
  const humanRows = cleanRows.filter((row) => row.human_or_ai === "human" || row.human_or_ai === "post_edited_ai");
  const examples = [];

  for (const ai of aiRows) {
    const promptMatches = humanRows.filter((row) => row.prompt && row.prompt === ai.prompt);
    const candidates = promptMatches;
    if (!candidates.length) continue;

    const ranked = candidates
      .map((candidate) => ({
        candidate,
        score: cosine(ai.prompt || ai.text.slice(0, 180), candidate.prompt || candidate.text.slice(0, 180))
          - Math.abs(ai.words - candidate.words) / 900
          + (candidate.human_or_ai === "human" ? 0.12 : 0)
      }))
      .sort((left, right) => right.score - left.score);

    const best = ranked[0].candidate;
    examples.push({
      input: ai.text,
      output: best.text,
      source: "real_csv_pair",
      prompt: ai.prompt,
      domain: ai.domain
    });
  }

  return uniqueByInputOutput(examples);
}

function buildDetectorRows(v1Rows, v2Rows) {
  const rows = [];

  for (const row of v1Rows) {
    if (row.language && row.language !== "en") continue;
    if (isBadText(row.text)) continue;
    const label = row.human_or_ai === "human" ? "human" : "ai";
    rows.push({
      text: qualityText(row.text),
      label,
      source: "ai_human_detection_v1",
      domain: normalize(row.domain) || "General"
    });
  }

  for (const row of v2Rows) {
    if (isBadText(row.text)) continue;
    rows.push({
      text: qualityText(row.text),
      label: row.label === "Human-written" ? "human" : "ai",
      source: "ai_vs_human_text",
      domain: "General"
    });
  }

  const seen = new Set();
  return rows.filter((row) => {
    const key = `${row.label}:${row.text}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function readExistingSynthetic() {
  const seedPath = path.join(outDir, "synthetic_seed.jsonl");
  const syntheticPath = fs.existsSync(seedPath) ? seedPath : path.join(outDir, "dataset.jsonl");
  if (!fs.existsSync(syntheticPath)) return [];

  return fs.readFileSync(syntheticPath, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .filter((row) => row.input && row.output)
    .map((row) => ({ input: row.input, output: row.output, source: row.source || "synthetic_seed" }));
}

function writeJsonl(fileName, rows) {
  const filePath = path.join(outDir, fileName);
  fs.writeFileSync(filePath, rows.map((row) => JSON.stringify(row)).join("\n") + "\n", "utf8");
  return filePath;
}

const v1Rows = parseCsv(fs.readFileSync(v1Path, "utf8"));
const v2Rows = parseCsv(fs.readFileSync(v2Path, "utf8"));
const realPairs = buildHumanizerPairs(v1Rows);
const detectorRows = buildDetectorRows(v1Rows, v2Rows);
const syntheticRows = readExistingSynthetic();
const combined = uniqueByInputOutput([...realPairs, ...syntheticRows])
  .map(({ input, output }) => ({ input, output }));

writeJsonl("real_humanizer_pairs.jsonl", realPairs);
writeJsonl("ai_detector_dataset.jsonl", detectorRows);
writeJsonl("dataset.jsonl", combined);

console.log(JSON.stringify({
  v1Rows: v1Rows.length,
  v2Rows: v2Rows.length,
  realHumanizerPairs: realPairs.length,
  detectorRows: detectorRows.length,
  finalHumanizerDataset: combined.length
}, null, 2));
