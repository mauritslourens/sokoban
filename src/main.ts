import Phaser from "phaser";
import { MenuScene } from "./scenes/MenuScene";
import { GameScene } from "./scenes/GameScene";
import { GameOverScene } from "./scenes/GameOverScene";
import { ScoreboardScene } from "./scenes/ScoreboardScene";
import { sfx } from "./sfx";

for (const type of ["keydown", "pointerdown"] as const) {
  window.addEventListener(type, () => sfx.unlock(), { once: true });
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 800,
  height: 600,
  backgroundColor: "#14161c",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [MenuScene, GameScene, GameOverScene, ScoreboardScene],
});

// alleen tijdens ontwikkeling: handig om schermen direct te openen
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;
