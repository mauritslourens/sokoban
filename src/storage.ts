const KEY = "sokoban-highscore";

export function getHighScore(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score: number): boolean {
  if (score <= getHighScore()) return false;
  try {
    localStorage.setItem(KEY, String(score));
  } catch {
    return false;
  }
  return true;
}
