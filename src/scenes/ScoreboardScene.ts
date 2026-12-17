import Phaser from "phaser";
import { loadScoreboard } from "../scoreboard";
import { renderBoard } from "../scoreboardView";
import { TILE, createTextures } from "../textures";

export class ScoreboardScene extends Phaser.Scene {
  constructor() {
    super("ScoreboardScene");
  }

  create() {
    const { width, height } = this.scale;
    createTextures(this);
    for (let x = TILE / 2; x < width; x += TILE) {
      this.add.image(x, TILE / 2, "wall");
      this.add.image(x, height - TILE / 2, "wall");
    }

    this.add
      .text(width / 2, 100, "Scorebord", { fontFamily: "sans-serif", fontSize: "48px", color: "#e8c27a", fontStyle: "bold" })
      .setOrigin(0.5);
    const loading = this.add
      .text(width / 2, 200, "Laden...", { fontFamily: "sans-serif", fontSize: "20px", color: "#8a90a6" })
      .setOrigin(0.5);

    const touch = this.sys.game.device.input.touch;
    this.add
      .text(width / 2, height - 90, touch ? "Tik om terug te gaan" : "Spatie of Esc: terug", {
        fontFamily: "sans-serif",
        fontSize: "20px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    const back = () => this.scene.start("MenuScene");
    this.input.keyboard!.once("keydown-SPACE", back);
    this.input.keyboard!.once("keydown-ESC", back);
    this.input.once("pointerdown", back);

    void loadScoreboard().then((board) => {
      if (!this.scene.isActive()) return;
      loading.destroy();
      renderBoard(this, board, width / 2 - 170, 160);
    });
  }
}
