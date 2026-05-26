const fs = require("fs");
const path = require("path");

const tokenPattern = /[a-z][a-z']+|\d+/gi;
const defaultModelPath = path.join(__dirname, "..", "model-service", "trained-ai-detector-nb", "model.json");
let cachedModel;

function loadModel() {
  const modelPath = process.env.AI_DETECTOR_MODEL || defaultModelPath;
  if (!cachedModel || cachedModel.path !== modelPath) {
    if (!fs.existsSync(modelPath)) {
      const error = new Error("AI detector model is not trained yet.");
      error.statusCode = 503;
      throw error;
    }

    const model = JSON.parse(fs.readFileSync(modelPath, "utf8"));
    model.vocabularySet = new Set(model.vocabulary || []);
    cachedModel = { path: modelPath, model };
  }

  return cachedModel.model;
}

function tokenize(text, options = {}) {
  const maxWords = options.maxWords || 240;
  const useBigrams = Boolean(options.useBigrams);
  const words = (String(text || "").toLowerCase().match(tokenPattern) || []).slice(0, maxWords);
  const tokens = [...words];
  if (useBigrams) {
    for (let index = 0; index < words.length - 1; index += 1) {
      tokens.push(`${words[index]}_${words[index + 1]}`);
    }
  }
  return tokens;
}

function sigmoid(value) {
  const clipped = Math.max(-60, Math.min(60, value));
  return 1 / (1 + Math.exp(-clipped));
}

function detectAIText(text) {
  const cleanText = String(text || "").trim();
  if (cleanText.split(/\s+/).filter(Boolean).length < 20) {
    const error = new Error("Add at least 20 words for a useful AI detection estimate.");
    error.statusCode = 400;
    throw error;
  }

  const model = loadModel();
  const counts = new Map();
  for (const token of tokenize(cleanText, { maxWords: model.max_words, useBigrams: model.use_bigrams })) {
    counts.set(token, (counts.get(token) || 0) + 1);
  }

  const scores = {};
  const tokenContributions = [];

  for (const label of model.labels) {
    let score = model.priors[label];
    const total = model.totals[label];
    const denominator = total + (model.alpha * model.vocab_size);
    const tokenCounts = model.token_counts[label] || {};

    for (const [token, count] of counts.entries()) {
      if (!model.vocabularySet.has(token)) continue;
      const numerator = (tokenCounts[token] || 0) + model.alpha;
      score += count * Math.log(numerator / denominator);
    }

    scores[label] = score;
  }

  for (const [token, count] of counts.entries()) {
    if (!model.vocabularySet.has(token)) continue;
    const aiNumerator = ((model.token_counts.ai || {})[token] || 0) + model.alpha;
    const humanNumerator = ((model.token_counts.human || {})[token] || 0) + model.alpha;
    const aiDenominator = model.totals.ai + (model.alpha * model.vocab_size);
    const humanDenominator = model.totals.human + (model.alpha * model.vocab_size);
    tokenContributions.push({
      token: token.replaceAll("_", " "),
      weight: count * (Math.log(aiNumerator / aiDenominator) - Math.log(humanNumerator / humanDenominator))
    });
  }

  const probability = sigmoid(scores.ai - scores.human);
  const score = Math.round(probability * 100);
  const label = score >= 55 ? "Likely AI-written" : score <= 45 ? "Likely human-written" : "Uncertain";
  const confidence = Math.round(Math.abs(probability - 0.5) * 200);
  const topSignals = tokenContributions
    .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight))
    .slice(0, 8)
    .map((item) => item.token);

  return {
    score,
    label,
    confidence,
    summary: `${label}. Confidence ${confidence}%. This is a statistical estimate, not proof.`,
    signals: topSignals,
    model: {
      type: model.type,
      trainDocs: model.train_docs,
      accuracy: model.metrics?.accuracy
    }
  };
}

module.exports = { detectAIText };
