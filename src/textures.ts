import Phaser from "phaser";

export const TILE = 48;

type Draw = (g: Phaser.GameObjects.Graphics) => void;

function bake(scene: Phaser.Scene, key: string, draw: Draw) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics();
  draw(g);
  g.generateTexture(key, TILE, TILE);
  g.destroy();
}

function drawWall(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0xa8452f).fillRect(0, 0, TILE, TILE);
  const rowH = TILE / 4;
  for (let r = 0; r < 4; r++) {
    const y = r * rowH;
    const offset = r % 2 ? TILE / 4 : 0;
    g.fillStyle(0xc4603f);
    for (let x = offset - TILE / 2; x < TILE; x += TILE / 2) g.fillRect(x + 3, y + 2, TILE / 2 - 4, 2);
    g.fillStyle(0x5e2a1d);
    g.fillRect(0, y, TILE, 2);
    for (let x = offset - TILE / 2; x < TILE; x += TILE / 2) g.fillRect(x, y, 2, rowH);
  }
  g.fillStyle(0x5e2a1d).fillRect(0, TILE - 2, TILE, 2).fillRect(TILE - 2, 0, 2, TILE);
}

function drawFloor(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x2b2620).fillRect(0, 0, TILE, TILE);
  g.fillStyle(0x221e1a).fillRect(0, TILE - 1, TILE, 1).fillRect(TILE - 1, 0, 1, TILE);
  g.fillStyle(0x3a332a);
  for (const [x, y] of [[8, 8], [32, 14], [16, 34], [38, 38]]) g.fillRect(x, y, 2, 2);
}

function drawCrate(base: number, inner: number, border: number) {
  return (g: Phaser.GameObjects.Graphics) => {
    g.fillStyle(border).fillRect(3, 3, TILE - 6, TILE - 6);
    g.fillStyle(base).fillRect(6, 6, TILE - 12, TILE - 12);
    g.fillStyle(inner).fillRect(10, 10, TILE - 20, TILE - 20);
    g.lineStyle(3, border);
    g.lineBetween(7, 7, TILE - 7, TILE - 7);
    g.lineBetween(TILE - 7, 7, 7, TILE - 7);
    g.fillStyle(0xffffff, 0.18).fillRect(6, 6, TILE - 12, 2);
  };
}

function drawGoal(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0xd9433b).fillCircle(TILE / 2, TILE / 2, 7);
  g.fillStyle(0xff9a8f).fillCircle(TILE / 2 - 2, TILE / 2 - 2, 3);
}

const SKIN = 0xf3c9a0;
const CAP = 0xd6453d;
const CAP_DARK = 0x9c2c26;
const OVERALL = 0x2f6fd1;
const OVERALL_DARK = 0x1f4f9e;

function drawPlayerDown(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x000000, 0.3).fillEllipse(24, 40, 28, 8);
  g.fillStyle(OVERALL).fillEllipse(24, 30, 26, 22);
  g.fillStyle(OVERALL_DARK).fillRect(19, 26, 10, 12);
  g.fillStyle(SKIN).fillCircle(10, 30, 4).fillCircle(38, 30, 4);
  g.fillStyle(SKIN).fillCircle(24, 18, 9);
  g.fillStyle(0x111111).fillCircle(21, 19, 1.3).fillCircle(27, 19, 1.3);
  g.fillStyle(CAP).fillEllipse(24, 13, 21, 10);
  g.fillStyle(CAP_DARK).fillRect(17, 15, 14, 3);
}

function drawPlayerUp(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x000000, 0.3).fillEllipse(24, 40, 28, 8);
  g.fillStyle(OVERALL).fillEllipse(24, 30, 26, 22);
  g.fillStyle(OVERALL_DARK).fillRect(19, 26, 10, 12);
  g.fillStyle(SKIN).fillCircle(10, 30, 4).fillCircle(38, 30, 4);
  g.fillStyle(0x6b4423).fillCircle(24, 18, 9);
  g.fillStyle(CAP).fillEllipse(24, 15, 21, 14);
  g.fillStyle(CAP_DARK).fillRect(22, 9, 4, 4);
}

// Kijkt naar links; rechts is dezelfde afbeelding gespiegeld
function drawPlayerSide(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x000000, 0.3).fillEllipse(24, 40, 24, 8);
  g.fillStyle(OVERALL).fillEllipse(25, 30, 20, 22);
  g.fillStyle(OVERALL_DARK).fillRect(22, 26, 8, 12);
  g.fillStyle(SKIN).fillCircle(16, 30, 4);
  g.fillStyle(SKIN).fillCircle(23, 18, 9);
  g.fillStyle(0x111111).fillCircle(17, 19, 1.3);
  g.fillStyle(CAP).fillEllipse(24, 13, 21, 10);
  g.fillStyle(CAP_DARK).fillRect(8, 14, 10, 3);
}

export function createTextures(scene: Phaser.Scene) {
  bake(scene, "wall", drawWall);
  bake(scene, "floor", drawFloor);
  bake(scene, "box", drawCrate(0xc8913f, 0xdcA64e, 0x6e4515));
  bake(scene, "boxGoal", drawCrate(0x8bbf55, 0xa6d870, 0x3d6b1f));
  bake(scene, "goal", drawGoal);
  bake(scene, "playerDown", drawPlayerDown);
  bake(scene, "playerUp", drawPlayerUp);
  bake(scene, "playerSide", drawPlayerSide);
}
