// Lokale server: biedt het gebouwde spel (dist/) aan en bewaart het scorebord in server/scores.json.
//   npm run build && npm run server     ->  http://localhost:3001
// Tijdens ontwikkeling: npm run server (API) naast npm run dev (Vite stuurt /api hierheen door).
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(here, "..", "dist");
const FILE = process.env.SCORES_FILE ?? path.join(here, "scores.json");
const PORT = Number(process.env.PORT ?? 3001);
const MAX_STORED = 100;
const MAX_LISTED = 20;
const MAX_BODY = 4096;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function readScores() {
  try {
    const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeScores(list) {
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(list, null, 2));
  fs.renameSync(tmp, FILE);
}

const sorted = (list) => list.sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));
const publicEntry = ({ name, score, level, won, date }) => ({ name, score, level, won, date });

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error("te groot"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function validate(input) {
  if (!input || typeof input !== "object") return null;
  const name = String(input.name ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 16);
  const score = input.score;
  const level = input.level;
  if (!name) return null;
  if (!Number.isInteger(score) || score < 0 || score > 1_000_000) return null;
  if (!Number.isInteger(level) || level < 1 || level > 10) return null;
  return { name, score, level, won: input.won === true };
}

async function handleApi(req, res) {
  if (req.method === "GET") {
    return send(res, 200, { scores: sorted(readScores()).slice(0, MAX_LISTED).map(publicEntry) });
  }
  if (req.method === "POST") {
    let input;
    try {
      input = JSON.parse(await readBody(req));
    } catch {
      return send(res, 400, { error: "ongeldige aanvraag" });
    }
    const valid = validate(input);
    if (!valid) return send(res, 400, { error: "ongeldige score" });
    const entry = { id: crypto.randomUUID(), ...valid, date: new Date().toISOString() };
    const list = sorted([...readScores(), entry]);
    const rank = list.findIndex((e) => e.id === entry.id) + 1;
    writeScores(list.slice(0, MAX_STORED));
    return send(res, 200, { rank, scores: list.slice(0, MAX_LISTED).map(publicEntry) });
  }
  return send(res, 405, { error: "methode niet toegestaan" });
}

function serveStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Niet toegestaan", "text/plain");
  let file = path.normalize(path.join(DIST, decodeURIComponent(pathname)));
  if (file !== DIST && !file.startsWith(DIST + path.sep)) return send(res, 403, "Verboden", "text/plain");
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) {
    const hint = fs.existsSync(DIST) ? "Niet gevonden" : "Er is nog geen build: draai eerst 'npm run build'.";
    return send(res, 404, hint, "text/plain; charset=utf-8");
  }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, "http://localhost");
    if (pathname === "/api/scores") return await handleApi(req, res);
    return serveStatic(req, res, pathname);
  } catch (error) {
    console.error(error);
    send(res, 500, { error: "serverfout" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Sokoban-server op http://localhost:${PORT}  (scores: ${FILE})`);
});
