export interface ScoreEntry {
  name: string;
  score: number;
  level: number;
  won: boolean;
  date: string;
}

export interface Board {
  scores: ScoreEntry[];
  // "server": bewaard door de lokale server; "browser": bewaard in deze browser (geen server bereikbaar)
  source: "server" | "browser";
}

export const TOP = 10;
const LOCAL_KEY = "sokoban-scoreboard";
const NAME_KEY = "sokoban-name";

async function request(method: "GET" | "POST", body?: object): Promise<{ scores: ScoreEntry[]; rank?: number } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch("api/scores", {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data.scores) ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function readLocal(): ScoreEntry[] {
  try {
    const data = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function writeLocal(scores: ScoreEntry[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(scores));
  } catch {
    // opslag niet beschikbaar: het scorebord blijft dan alleen in het geheugen
  }
}

const bySore = (a: ScoreEntry, b: ScoreEntry) => b.score - a.score || a.date.localeCompare(b.date);

export async function loadScoreboard(): Promise<Board> {
  const data = await request("GET");
  if (data) return { scores: data.scores.slice(0, TOP), source: "server" };
  return { scores: readLocal().sort(bySore).slice(0, TOP), source: "browser" };
}

export function qualifies(board: Board, score: number): boolean {
  return score > 0 && (board.scores.length < TOP || score > board.scores[board.scores.length - 1].score);
}

export async function submitScore(entry: Omit<ScoreEntry, "date">): Promise<{ board: Board; rank: number }> {
  const data = await request("POST", entry);
  if (data && data.rank !== undefined) {
    return { board: { scores: data.scores.slice(0, TOP), source: "server" }, rank: data.rank };
  }
  const full: ScoreEntry = { ...entry, date: new Date().toISOString() };
  const list = [...readLocal(), full].sort(bySore).slice(0, 100);
  writeLocal(list);
  return { board: { scores: list.slice(0, TOP), source: "browser" }, rank: list.indexOf(full) + 1 };
}

export function getSavedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    // niet erg: de naam wordt dan de volgende keer opnieuw gevraagd
  }
}
