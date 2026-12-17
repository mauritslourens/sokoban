import Phaser from "phaser";
import { TOP, type Board } from "./scoreboard";

const FONT = "sans-serif";

// Tekent de top 10 met `x` als linkerrand van de naamkolom; geeft de objecten terug zodat ze weer weg kunnen.
export function renderBoard(scene: Phaser.Scene, board: Board, x: number, y: number, highlightRank?: number) {
  const objects: Phaser.GameObjects.Text[] = [];
  const add = (text: Phaser.GameObjects.Text) => {
    objects.push(text);
    return text;
  };

  if (board.scores.length === 0) {
    add(scene.add.text(x, y, "Nog geen scores", { fontFamily: FONT, fontSize: "20px", color: "#8a90a6" }));
  }

  board.scores.slice(0, TOP).forEach((entry, i) => {
    const rowY = y + i * 30;
    const color = highlightRank === i + 1 ? "#e6c34a" : "#e8eaf0";
    add(scene.add.text(x, rowY, `${i + 1}. ${entry.name}`, { fontFamily: FONT, fontSize: "20px", color }));
    add(
      scene.add
        .text(x + 250, rowY + 3, `L${entry.level}`, { fontFamily: FONT, fontSize: "16px", color: "#8a90a6" })
        .setOrigin(1, 0),
    );
    add(
      scene.add
        .text(x + 340, rowY, String(entry.score), { fontFamily: FONT, fontSize: "20px", color, fontStyle: "bold" })
        .setOrigin(1, 0),
    );
  });

  const note =
    board.source === "server"
      ? "Opgeslagen door de lokale server"
      : "Opgeslagen in deze browser (geen server bereikbaar)";
  add(scene.add.text(x, y + TOP * 30 + 6, note, { fontFamily: FONT, fontSize: "13px", color: "#8a90a6" }));
  return objects;
}
