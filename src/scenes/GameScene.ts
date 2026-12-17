import Phaser from "phaser";
import { LEVELS, type Level, type Point } from "../data/levels";
import { generateLevel } from "../generator";
import { solve, solveFast } from "../solver";
import { sfx } from "../sfx";
import { TILE, createTextures } from "../textures";

const BOX_POINTS = 100;
const TIME_POINTS = 10;
const WARNING_SECONDS = 10;
const MAX_FRAME_MS = 1000;
const SLIDE_MS = 90;
const SWIPE_MIN_PX = 30;
const SOLUTION_STEP_MS = 380;
const SOLUTION_CAP = 400000;
const FAST_SOLVER_BOXES = 4;
// richtingen zoals de oplosser ze teruggeeft: omhoog, omlaag, links, rechts
const DIRECTIONS: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];

interface Box {
  pos: Point;
  sprite: Phaser.GameObjects.Image;
}

interface GameData {
  levelIndex?: number;
  level?: Level;
  totalScore?: number;
  hintUsed?: boolean;
}

export class GameScene extends Phaser.Scene {
  private levelIndex = 0;
  private startScore = 0;
  private level!: Level;
  private walls = new Set<string>();
  private goals = new Set<string>();
  private boxes: Box[] = [];
  private player!: Point;
  private playerSprite!: Phaser.GameObjects.Image;
  private moves = 0;
  private timeLeft = 0;
  private finished = false;
  private scoreAfterLevel = 0;
  private infoText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private shownSeconds = -1;
  private usedSolution = false;
  private solution: number[] | null = null;
  private solutionIndex = 0;
  private solutionPaused = false;
  private solutionTimer: Phaser.Time.TimerEvent | null = null;
  private solutionButton!: Phaser.GameObjects.Text;
  private originX = 0;
  private originY = 0;

  constructor() {
    super("GameScene");
  }

  init(data: GameData) {
    this.levelIndex = data.levelIndex ?? 0;
    this.startScore = data.totalScore ?? 0;
    this.level = data.level ?? generateLevel(LEVELS[this.levelIndex]);
    this.timeLeft = this.level.timeLimit;
    this.moves = 0;
    this.finished = false;
    this.shownSeconds = -1;
    this.boxes = [];
    this.usedSolution = data.hintUsed ?? false;
    this.solution = null;
    this.solutionIndex = 0;
    this.solutionPaused = false;
    this.solutionTimer = null;
  }

  create() {
    createTextures(this);
    this.parseLevel();
    this.drawLevel();

    const keyboard = this.input.keyboard!;
    keyboard.addCapture("UP,DOWN,LEFT,RIGHT,SPACE");
    keyboard.on("keydown", (e: KeyboardEvent) => this.onKey(e));

    const style = { fontFamily: "sans-serif", fontSize: "20px", color: "#e8eaf0" };
    this.infoText = this.add.text(24, 20, "", style);
    this.timeText = this.add.text(this.scale.width - 24, 20, "", { ...style, fontSize: "28px" }).setOrigin(1, 0);
    this.scoreText = this.add.text(this.scale.width - 24, 56, "", style).setOrigin(1, 0);
    this.updateHud();

    const touch = this.sys.game.device.input.touch;
    const hintStyle = { fontFamily: "sans-serif", fontSize: "14px", color: "#8a90a6" };
    this.add
      .text(
        this.scale.width / 2,
        this.scale.height - 20,
        touch ? "Veeg om te lopen" : "Pijltjes/WASD: lopen   R: opnieuw   H: oplossing   M: geluid   Esc: menu",
        hintStyle,
      )
      .setOrigin(0.5, 1);

    if (touch) {
      this.button(40, this.scale.height - 24, "Opnieuw", () => this.restartLevel());
      this.button(this.scale.width - 40, this.scale.height - 24, "Menu", () => this.scene.start("MenuScene"));
    }

    this.solutionButton = this.add
      .text(this.scale.width / 2, 20, "", {
        fontFamily: "sans-serif",
        fontSize: "18px",
        color: "#e8eaf0",
        backgroundColor: "#2b3040",
        padding: { x: 12, y: 8 },
      })
      .setOrigin(0.5, 0)
      .setInteractive({ useHandCursor: true })
      .on("pointerup", () => this.onSolutionButton());
    this.updateSolutionButton();

    this.input.on("pointerup", (p: Phaser.Input.Pointer) => this.onPointerUp(p));
  }

