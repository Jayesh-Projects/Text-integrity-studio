const http = require("http");
const fs = require("fs");
const path = require("path");
const { humanizeWithModel } = require("./src/model-adapter");
const { scanSimilarity } = require("./src/plagiarism");
const { detectAIText } = require("./src/ai-detector");

const root = __dirname;
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "0.0.0.0";
const siteUrl = (process.env.PUBLIC_SITE_URL || `http://localhost:${port}`).replace(/\/$/, "");
const rateWindowMs = Number(process.env.RATE_WINDOW_MS || 60_000);
const rateMaxRequests = Number(process.env.RATE_MAX_REQUESTS || 30);
const rateBuckets = new Map();
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_200_000) {
        reject(new Error("Request body is too large."));
        request.destroy();
      }
    });

    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON request."));
      }
    });

    request.on("error", reject);
  });
}

function isRateLimited(request) {
  const ip = request.socket.remoteAddress || "unknown";
  const now = Date.now();
  const bucket = rateBuckets.get(ip) || { count: 0, resetAt: now + rateWindowMs };

  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + rateWindowMs;
  }

  bucket.count += 1;
  rateBuckets.set(ip, bucket);
  return bucket.count > rateMaxRequests;
}

async function handleApi(request, response) {
  if (request.method === "GET" && request.url === "/api/health") {
    sendJson(response, 200, {
      ok: true,
      modelConnected: Boolean(process.env.MODEL_ENDPOINT),
      modelEndpoint: process.env.MODEL_ENDPOINT ? "configured" : "not configured"
    });
    return;
  }

  if (request.method === "POST" && request.url === "/api/humanize") {
    if (isRateLimited(request)) {
      sendJson(response, 429, {
        error: "Too many requests. Please wait a minute and try again."
      });
      return;
    }

    try {
      const payload = await readJson(request);
      const result = await humanizeWithModel({
        text: payload.text,
        tone: payload.tone,
        strength: payload.strength
      });
      sendJson(response, 200, result);
    } catch (error) {
      sendJson(response, error.statusCode || 500, {
        error: error.message || "Humanizer failed."
      });
    }
    return;
  }

  if (request.method === "POST" && request.url === "/api/plagiarism") {
    try {
      const payload = await readJson(request);
      sendJson(response, 200, scanSimilarity(payload.text, payload.sources));
    } catch (error) {
      sendJson(response, 400, {
        error: error.message || "Similarity scan failed."
      });
    }
    return;
  }

  if (request.method === "POST" && request.url === "/api/ai-detect") {
    try {
      const payload = await readJson(request);
      sendJson(response, 200, detectAIText(payload.text));
    } catch (error) {
      sendJson(response, error.statusCode || 500, {
        error: error.message || "AI detector failed."
      });
    }
    return;
  }

  sendJson(response, 404, { error: "API route not found." });
}

function handleStatic(request, response) {
  const requestedPath = request.url === "/" ? "/index.html" : decodeURIComponent(request.url.split("?")[0]);
  const filePath = path.normalize(path.join(root, requestedPath));

  if (!filePath.startsWith(root)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    const extension = path.extname(filePath);
    const body = extension === ".html"
      ? data.toString("utf8").replaceAll("__SITE_URL__", siteUrl)
      : data;

    response.writeHead(200, {
      "Content-Type": types[extension] || "text/plain; charset=utf-8"
    });
    response.end(body);
  });
}

const server = http.createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/robots.txt") {
    response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(`User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`);
    return;
  }

  if (request.method === "GET" && request.url === "/sitemap.xml") {
    const pages = [
      "/",
      "/about.html",
      "/contact.html",
      "/privacy.html",
      "/terms.html",
      "/articles/humanize-ai-text.html",
      "/articles/plagiarism-checker.html"
    ];
    const urls = pages
      .map((page) => `  <url><loc>${siteUrl}${page}</loc></url>`)
      .join("\n");

    response.writeHead(200, { "Content-Type": "application/xml; charset=utf-8" });
    response.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
    return;
  }

  if (request.url.startsWith("/api/")) {
    await handleApi(request, response);
    return;
  }

  handleStatic(request, response);
});

server.listen(port, host, () => {
  console.log(`Text Integrity Studio is running at http://localhost:${port}`);
});
