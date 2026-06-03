import Phaser from 'phaser';
import { Howl } from 'howler';
import WebFont from 'webfontloader';

// --- Audio ---
const sfxClick = new Howl({ src: ['sfx/click.wav'], volume: 0.5 });
const sfxPlace = new Howl({ src: ['sfx/place.ogg'], volume: 0.7 });

// --- Shape definitions ---
interface ShapeDef {
  name: string;
  pieceKey: string;
  slotKey: string;
}

const SHAPES: ShapeDef[] = [
  { name: 'circle', pieceKey: 'circle', slotKey: 'slot-circle' },
  { name: 'square', pieceKey: 'square', slotKey: 'slot-square' },
  { name: 'triangle', pieceKey: 'triangle', slotKey: 'slot-triangle' },
  { name: 'star', pieceKey: 'star', slotKey: 'slot-star' },
  { name: 'diamond', pieceKey: 'diamond', slotKey: 'slot-diamond' },
  { name: 'hexagon', pieceKey: 'hexagon', slotKey: 'slot-hexagon' },
];

// Level configs: how many shapes per level
const LEVEL_CONFIGS = [3, 4, 4, 5, 5, 6, 6];

// ===================== TITLE SCENE =====================
class TitleScene extends Phaser.Scene {
  private startBtn!: Phaser.GameObjects.Text;

  constructor() { super('TitleScene'); }

  preload() {
    this.load.image('circle', 'sprites/circle.png');
    this.load.image('square', 'sprites/square.png');
    this.load.image('triangle', 'sprites/triangle.png');
    this.load.image('star', 'sprites/star.png');
    this.load.image('diamond', 'sprites/diamond.png');
    this.load.image('hexagon', 'sprites/hexagon.png');
    this.load.image('slot-circle', 'sprites/slot-circle.png');
    this.load.image('slot-square', 'sprites/slot-square.png');
    this.load.image('slot-triangle', 'sprites/slot-triangle.png');
    this.load.image('slot-star', 'sprites/slot-star.png');
    this.load.image('slot-diamond', 'sprites/slot-diamond.png');
    this.load.image('slot-hexagon', 'sprites/slot-hexagon.png');
  }

  create() {
    const { width, height } = this.scale;

    // Background gradient effect
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x1a1a2e, 0x1a1a2e, 0x16213e, 0x16213e, 1);
    bg.fillRect(0, 0, width, height);