  private restartLevel() {
    this.scene.restart({ levelIndex: this.levelIndex, level: this.level, totalScore: this.startScore, hintUsed: this.usedSolution });
  }

  private button(x: number, y: number, label: string, onTap: () => void) {
    this.add
      .text(x, y, label, { fontFamily: "sans-serif", fontSize: "18px", color: "#e8eaf0", backgroundColor: "#2b3040", padding: { x: 12, y: 8 } })
      .setOrigin(x < this.scale.width / 2 ? 0 : 1, 1)
      .setInteractive({ useHandCursor: true })
      .on("pointerup", onTap);
  }

  private onPointerUp(p: Phaser.Input.Pointer) {
    if (this.input.hitTestPointer(p).length > 0) return;
    const dx = p.x - p.downX;
    const dy = p.y - p.downY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) {
      if (this.finished) this.nextLevel();
      else if (this.solution && this.solutionPaused) this.solutionStep(false);
      return;
    }
    if (this.finished || this.solution) return;
    if (Math.abs(dx) > Math.abs(dy)) this.tryMove(Math.sign(dx), 0);
    else this.tryMove(0, Math.sign(dy));
  }

  private slide(target: Phaser.GameObjects.Image, x: number, y: number) {
    this.tweens.killTweensOf(target);
    this.tweens.add({ targets: target, x, y, duration: SLIDE_MS, ease: "Quad.easeOut" });
  }

  private pop(target: Phaser.GameObjects.Image) {
    this.tweens.add({ targets: target, scale: 1.2, duration: 90, yoyo: true, ease: "Quad.easeOut" });
  }

  private onKey(e: KeyboardEvent) {
    switch (e.code) {
      case "Escape":
        this.scene.start("MenuScene");
        break;
      case "KeyM":
        sfx.toggleMute();
        break;
      case "KeyR":
        this.restartLevel();
        break;
      case "KeyH":
        if (e.repeat || this.finished) break;
        if (this.solution) this.stopSolution();
        else this.startSolution();
        break;
      case "Space":
        if (e.repeat) break;
        if (this.finished) this.nextLevel();
        else if (this.solution) this.toggleSolutionPause();
        break;
      case "Enter":
        if (e.repeat) break;
        if (this.finished) this.nextLevel();
        else if (this.solution && this.solutionPaused) this.solutionStep(false);
        break;
      case "ArrowLeft":
      case "KeyA":
        if (!this.solution) this.tryMove(-1, 0);
        break;
      case "ArrowRight":
      case "KeyD":
        if (!this.solution) this.tryMove(1, 0);
        break;
      case "ArrowUp":
      case "KeyW":
        if (!this.solution) this.tryMove(0, -1);
        break;
      case "ArrowDown":
      case "KeyS":
        if (!this.solution) this.tryMove(0, 1);
        break;
    }
  }

  update() {
    if (this.finished || this.solution) return; // de timer staat stil terwijl de oplossing getoond wordt

    // rawDelta is niet afgekapt op 200ms zoals delta, zodat de timer bij lage fps niet achterloopt
    this.timeLeft -= Math.min(this.game.loop.rawDelta, MAX_FRAME_MS) / 1000;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.updateHud();
      sfx.lose();
      this.scene.start("GameOverScene", {
        score: this.currentScore(),
        won: false,
        levelIndex: this.levelIndex,
      });
      return;
    }
    this.updateTimer();
  }

  private parseLevel() {
    this.walls.clear();
    this.goals.clear();
    this.level.map.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch === "#") this.walls.add(key(x, y));
        if (ch === "." || ch === "+") this.goals.add(key(x, y));
        if (ch === "@" || ch === "+") this.player = { x, y };
        if (ch === "$") this.boxes.push({ pos: { x, y }, sprite: undefined as never });
      });
    });
  }

  private drawLevel() {
    const rows = this.level.map.length;
    const cols = Math.max(...this.level.map.map((r) => r.length));
    this.originX = (this.scale.width - cols * TILE) / 2;
    this.originY = (this.scale.height - rows * TILE) / 2 + 20;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (!this.walls.has(key(x, y))) this.image(x, y, "floor");
      }
    }
    for (const w of this.walls) {
      const [x, y] = w.split(",").map(Number);
      this.image(x, y, "wall");
    }
    for (const g of this.goals) {
      const [x, y] = g.split(",").map(Number);
      this.image(x, y, "goal");
    }
    for (const box of this.boxes) {
      box.sprite = this.image(box.pos.x, box.pos.y, "box");
      this.refreshBoxTexture(box);
    }
    this.playerSprite = this.image(this.player.x, this.player.y, "playerDown");
  }

  private px = (x: number) => this.originX + x * TILE + TILE / 2;
  private py = (y: number) => this.originY + y * TILE + TILE / 2;

  private image(x: number, y: number, texture: string) {
    return this.add.image(this.px(x), this.py(y), texture);
  }

  private boxAt(x: number, y: number) {
    return this.boxes.find((b) => b.pos.x === x && b.pos.y === y);
  }

  private refreshBoxTexture(box: Box) {
    box.sprite.setTexture(this.goals.has(key(box.pos.x, box.pos.y)) ? "boxGoal" : "box");
  }

  private face(dx: number, dy: number) {
    if (dx !== 0) this.playerSprite.setTexture("playerSide").setFlipX(dx > 0);
    else this.playerSprite.setTexture(dy > 0 ? "playerDown" : "playerUp").setFlipX(false);
  }

  private tryMove(dx: number, dy: number) {
    if (this.finished) return;
    this.face(dx, dy);
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    if (this.walls.has(key(nx, ny))) return;

    const box = this.boxAt(nx, ny);
    if (box) {
      const bx = nx + dx;
      const by = ny + dy;
      if (this.walls.has(key(bx, by)) || this.boxAt(bx, by)) return;
      const wasOnGoal = this.goals.has(key(nx, ny));
      box.pos = { x: bx, y: by };
      this.slide(box.sprite, this.px(bx), this.py(by));
      this.refreshBoxTexture(box);
      if (this.goals.has(key(bx, by)) && !wasOnGoal) {
        sfx.goal();
        this.pop(box.sprite);
      } else {
        sfx.push();
      }
    }

    this.player = { x: nx, y: ny };
    this.slide(this.playerSprite, this.px(nx), this.py(ny));
    this.moves++;
    this.updateHud();

    if (this.boxesOnGoal() === this.boxes.length) this.completeLevel();
  }

  private boxesOnGoal() {
    return this.boxes.filter((b) => this.goals.has(key(b.pos.x, b.pos.y))).length;
  }

  private currentScore() {
    return this.startScore + (this.usedSolution ? 0 : this.boxesOnGoal() * BOX_POINTS);
  }

  private secondsLeft() {
    return Math.ceil(this.timeLeft);
  }

  private updateTimer() {
    const s = this.secondsLeft();
    if (s === this.shownSeconds) return;
    this.shownSeconds = s;
    this.timeText.setText(`Tijd: ${s}`);
    this.timeText.setColor(s <= WARNING_SECONDS ? "#e65a5a" : "#e8eaf0");
  }

  private updateHud() {
    this.infoText.setText(
      `Level ${this.level.id}/${LEVELS.length}: ${this.level.name}\nDozen: ${this.boxesOnGoal()}/${this.boxes.length}   Zetten: ${this.moves}`,
    );
    this.scoreText.setText(`Score: ${this.currentScore()}${this.usedSolution ? " (met hulp)" : ""}`);
    this.shownSeconds = -1;
    this.updateTimer();
  }

  private completeLevel() {
    this.finished = true;
    this.stopSolution();
    sfx.win();
    const boxPoints = this.usedSolution ? 0 : this.boxes.length * BOX_POINTS;
    const timeBonus = this.usedSolution ? 0 : this.secondsLeft() * TIME_POINTS;
    this.scoreAfterLevel = this.startScore + boxPoints + timeBonus;
    this.scoreText.setText(`Score: ${this.scoreAfterLevel}`);

    const last = this.levelIndex === LEVELS.length - 1;
    const { width, height } = this.scale;
    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.7);
    const text = (y: number, str: string, size: number, color: string) =>
      this.add
        .text(width / 2, y, str, { fontFamily: "sans-serif", fontSize: `${size}px`, color, align: "center" })
        .setOrigin(0.5);
    text(height / 2 - 100, "Level voltooid!", 44, "#ffffff");
    if (this.usedSolution) {
      text(height / 2 - 15, "Oplossing gebruikt: geen punten voor dit level", 22, "#c8ccda");
    } else {
      text(height / 2 - 30, `Dozen: ${this.boxes.length} x ${BOX_POINTS} = ${boxPoints}`, 22, "#c8ccda");
      text(height / 2 + 5, `Tijd: ${this.secondsLeft()}s x ${TIME_POINTS} = ${timeBonus}`, 22, "#c8ccda");
    }
    text(height / 2 + 50, `Totaal: ${this.scoreAfterLevel}`, 30, "#e6c34a");
    text(height / 2 + 110, last ? "Spatie: eindscore bekijken" : "Spatie: volgend level", 20, "#ffffff");
  }

  private currentMap(): string[] {
    return this.level.map.map((row, y) =>
      [...row]
        .map((_, x) => {
          const k = key(x, y);
          if (this.walls.has(k)) return "#";
          const goal = this.goals.has(k);
          if (this.player.x === x && this.player.y === y) return goal ? "+" : "@";
          if (this.boxAt(x, y)) return goal ? "*" : "$";
          return goal ? "." : " ";
        })
        .join(""),
    );
  }

  private updateSolutionButton(message?: string) {
    const touch = this.sys.game.device.input.touch;
    let label = touch ? "Oplossing" : "Oplossing (H)";
    if (message) label = message;
    else if (this.solution) {
      const step = `Stap ${this.solutionIndex}/${this.solution.length}`;
      label = this.solutionPaused ? `${step}  ·  verder` : `${step}  ·  pauze`;
    }
    this.solutionButton.setText(label);
  }

  private onSolutionButton() {
    if (this.finished) return;
    if (this.solution) this.toggleSolutionPause();
    else this.startSolution();
  }

  private startSolution() {
    if (this.finished || this.solution) return;
    this.updateSolutionButton("Oplossing zoeken...");
    // eerst even tekenen, zodat de melding zichtbaar is terwijl de oplosser rekent
    this.time.delayedCall(40, () => {
      const map = this.currentMap();
      const result =
        this.boxes.length > FAST_SOLVER_BOXES ? solveFast(map, SOLUTION_CAP, 2, true) : solve(map, SOLUTION_CAP, true);
      if (!result?.path || result.path.length === 0) {
        this.updateSolutionButton("Geen oplossing meer vanaf hier (R)");
        this.time.delayedCall(2500, () => this.updateSolutionButton());
        return;
      }
      this.usedSolution = true;
      this.solution = result.path;
      this.solutionIndex = 0;
      this.solutionPaused = false;
      this.updateHud();
      this.updateSolutionButton();
      this.scheduleSolutionStep();
    });
  }

  private scheduleSolutionStep() {
    this.solutionTimer?.remove();
    this.solutionTimer = this.time.delayedCall(SOLUTION_STEP_MS, () => this.solutionStep(true));
  }

  private solutionStep(auto: boolean) {
    if (!this.solution || this.finished) return;
    const [dx, dy] = DIRECTIONS[this.solution[this.solutionIndex]];
    this.solutionIndex++;
    const done = this.solutionIndex >= this.solution.length;
    this.tryMove(dx, dy);
    if (this.finished) return;
    if (done) {
      this.stopSolution();
    } else {
      this.updateSolutionButton();
      if (auto && !this.solutionPaused) this.scheduleSolutionStep();
    }
  }

  private toggleSolutionPause() {
    if (!this.solution) return;
    this.solutionPaused = !this.solutionPaused;
    if (this.solutionPaused) {
      this.solutionTimer?.remove();
      this.solutionTimer = null;
    } else {
      this.scheduleSolutionStep();
    }
    this.updateSolutionButton();
  }

  private stopSolution() {
    this.solutionTimer?.remove();
    this.solutionTimer = null;
    this.solution = null;
    this.solutionPaused = false;
    this.solutionButton.setText(this.sys.game.device.input.touch ? "Oplossing" : "Oplossing (H)");
  }

  private nextLevel() {
    if (this.levelIndex + 1 >= LEVELS.length) {
      this.scene.start("GameOverScene", { score: this.scoreAfterLevel, won: true, levelIndex: this.levelIndex });
      return;
    }
    this.scene.restart({ levelIndex: this.levelIndex + 1, totalScore: this.scoreAfterLevel });
  }
}

const key = (x: number, y: number) => `${x},${y}`;
