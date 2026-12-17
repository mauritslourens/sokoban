import Phaser from "phaser";
import { LEVELS } from "../data/levels";
import {
  getSavedName,
  loadScoreboard,
  qualifies,
  saveName,
  submitScore,
  type Board,
} from "../scoreboard";
import { renderBoard } from "../scoreboardView";
import { getHighScore, saveHighScore } from "../storage";

interface GameOverData {
  score: number;
  won: boolean;
  levelIndex: number;
}

const MAX_NAME = 16;
const NAME_CHARS = /[\p{L}\p{N} _.\-!]/u;
const FONT = "sans-serif";

export class GameOverScene extends Phaser.Scene {
  private result: GameOverData = { score: 0, won: false, levelIndex: 0 };
  private entering = false;
  private name = "";
  private replaceOnType = false;
  private nameText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private boardObjects: Phaser.GameObjects.Text[] = [];

  constructor() {
    super("GameOverScene");
  }

  init(data: GameOverData) {
    this.result = data;
    this.entering = false;
    this.boardObjects = [];
  }

  create() {
    const { score, won, levelIndex } = this.result;
    const { width, height } = this.scale;
    const isNewBest = saveHighScore(score);
    const touch = this.sys.game.device.input.touch;

    const text = (x: number, y: number, str: string, size: number, color: string) =>
      this.add
        .text(x, y, str, { fontFamily: FONT, fontSize: `${size}px`, color, align: "center", wordWrap: { width: 340 } })
        .setOrigin(0.5);

    text(width / 2, 60, won ? "Gefeliciteerd!" : "Tijd is op!", 52, won ? "#5cc26a" : "#e65a5a");
    text(
      width / 2,
      112,
      won ? "Je hebt alle levels gehaald." : `Je kwam tot level ${levelIndex + 1} van ${LEVELS.length}.`,
      20,
      "#c8ccda",
    );

    text(210, 200, `Score: ${score}`, 40, "#ffffff");
    text(210, 250, isNewBest ? "Nieuwe highscore!" : `Highscore: ${getHighScore()}`, 22, "#e6c34a");
    this.statusText = text(210, 330, "Scorebord laden...", 20, "#c8ccda");
    this.nameText = text(210, 400, "", 30, "#ffffff");

    this.add.text(430, 160, "Scorebord", { fontFamily: FONT, fontSize: "24px", color: "#e6c34a", fontStyle: "bold" });

    const again = text(width / 2, height - 50, touch ? "Tik om opnieuw te spelen" : "Spatie: opnieuw   Esc: menu", 22, "#ffffff");
    this.tweens.add({ targets: again, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });

    this.input.keyboard!.on("keydown", (e: KeyboardEvent) => this.onKey(e));

    if (touch) {
      const menu = text(width / 2, height - 100, "Menu", 22, "#e8eaf0")
        .setBackgroundColor("#2b3040")
        .setPadding(16, 8)
        .setInteractive({ useHandCursor: true });
      menu.on("pointerup", () => this.scene.start("MenuScene"));
      this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
        if (!this.entering && this.input.hitTestPointer(p).length === 0) this.restart();
      });
    }

    void this.loadBoard();
  }

  private restart() {
    this.scene.start("GameScene", { levelIndex: 0, totalScore: 0 });
  }

  private async loadBoard() {
    const board = await loadScoreboard();
    if (!this.scene.isActive()) return;
    this.showBoard(board);
    if (qualifies(board, this.result.score)) this.startEntry();
    else this.statusText.setText(this.result.score > 0 ? "Net niet in de top 10." : "");
  }

  private showBoard(board: Board, highlightRank?: number) {
    this.boardObjects.forEach((o) => o.destroy());
    this.boardObjects = renderBoard(this, board, 430, 200, highlightRank);
  }

  private startEntry() {
    this.name = getSavedName().slice(0, MAX_NAME);
    this.replaceOnType = this.name.length > 0;
    this.statusText.setText("Je staat in de top 10!\nTyp je naam:");
    if (this.sys.game.device.input.touch) {
      this.nameText.setText("Naam invoeren").setBackgroundColor("#2b3040").setPadding(16, 8).setInteractive({ useHandCursor: true });
      this.nameText.on("pointerup", () => {
        const answer = window.prompt("Naam voor het scorebord:", this.name);
        if (answer !== null) {
          this.name = answer.replace(/[^\p{L}\p{N} _.\-!]/gu, "").slice(0, MAX_NAME);
          void this.submit();
        }
      });
      this.entering = true;
      return;
    }
    this.entering = true;
    this.updateName();
  }

  private updateName() {
    this.nameText.setText(`${this.name}_`);
  }

  private async submit() {
    if (!this.entering) return;
    this.entering = false;
    const name = this.name.trim() || "Speler";
    saveName(name);
    this.nameText.setText(name).removeInteractive().setBackgroundColor("");
    this.statusText.setText("Opslaan...");
    const { board, rank } = await submitScore({
      name,
      score: this.result.score,
      level: this.result.levelIndex + 1,
      won: this.result.won,
    });
    if (!this.scene.isActive()) return;
    this.showBoard(board, rank <= board.scores.length ? rank : undefined);
    this.statusText.setText(rank <= board.scores.length ? `Opgeslagen: plek ${rank}!` : "Opgeslagen.");
  }

  private onKey(e: KeyboardEvent) {
    if (this.entering && !this.sys.game.device.input.touch) {
      if (e.key === "Enter") void this.submit();
      else if (e.key === "Escape") {
        this.entering = false;
        this.nameText.setText("");
        this.statusText.setText("Niet opgeslagen.");
      } else if (e.key === "Backspace") {
        this.replaceOnType = false;
        this.name = this.name.slice(0, -1);
        this.updateName();
      } else if (e.key.length === 1 && NAME_CHARS.test(e.key)) {
        // de eerder gebruikte naam staat al ingevuld: het eerste teken vervangt die
        if (this.replaceOnType) this.name = "";
        this.replaceOnType = false;
        if (this.name.length < MAX_NAME) this.name += e.key;
        this.updateName();
      }
      return;
    }
    if (this.entering) return;
    if (e.code === "Space" && !e.repeat) this.restart();
    else if (e.code === "Escape") this.scene.start("MenuScene");
  }
}
