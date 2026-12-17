import Phaser from "phaser";
import { LEVELS } from "../data/levels";
import { getHighScore, saveHighScore } from "../storage";

interface GameOverData {
  score: number;
  won: boolean;
  levelIndex: number;
}

export class GameOverScene extends Phaser.Scene {
  private result: GameOverData = { score: 0, won: false, levelIndex: 0 };

  constructor() {
    super("GameOverScene");
  }

  init(data: GameOverData) {
    this.result = data;
  }

  create() {
    const { score, won, levelIndex } = this.result;
    const { width, height } = this.scale;
    const isNewBest = saveHighScore(score);

    const text = (y: number, str: string, size: number, color: string) =>
      this.add
        .text(width / 2, y, str, { fontFamily: "sans-serif", fontSize: `${size}px`, color, align: "center" })
        .setOrigin(0.5);

    text(height * 0.25, won ? "Gefeliciteerd!" : "Tijd is op!", 60, won ? "#5cc26a" : "#e65a5a");
    text(
      height * 0.37,
      won ? "Je hebt alle levels gehaald." : `Je kwam tot level ${levelIndex + 1} van ${LEVELS.length}.`,
      22,
      "#c8ccda",
    );
    text(height * 0.5, `Score: ${score}`, 40, "#ffffff");
    text(
      height * 0.59,
      isNewBest ? "Nieuwe highscore!" : `Highscore: ${getHighScore()}`,
      24,
      "#e6c34a",
    );

    const touch = this.sys.game.device.input.touch;
    const again = text(height * 0.75, touch ? "Tik om opnieuw te spelen" : "Spatie: opnieuw   Esc: menu", 24, "#ffffff");
    this.tweens.add({ targets: again, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });

    const restart = () => this.scene.start("GameScene", { levelIndex: 0, totalScore: 0 });
    this.input.keyboard!.once("keydown-SPACE", restart);
    this.input.keyboard!.once("keydown-ESC", () => this.scene.start("MenuScene"));

    if (touch) {
      const menu = text(height * 0.88, "Menu", 22, "#e8eaf0")
        .setBackgroundColor("#2b3040")
        .setPadding(16, 8)
        .setInteractive({ useHandCursor: true });
      menu.on("pointerup", () => this.scene.start("MenuScene"));
      this.input.once("pointerdown", (p: Phaser.Input.Pointer) => {
        if (this.input.hitTestPointer(p).length === 0) restart();
      });
    }
  }
}