    // Floating background shapes
    const shapeKeys = ['circle', 'square', 'triangle', 'star', 'diamond', 'hexagon'];
    for (let i = 0; i < 12; i++) {
      const key = shapeKeys[i % shapeKeys.length];
      const img = this.add.image(
        Phaser.Math.Between(50, width - 50),
        Phaser.Math.Between(50, height - 50),
        key
      ).setAlpha(0.15).setScale(Phaser.Math.FloatBetween(0.5, 1.2));

      // Float animation
      this.tweens.add({
        targets: img,
        y: img.y + Phaser.Math.Between(-40, 40),
        angle: img.angle + Phaser.Math.Between(-20, 20),
        duration: Phaser.Math.Between(3000, 6000),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Title
    this.add.text(width / 2, height * 0.22, '🧩 ŞEKİL BULMACASI', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '28px',
      color: '#f8b500',
      stroke: '#000',
      strokeThickness: 6,
      align: 'center',
    }).setOrigin(0.5);

    this.add.text(width / 2, height * 0.32, 'Sürükle & Bırak', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '14px',
      color: '#88ccff',
      stroke: '#000',
      strokeThickness: 3,
    }).setOrigin(0.5);

    // High score
    const bestScore = parseInt(localStorage.getItem('puzzle_best') || '0', 10);
    this.add.text(width / 2, height * 0.42, `En İyi Skor: ${bestScore}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '11px',
      color: '#aaa',
    }).setOrigin(0.5);

    // Start button
    this.startBtn = this.add.text(width / 2, height * 0.58, '▶ BAŞLA', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '20px',
      color: '#fff',
      backgroundColor: '#4CAF50',
      padding: { x: 24, y: 16 },
      stroke: '#000',
      strokeThickness: 4,
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    this.startBtn.on('pointerover', () => {
      this.startBtn.setStyle({ backgroundColor: '#66BB6A' });
      sfxClick.play();
    });
    this.startBtn.on('pointerout', () => {
      this.startBtn.setStyle({ backgroundColor: '#4CAF50' });
    });
    this.startBtn.on('pointerdown', () => {
      sfxClick.play();
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.time.delayedCall(300, () => {
        this.scene.start('GameScene');
      });
    });

    // Button pulse animation
    this.tweens.add({
      targets: this.startBtn,
      scaleX: 1.05, scaleY: 1.05,
      duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
    });

    // Instructions
    this.add.text(width / 2, height * 0.75, 'Şekilleri doğru yerlere sürükle!', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '10px',
      color: '#888',
      wordWrap: { width: width * 0.8 },
      align: 'center',
    }).setOrigin(0.5);

    this.cameras.main.fadeIn(500, 0, 0, 0);
  }
}

// ===================== GAME SCENE =====================
class GameScene extends Phaser.Scene {
  private level: number = 1;
  private score: number = 0;
  private moves: number = 0;
  private matched: number = 0;
  private totalShapes: number = 0;
  private levelShapes: ShapeDef[] = [];
  private pieces: Phaser.GameObjects.Image[] = [];
  private slots: Phaser.GameObjects.Image[] = [];
  private matchedSlots: Set<number> = new Set();
  private draggingPiece: Phaser.GameObjects.Image | null = null;
  private dragOffsetX: number = 0;
  private dragOffsetY: number = 0;
  private originalPositions: Map<Phaser.GameObjects.Image, { x: number; y: number }> = new Map();
  private scoreText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private movesText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private timerEvent!: Phaser.Time.TimerEvent;
  private timeLeft: number = 60;
  private gameEnded: boolean = false;

  constructor() { super('GameScene'); }

  init() {
    this.level = 1;
    this.score = 0;
    this.gameEnded = false;
  }

  create() {
    const { width, height } = this.scale;

    // Background
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x0f0f23, 0x0f0f23, 0x1a1a3e, 0x1a1a3e, 1);
    bg.fillRect(0, 0, width, height);

    // HUD bar at top
    const hudBg = this.add.graphics();
    hudBg.fillStyle(0x000000, 0.6);
    hudBg.fillRoundedRect(10, 10, width - 20, 50, 12);

    this.levelText = this.add.text(25, 22, `SEVİYE: ${this.level}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '12px',
      color: '#f8b500',
    });

