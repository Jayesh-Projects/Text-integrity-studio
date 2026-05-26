function normalizeSpaces(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

function tokenize(text) {
  return normalizeSpaces(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2);
}

function getNgrams(words, size) {
  const grams = [];

  for (let index = 0; index <= words.length - size; index += 1) {
    grams.push(words.slice(index, index + size).join(" "));
  }

  return grams;
}

function cosineSimilarity(leftWords, rightWords) {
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

function scanSimilarity(text, sources) {
  const submitted = normalizeSpaces(text);
  const sourceText = Array.isArray(sources) ? sources.join("\n\n") : String(sources || "");
  const cleanSources = sourceText
    .split(/\n\s*\n/)
    .map(normalizeSpaces)
    .filter(Boolean);

  if (!submitted || cleanSources.length === 0) {
    throw new Error("Submitted text and reference sources are required.");
  }

  const submittedWords = tokenize(submitted);
  const sourceWords = tokenize(cleanSources.join(" "));
  const submittedGrams = new Set(getNgrams(submittedWords, 5));
  const sourceGrams = new Set(getNgrams(sourceWords, 5));
  const matches = [...submittedGrams].filter((gram) => sourceGrams.has(gram));
  const phraseScore = submittedGrams.size ? matches.length / submittedGrams.size : 0;
  const cosineScore = cosineSimilarity(submittedWords, sourceWords);
  const score = Math.round(Math.min(1, phraseScore * 0.72 + cosineScore * 0.28) * 100);

  return {
    score,
    matches: matches.slice(0, 12),
    summary: score > 45
      ? "High overlap found. Review matched phrases and add citations or rewrite."
      : score > 20
        ? "Some overlap found. Check the phrases before publishing."
        : "Low overlap based on the pasted sources."
  };
}

module.exports = { scanSimilarity };
