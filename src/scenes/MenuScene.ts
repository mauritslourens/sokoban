import Phaser from "phaser";
import { LEVELS } from "../data/levels";
import { getHighScore } from "../storage";
import { TILE, createTextures } from "../textures";

export class MenuScene extends Phaser.Scene {
  constructor() {
    super("MenuScene");
  }

  create() {
    const { width, height } = this.scale;
    const text = (y: number, str: string, size: number, color: string) =>
      this.add
        .text(width / 2, y, str, { fontFamily: "sans-serif", fontSize: `${size}px`, color, align: "center" })
        .setOrigin(0.5);

    createTextures(this);
    for (let x = TILE / 2; x < width; x += TILE) {
      this.add.image(x, TILE / 2, "wall");
      this.add.image(x, height - TILE / 2, "wall");
    }
    this.add.image(width * 0.2, height * 0.25, "playerDown").setScale(1.5);
    this.add.image(width * 0.8, height * 0.25, "box").setScale(1.5);

    text(height * 0.25, "SOKOBAN", 72, "#e8c27a");
    text(height * 0.4, "Duw alle kisten op de rode stippen voordat de tijd om is.", 20, "#c8ccda");
    text(height * 0.47, "Punten: 100 per kist op een stip + 10 per overgebleven seconde", 18, "#8a90a6");
    text(height * 0.58, `Highscore: ${getHighScore()}`, 24, "#e6c34a");

    this.add
      .text(width / 2, height * 0.82, this.sys.game.device.input.touch ? "Scorebord" : "Scorebord (S)", {
        fontFamily: "sans-serif",
        fontSize: "20px",
        color: "#e8eaf0",
        backgroundColor: "#2b3040",
        padding: { x: 14, y: 6 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on("pointerup", () => this.scene.start("ScoreboardScene"));
    this.input.keyboard!.once("keydown-S", () => this.scene.start("ScoreboardScene"));

    const touch = this.sys.game.device.input.touch;
    const start = text(height * 0.72, touch ? "Tik om te starten" : "Druk op Spatie om te starten", 28, "#ffffff");
    this.tweens.add({ targets: start, alpha: 0.3, duration: 700, yoyo: true, repeat: -1 });

    text(
      height * 0.9,
      touch ? "Veeg om te lopen" : "Pijltjes/WASD: lopen   R: level opnieuw   M: geluid   Esc: menu",
      14,
      "#8a90a6",
    );

    // ?level=N in de URL start direct op dat level (handig om levels te testen)
    const requested = Number(new URLSearchParams(window.location.search).get("level"));
    const levelIndex = Number.isInteger(requested) && requested >= 1 ? Math.min(requested, LEVELS.length) - 1 : 0;
    const begin = () => this.scene.start("GameScene", { levelIndex, totalScore: 0 });
    this.input.keyboard!.once("keydown-SPACE", begin);
    this.input.once("pointerdown", begin);
  }
}