    this.scoreText = this.add.text(width / 2, 22, `SKOR: ${this.score}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '12px',
      color: '#4CAF50',
    }).setOrigin(0.5, 0);

    this.movesText = this.add.text(width - 140, 22, `HAMLE: 0`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '12px',
      color: '#88ccff',
    });

    this.timerText = this.add.text(width / 2, height - 25, `⏱ ${this.timeLeft}s`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '14px',
      color: '#ff6b6b',
    }).setOrigin(0.5);

    this.setupLevel();

    // Input events
    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerup', this.onPointerUp, this);

    this.cameras.main.fadeIn(400, 0, 0, 0);
  }

  private setupLevel() {
    // Clear previous level objects
    this.pieces.forEach(p => p.destroy());
    this.slots.forEach(s => s.destroy());
    this.pieces = [];
    this.slots = [];
    this.matchedSlots.clear();
    this.matched = 0;

    const configIdx = Math.min(this.level - 1, LEVEL_CONFIGS.length - 1);
    const numShapes = LEVEL_CONFIGS[configIdx];

    // Pick random shapes for this level
    const shuffled = [...SHAPES].sort(() => Math.random() - 0.5);
    this.levelShapes = shuffled.slice(0, numShapes);
    this.totalShapes = numShapes;

    const { width, height } = this.scale;
    const slotAreaY = height * 0.32;
    const slotSpacing = Math.min(100, (width - 100) / numShapes);
    const startX = (width - (numShapes - 1) * slotSpacing) / 2;

    // Create slots (targets)
    for (let i = 0; i < numShapes; i++) {
      const shape = this.levelShapes[i];
      const slot = this.add.image(startX + i * slotSpacing, slotAreaY, shape.slotKey)
        .setInteractive()
        .setData('shapeName', shape.name)
        .setData('slotIndex', i);

      // Slot hover glow
      slot.on('pointerover', () => {
        if (!this.matchedSlots.has(i) && this.draggingPiece) {
          this.tweens.add({ targets: slot, scale: 1.15, duration: 150 });
        }
      });
      slot.on('pointerout', () => {
        if (!this.matchedSlots.has(i)) {
          this.tweens.add({ targets: slot, scale: 1.0, duration: 150 });
        }
      });

      this.slots.push(slot);

      // Slot appear animation
      slot.setAlpha(0).setScale(0);
      this.tweens.add({
        targets: slot,
        alpha: 1, scale: 1,
        duration: 400,
        delay: i * 80,
        ease: 'Back.easeOut',
      });
    }

    // Create draggable pieces (scattered below)
    const pieceAreaY = height * 0.65;
    const pieceSpacing = Math.min(110, (width - 80) / numShapes);
    const pieceStartX = (width - (numShapes - 1) * pieceSpacing) / 2;

    // Shuffle pieces so they don't match slot positions
    const pieceOrder = [...Array(numShapes).keys()].sort(() => Math.random() - 0.5);

    for (let i = 0; i < numShapes; i++) {
      const shapeIdx = pieceOrder[i];
      const shape = this.levelShapes[shapeIdx];

      // Random offset for natural scatter
      const offsetX = Phaser.Math.Between(-30, 30);
      const offsetY = Phaser.Math.Between(-20, 20);

      const piece = this.add.image(
        pieceStartX + i * pieceSpacing + offsetX,
        pieceAreaY + offsetY,
        shape.pieceKey
      ).setInteractive({ useHandCursor: true })
        .setData('shapeName', shape.name)
        .setData('originalIndex', shapeIdx);

      this.originalPositions.set(piece, { x: piece.x, y: piece.y });
      this.pieces.push(piece);

      // Piece appear animation
      piece.setAlpha(0).setScale(0);
      this.tweens.add({
        targets: piece,
        alpha: 1, scale: 1,
        duration: 400,
        delay: 400 + i * 80,
        ease: 'Elastic.easeOut',
      });
    }

    // Reset and start timer
    this.timeLeft = Math.max(30, 60 - (this.level - 1) * 5);
    if (this.timerEvent) this.timerEvent.remove();
    this.timerEvent = this.time.addEvent({
      delay: 1000,
      callback: () => {
        if (!this.gameEnded) {
          this.timeLeft--;
          this.timerText.setText(`⏱ ${this.timeLeft}s`);
          if (this.timeLeft <= 10) {
            this.timerText.setColor('#ff3333');
            this.tweens.add({
              targets: this.timerText,
              scaleX: 1.2, scaleY: 1.2,
              duration: 200, yoyo: true,
            });
          } else {
            this.timerText.setColor('#ff6b6b');
          }
          if (this.timeLeft <= 0) {
            this.endGame(false);
          }
        }
      },
      loop: true,
    });

    this.movesText.setText(`HAMLE: ${this.moves}`);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer) {
    if (this.gameEnded) return;

    for (const piece of this.pieces) {
      if (piece.active && piece.getBounds().contains(pointer.x, pointer.y)) {
        this.draggingPiece = piece;
        this.dragOffsetX = piece.x - pointer.x;
        this.dragOffsetY = piece.y - pointer.y;

        // Bring to top
        this.children.bringToTop(piece);

        // Scale up feedback
        this.tweens.add({
          targets: piece,
          scale: 1.2,
          duration: 100,
          ease: 'Back.easeOut',
        });

        sfxClick.play();
        break;
      }
    }
  }

  private onPointerMove(pointer: Phaser.Input.Pointer) {
    if (this.draggingPiece) {
      this.draggingPiece.x = pointer.x + this.dragOffsetX;
      this.draggingPiece.y = pointer.y + this.dragOffsetY;
    }
  }

  private onPointerUp(_pointer: Phaser.Input.Pointer) {
    if (!this.draggingPiece || this.gameEnded) return;

    const piece = this.draggingPiece;
    const pieceShape = piece.getData('shapeName');

    // Scale back
    this.tweens.add({
      targets: piece,
      scale: 1.0,
      duration: 100,
    });

    let matched = false;

    // Check if dropped on correct slot
    for (let i = 0; i < this.slots.length; i++) {
      if (this.matchedSlots.has(i)) continue;

      const slot = this.slots[i];
      const dist = Phaser.Math.Distance.Between(piece.x, piece.y, slot.x, slot.y);

      if (dist < 60 && slot.getData('shapeName') === pieceShape) {
        // Correct match!
        matched = true;
        this.matchedSlots.add(i);
        this.matched++;
        this.moves++;

        // Snap to slot
        this.tweens.add({
          targets: piece,
          x: slot.x,
          y: slot.y,
          scale: 0.9,
          duration: 200,
          ease: 'Back.easeOut',
          onComplete: () => {
            piece.disableInteractive();
            piece.setAlpha(0.7);
          },
        });

        // Slot success flash
        this.tweens.add({
          targets: slot,
          alpha: 0.5, scale: 1.2,
          duration: 150, yoyo: true, repeat: 1,
        });

        // Score calculation
        const timeBonus = Math.floor(this.timeLeft * 2);
        const moveBonus = Math.max(0, (this.totalShapes * 10) - this.moves * 2);
        const points = 100 + timeBonus + moveBonus;
        this.score += points;

        // Update UI
        this.scoreText.setText(`SKOR: ${this.score}`);
        this.movesText.setText(`HAMLE: ${this.moves}`);

        // Score popup
        this.showPopup(`+${points}`, slot.x, slot.y - 40, '#4CAF50');

        // Particles burst
        this.spawnParticles(slot.x, slot.y, 0x4CAF50, 12);

        // Screen shake small
        this.cameras.main.shake(100, 0.005);

        sfxPlace.play();

        // Check level complete
        if (this.matched >= this.totalShapes) {
          this.time.delayedCall(500, () => this.levelComplete());
        }
        break;
      }
    }

    if (!matched) {
      // Wrong placement or empty area - return to original position
      this.moves++;
      this.movesText.setText(`HAMLE: ${this.moves}`);

      const origPos = this.originalPositions.get(piece)!;
      this.tweens.add({
        targets: piece,
        x: origPos.x,
        y: origPos.y,
        duration: 300,
        ease: 'Elastic.easeOut',
      });

      // Small shake for wrong placement
      this.tweens.add({
        targets: piece,
        rotation: 0.1,
        duration: 50, yoyo: true, repeat: 3,
        onComplete: () => piece.setRotation(0),
      });
    }

    this.draggingPiece = null;
  }

  private showPopup(text: string, x: number, y: number, color: string) {
    const popup = this.add.text(x, y, text, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '14px',
      color: color,
      stroke: '#000',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.tweens.add({
      targets: popup,
      y: y - 40,
      alpha: 0,
      duration: 800,
      ease: 'Cubic.easeOut',
      onComplete: () => popup.destroy(),
    });
  }

  private spawnParticles(x: number, y: number, color: number, count: number) {
    for (let i = 0; i < count; i++) {
      const p = this.add.circle(x, y, Phaser.Math.Between(3, 7), color);
      const angle = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.3, 0.3);
      const speed = Phaser.Math.Between(60, 150);

      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * speed,
        y: y + Math.sin(angle) * speed,
        alpha: 0,
        scale: 0,
        duration: Phaser.Math.Between(400, 700),
        ease: 'Cubic.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  private levelComplete() {
    if (this.gameEnded) return;

    // Bonus for completing
    const levelBonus = this.level * 50 + this.timeLeft * 5;
    this.score += levelBonus;
    this.showPopup(`+${levelBonus} BONUS!`, this.scale.width / 2, this.scale.height / 2, '#f8b500');

    // Show level complete overlay
    const { width, height } = this.scale;
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.6);

    const completeText = this.add.text(width / 2, height / 2 - 30, `✨ SEVİYE ${this.level} TAMAM! ✨`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '16px',
      color: '#f8b500',
      stroke: '#000',
      strokeThickness: 4,
      align: 'center',
    }).setOrigin(0.5);

    const nextBtn = this.add.text(width / 2, height / 2 + 30, 'SONRAKİ →', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '16px',
      color: '#fff',
      backgroundColor: '#4CAF50',
      padding: { x: 20, y: 12 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    nextBtn.on('pointerover', () => nextBtn.setScale(1.08));
    nextBtn.on('pointerout', () => nextBtn.setScale(1));
    nextBtn.on('pointerdown', () => {
      sfxClick.play();
      overlay.destroy();
      completeText.destroy();
      nextBtn.destroy();
      this.level++;
      this.levelText.setText(`SEVİYE: ${this.level}`);
      this.setupLevel();
    });

    // Celebration particles
    for (let i = 0; i < 3; i++) {
      this.time.delayedCall(i * 200, () => {
        this.spawnParticles(
          Phaser.Math.Between(width * 0.2, width * 0.8),
          Phaser.Math.Between(height * 0.3, height * 0.7),
          [0xf8b500, 0x4CAF50, 0xff6b6b, 0x88ccff][i % 4],
          20
        );
      });
    }

    sfxPlace.play();
  }

  private endGame(won: boolean) {
    this.gameEnded = true;
    if (this.timerEvent) this.timerEvent.remove();

    // Save high score
    const bestScore = parseInt(localStorage.getItem('puzzle_best') || '0', 10);
    if (this.score > bestScore) {
      localStorage.setItem('puzzle_best', this.score.toString());
    }

    const { width, height } = this.scale;

    // Overlay
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.75);

    const title = won ? '🎉 TEBRİKLER!' : '⏰ SÜRE DOLDU!';
    const titleColor = won ? '#4CAF50' : '#ff6b6b';

    this.add.text(width / 2, height / 2 - 60, title, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '20px',
      color: titleColor,
      stroke: '#000',
      strokeThickness: 5,
    }).setOrigin(0.5);

    this.add.text(width / 2, height / 2 - 15, `Skor: ${this.score}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '14px',
      color: '#fff',
    }).setOrigin(0.5);

    this.add.text(width / 2, height / 2 + 15, `Seviye: ${this.level}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '12px',
      color: '#aaa',
    }).setOrigin(0.5);

    const isNewBest = this.score >= bestScore && this.score > 0;
    if (isNewBest) {
      const newBestText = this.add.text(width / 2, height / 2 + 45, '🏆 YENİ REKOR!', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '12px',
        color: '#f8b500',
      }).setOrigin(0.5);
      this.tweens.add({
        targets: newBestText,
        scaleX: 1.15, scaleY: 1.15,
        duration: 400, yoyo: true, repeat: -1,
      });
    }

    const restartY = isNewBest ? height / 2 + 85 : height / 2 + 60;
    const restartBtn = this.add.text(width / 2, restartY, '🔄 TEKRAR OYNA', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '14px',
      color: '#fff',
      backgroundColor: '#2196F3',
      padding: { x: 18, y: 12 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    restartBtn.on('pointerover', () => restartBtn.setScale(1.08));
    restartBtn.on('pointerout', () => restartBtn.setScale(1));
    restartBtn.on('pointerdown', () => {
      sfxClick.play();
      this.scene.restart();
    });

    const menuBtn = this.add.text(width / 2, restartY + 45, '🏠 MENÜ', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '12px',
      color: '#fff',
      backgroundColor: '#666',
      padding: { x: 14, y: 10 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    menuBtn.on('pointerover', () => menuBtn.setScale(1.08));
    menuBtn.on('pointerout', () => menuBtn.setScale(1));
    menuBtn.on('pointerdown', () => {
      sfxClick.play();
      this.scene.start('TitleScene');
    });
  }
}

// ===================== GAME CONFIG =====================
WebFont.load({
  google: { families: ['Press Start 2P'] },
  active: () => {
    new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game',
      backgroundColor: '#0f0f23',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [TitleScene, GameScene],
    });
  },
});
