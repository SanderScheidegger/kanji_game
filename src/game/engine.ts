import { canonicalAnswer, type Entry } from "./deck";
import { sfx, vibrate } from "./audio";
import { music } from "./music";

/* ------------------------------------------------------------------ */
/*  Public types                                                       */
/* ------------------------------------------------------------------ */

export type Phase = "menu" | "playing" | "paused" | "over";
export type TypedState = "empty" | "match" | "ready" | "miss" | "error";
export type Tone = "cyan" | "lime" | "magenta" | "red" | "gold";

export const MAX_LIVES = 5;
export const KILLS_PER_LEVEL = 8;
export const INITIAL_POWER_CHARGES = 1;
export const DEFAULT_MAX_POWER_CHARGES = 2;
export const KILLS_PER_POWER_CHARGE = 10;

export interface GameConfig {
  initialSpeed: number;
  acceleration: number;
  /** Extensible cap for future coin-shop upgrades (defaults to 2). */
  maxPowerCharges?: number;
}

export interface RunSummary {
  score: number;
  kills: number;
  bestCombo: number;
  wrong: number;
  lost: number;
  level: number;
  seconds: number;
  accuracy: number;
  missed: Entry[];
}

export interface ToastInfo {
  id: number;
  key: string;
  vars?: Record<string, string | number>;
  tone: Tone;
}

export interface CorrectionInfo {
  id: number;
  kanji: string;
  text: string;
}

export interface HudSnapshot {
  phase: Phase;
  score: number;
  best: number;
  newRecord: boolean;
  lives: number;
  combo: number;
  level: number;
  levelProgress: number;
  kills: number;
  wrong: number;
  typed: string;
  typedState: TypedState;
  powerCharges: number;
  maxPowerCharges: number;
  powerProgress: number;
  toast: ToastInfo | null;
  correction: CorrectionInfo | null;
  muted: boolean;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  shakeEl: HTMLElement | null;
  best: number;
  onChange: (snapshot: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
}

/* ------------------------------------------------------------------ */
/*  Internals                                                          */
/* ------------------------------------------------------------------ */

const UI_FONT = 'ui-monospace, "SF Mono", Consolas, "Courier New", monospace';
const KANJI_FONT =
  '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Yu Gothic", "Noto Sans CJK JP", "Noto Sans JP", "Meiryo", "MS Gothic", "Microsoft YaHei", "PingFang SC", "WenQuanYi Zen Hei", sans-serif';

const CYAN = "#00f5ff";
const LIME = "#b8ff32";
const MAGENTA = "#ff3bd4";
const RED = "#ff4a73";
const GOLD = "#ffd23f";
const COLORS = [CYAN, LIME, MAGENTA];
const TAU = Math.PI * 2;
const MAX_PARTICLES = 320;
const AMBIENT_GLYPHS = Array.from("水火山日月木金土人大小中上下口目手足川雨花犬猫学");

interface Sprite {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  textW: number;
  dpr: number;
}

interface Enemy {
  entry: Entry;
  x: number;
  baseX: number;
  y: number;
  fontPx: number;
  w: number;
  speed: number;
  color: string;
  golden: boolean;
  age: number;
  swayPhase: number;
  swayAmp: number;
  swayFreq: number;
  locked: boolean;
  fuse: number;
  sprite: Sprite;
}

interface Ambient {
  x: number;
  y: number;
  speed: number;
  alpha: number;
  sprite: Sprite;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: 0 | 1;
}

interface Ring {
  x: number;
  y: number;
  maxR: number;
  life: number;
  max: number;
  color: string;
  width: number;
}

interface Laser {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  life: number;
  max: number;
  color: string;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  life: number;
  max: number;
  color: string;
  size: number;
}

interface Ghost {
  sprite: Sprite;
  x: number;
  y: number;
  life: number;
  max: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function pillPath(g: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  const r = h / 2;
  const hw = Math.max(0, w / 2 - r);
  g.beginPath();
  g.moveTo(cx - hw, cy - r);
  g.lineTo(cx + hw, cy - r);
  g.arc(cx + hw, cy, r, -Math.PI / 2, Math.PI / 2);
  g.lineTo(cx - hw, cy + r);
  g.arc(cx - hw, cy, r, Math.PI / 2, Math.PI * 1.5);
  g.closePath();
}

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/* ------------------------------------------------------------------ */
/*  Engine                                                             */
/* ------------------------------------------------------------------ */

export class KanjiEngine {
  phase: Phase = "menu";

  private readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D;
  private readonly shakeEl: HTMLElement | null;
  private readonly onChange: (s: HudSnapshot) => void;
  private readonly onGameOver: (s: RunSummary) => void;
  private readonly measure: CanvasRenderingContext2D;

  private W = 0;
  private H = 0;
  private dpr = 1;
  private dprCap = 2;
  private raf = 0;
  private last = 0;
  private time = 0;
  private timeScale = 1;
  private slowTimer = 0;
  private realDt = 1 / 60;
  private destroyed = false;

  private bg: HTMLCanvasElement | null = null;
  private shieldGradient: CanvasGradient | null = null;
  private dangerGradient: CanvasGradient | null = null;
  private shipSprite: HTMLCanvasElement | null = null;
  private stars: { x: number; y: number }[][] = [[], [], []];
  private sprites = new Map<string, Sprite>();
  private dots = new Map<string, HTMLCanvasElement>();

  private deck: Entry[] = [];
  private bag: Entry[] = [];
  private enemies: Enemy[] = [];
  private ambient: Ambient[] = [];
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private lasers: Laser[] = [];
  private floaters: Floater[] = [];
  private ghosts: Ghost[] = [];

  private typed = "";
  private typedState: TypedState = "empty";
  private fireTimer = 0;
  private errorTimer = 0;
  private aim: Enemy | null = null;

  private score = 0;
  private best = 0;
  private lives = MAX_LIVES;
  private combo = 0;
  private bestCombo = 0;
  private kills = 0;
  private wrong = 0;
  private lost = 0;
  private level = 1;
  private runTime = 0;
  private spawnTimer = 0;
  private spawned = 0;
  private recordAnnounced = false;
  private missed = new Map<string, Entry>();

  private initialSpeed = 1.0;
  private acceleration = 0.08;
  private powerCharges = INITIAL_POWER_CHARGES;
  private maxPowerCharges = DEFAULT_MAX_POWER_CHARGES;
  private powerKillProgress = 0;

  private toast: ToastInfo | null = null;
  private toastId = 0;
  private toastQueue: { delay: number; key: string; vars?: Record<string, string | number>; tone: Tone }[] = [];
  private correction: CorrectionInfo | null = null;
  private correctionId = 0;

  private dying = false;
  private dyingTimer = 0;
  private dyingEnd = 1.3;
  private overLock = 0;
  private resumeGuard = 0;

  private trauma = 0;
  private shaking = false;
  private flashA = 0;
  private flashColor = RED;
  private lineFlash = 0;
  private shipAngle = 0;
  private shipRecoil = 0;
  private muzzle = 0;
  private ambientTimer = 0;
  private gridPhase = 0;
  private readonly reducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  private perfAcc = 0;
  private perfFrames = 0;
  private perfBad = 0;

  constructor(options: EngineOptions) {
    this.canvas = options.canvas;
    this.shakeEl = options.shakeEl;
    this.best = options.best;
    this.onChange = options.onChange;
    this.onGameOver = options.onGameOver;

    const ctx = this.canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D indisponível");
    this.g = ctx;
    const scratch = document.createElement("canvas").getContext("2d");
    if (!scratch) throw new Error("Canvas 2D indisponível");
    this.measure = scratch;

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("blur", this.onAutoPause);
    document.addEventListener("visibilitychange", this.onVisibility);

    this.seedAmbient();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /* ---------------------------- lifecycle ---------------------------- */

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("blur", this.onAutoPause);
    document.removeEventListener("visibilitychange", this.onVisibility);
    if (this.shakeEl) this.shakeEl.style.transform = "";
  }

  setBest(value: number) {
    if (value > this.best) this.best = value;
    this.emit();
  }

  setMuted(value: boolean) {
    sfx.setMuted(value);
    this.emit();
  }

  resize(w: number, h: number) {
    const oldW = this.W;
    const oldH = this.H;
    this.W = Math.max(1, Math.floor(w));
    this.H = Math.max(1, Math.floor(h));
    this.dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);
    this.canvas.width = Math.max(1, Math.ceil(this.W * this.dpr));
    this.canvas.height = Math.max(1, Math.ceil(this.H * this.dpr));
    this.sprites.clear();
    this.shipSprite = null;
    this.buildBackground();
    this.buildStars();

    if (oldW > 1 && oldH > 1) {
      const sx = this.W / oldW;
      const sy = this.H / oldH;
      for (const e of this.enemies) {
        e.baseX *= sx;
        e.x *= sx;
        e.y *= sy;
      }
      for (const a of this.ambient) {
        a.x *= sx;
        a.y *= sy;
      }
    }
    if (this.phase === "menu" && !this.ambient.length) this.seedAmbient();
    this.render();
  }

  /* ---------------------------- game flow ---------------------------- */

  setConfig(config: Partial<GameConfig>) {
    if (typeof config.initialSpeed === "number" && Number.isFinite(config.initialSpeed)) {
      this.initialSpeed = clamp(config.initialSpeed, 0.4, 2.5);
    }
    if (typeof config.acceleration === "number" && Number.isFinite(config.acceleration)) {
      this.acceleration = clamp(config.acceleration, 0, 0.3);
    }
    if (typeof config.maxPowerCharges === "number" && Number.isFinite(config.maxPowerCharges)) {
      this.maxPowerCharges = Math.max(1, Math.floor(config.maxPowerCharges));
      if (this.powerCharges > this.maxPowerCharges) this.powerCharges = this.maxPowerCharges;
    }
  }

  startGame(deck: Entry[], config?: Partial<GameConfig>) {
    if (!deck.length) return;
    if (config) this.setConfig(config);
    this.deck = deck;
    this.resetRun();
    this.phase = "playing";
    sfx.start();
    this.emit();
  }

  restart() {
    this.startGame(this.deck);
  }

  pause() {
    if (this.phase !== "playing" || this.dying) return;
    this.phase = "paused";
    sfx.pause();
    this.emit();
  }

  resume() {
    if (this.phase !== "paused") return;
    this.phase = "playing";
    this.resumeGuard = 0.18;
    this.last = performance.now();
    sfx.resume();
    this.emit();
  }

  toMenu() {
    this.phase = "menu";
    this.resetRun();
    this.seedAmbient();
    this.emit();
  }

  private resetRun() {
    this.bag = [];
    this.enemies = [];
    this.particles = [];
    this.rings = [];
    this.lasers = [];
    this.floaters = [];
    this.ghosts = [];
    this.typed = "";
    this.typedState = "empty";
    this.fireTimer = 0;
    this.errorTimer = 0;
    this.aim = null;
    this.score = 0;
    this.lives = MAX_LIVES;
    this.combo = 0;
    this.bestCombo = 0;
    this.kills = 0;
    this.wrong = 0;
    this.lost = 0;
    this.level = 1;
    this.runTime = 0;
    this.spawnTimer = 0.25;
    this.spawned = 0;
    this.recordAnnounced = false;
    this.missed = new Map();
    this.powerCharges = Math.min(INITIAL_POWER_CHARGES, this.maxPowerCharges);
    this.powerKillProgress = 0;
    this.toast = null;
    this.toastQueue = [];
    this.correction = null;
    this.dying = false;
    this.dyingTimer = 0;
    this.overLock = 0;
    this.resumeGuard = 0;
    this.trauma = 0;
    this.flashA = 0;
    this.lineFlash = 0;
    this.shipAngle = 0;
    this.shipRecoil = 0;
    this.muzzle = 0;
    this.timeScale = 1;
    this.slowTimer = 0;
    this.ambient = [];
    if (this.shakeEl) this.shakeEl.style.transform = "";
    this.shaking = false;
  }

  /* ------------------------------ input ------------------------------ */

  private get canType() {
    return this.phase === "playing" && !this.dying && this.resumeGuard <= 0;
  }

  typeChar(ch: string) {
    if (!this.canType) return;
    if (ch === " " && !this.typed) return;
    if (this.typed.length >= 42) return;
    this.typed += ch;
    this.errorTimer = 0;
    sfx.key();
    this.evaluateTyped(true);
    this.emit();
  }

  backspace() {
    if (!this.canType || !this.typed) return;
    this.typed = this.typed.slice(0, -1);
    this.errorTimer = 0;
    sfx.back();
    this.evaluateTyped(false);
    this.emit();
  }

  clearTyped() {
    if (!this.canType) return;
    const hadInput = this.typed.length > 0 || this.errorTimer > 0 || this.fireTimer > 0;
    this.typed = "";
    this.fireTimer = 0;
    this.errorTimer = 0;
    if (hadInput) sfx.back();
    this.evaluateTyped(false);
    this.emit();
  }

  useSuperpower() {
    if (!this.canType) return;
    if (this.powerCharges <= 0) {
      sfx.powerEmpty();
      return;
    }
    const targets = this.enemies.filter((e) => e.fuse <= 0);
    if (!targets.length) {
      sfx.powerEmpty();
      return;
    }

    this.powerCharges -= 1;
    this.typed = "";
    this.fireTimer = 0;
    this.errorTimer = 0;
    this.aim = null;
    this.enemies = [];

    const nose = this.nose();
    this.shipRecoil = 14;
    this.muzzle = 1.4;
    this.trauma = Math.min(1, this.trauma + 0.65);
    this.flashColor = CYAN;
    this.flashA = 0.65;
    this.slowTimer = 0.28;

    const maxR = Math.max(this.W, this.H) * 1.1;
    this.rings.push({ x: this.W / 2, y: this.shipY, maxR, life: 0.75, max: 0.75, color: CYAN, width: 7 });
    this.rings.push({ x: this.W / 2, y: this.shipY, maxR: maxR * 0.75, life: 0.55, max: 0.55, color: GOLD, width: 4.5 });
    this.rings.push({ x: this.W / 2, y: this.shipY, maxR: maxR * 0.5, life: 0.42, max: 0.42, color: MAGENTA, width: 3.5 });

    let goldenHit = false;
    for (const enemy of targets) {
      this.kills += 1;
      let points = 100;
      if (enemy.golden) {
        points *= 3;
        goldenHit = true;
      }
      this.score += points;

      const color = enemy.golden ? GOLD : enemy.color;
      this.lasers.push({ x0: nose.x, y0: nose.y, x1: enemy.x, y1: enemy.y, life: 0.28, max: 0.28, color });
      this.burst(enemy.x, enemy.y, color, 1.35, true);
      this.ghosts.push({ sprite: enemy.sprite, x: enemy.x, y: enemy.y, life: 0.4, max: 0.4 });
      this.floaters.push({
        x: enemy.x,
        y: enemy.y - enemy.fontPx * 0.4,
        text: `+${points}`,
        life: 1.0,
        max: 1.0,
        color: enemy.golden ? GOLD : CYAN,
        size: 20
      });
    }

    if (goldenHit && this.lives < MAX_LIVES) {
      this.lives += 1;
    }

    sfx.superpower();
    vibrate([30, 20, 60]);
    this.showToast("toast.superpowerUsed", "cyan", { count: targets.length });

    if (!this.recordAnnounced && this.best > 0 && this.score > this.best) {
      this.recordAnnounced = true;
      this.queueToast("toast.newRecord", "gold", 0.35);
      sfx.record();
    }

    const level = 1 + Math.floor(this.kills / KILLS_PER_LEVEL);
    if (level > this.level) {
      this.level = level;
      this.queueToast("toast.levelUp", "cyan", 0.55, { level });
      sfx.levelUp();
      this.rings.push({ x: this.W / 2, y: this.lineY, maxR: this.W * 0.9, life: 0.7, max: 0.7, color: CYAN, width: 3 });
    }

    this.evaluateTyped(false);
    this.emit();
  }

  submit(manual = true) {
    if (!this.canType) return;
    const answer = canonicalAnswer(this.typed);
    if (!answer) return;
    const target = this.lowestMatching(answer);
    if (target) {
      this.fire(target, answer.length);
    } else if (manual) {
      this.reject();
    }
  }

  private lowestMatching(answer: string): Enemy | null {
    let target: Enemy | null = null;
    for (const e of this.enemies) {
      if (e.fuse > 0 || !e.entry.answers.includes(answer)) continue;
      if (!target || e.y > target.y) target = e;
    }
    return target;
  }

  private reject() {
    this.wrong += 1;
    this.errorTimer = 0.4;
    this.fireTimer = 0;
    this.typedState = "error";
    this.trauma = Math.min(1, this.trauma + 0.2);
    sfx.error();
    vibrate(25);
    this.emit();
  }

  private evaluateTyped(allowFire: boolean) {
    const answer = canonicalAnswer(this.typed);
    let exact: Enemy | null = null;
    let longer = false;
    let aim: Enemy | null = null;
    let anyLocked = false;

    for (const e of this.enemies) {
      e.locked = false;
      if (!answer || e.fuse > 0) continue;
      let isExact = false;
      let isPrefix = false;
      for (const candidate of e.entry.answers) {
        if (candidate === answer) isExact = true;
        else if (candidate.startsWith(answer)) isPrefix = true;
      }
      if (isExact || isPrefix) {
        e.locked = true;
        anyLocked = true;
        if (!aim || (isExact && !exact) || e.y > aim.y) aim = e;
      }
      if (isExact && (!exact || e.y > exact.y)) exact = e;
      if (isPrefix) longer = true;
    }
    this.aim = exact ?? aim;

    if (exact) {
      if (allowFire && !longer) {
        this.fire(exact, answer.length);
        return;
      }
      this.fireTimer = allowFire ? 0.55 : this.fireTimer > 0 ? this.fireTimer : 0.55;
    } else {
      this.fireTimer = 0;
    }

    if (this.errorTimer > 0) this.typedState = "error";
    else if (!this.typed) this.typedState = "empty";
    else if (exact) this.typedState = "ready";
    else if (anyLocked || !answer) this.typedState = "match";
    else this.typedState = "miss";
  }

  private onKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;

    if (this.phase === "playing") {
      if (this.dying) {
        if (key === "Escape" || key === "Enter" || key === " " || key === "Tab") event.preventDefault();
        if (key === "Enter" && !event.repeat && this.dyingTimer > 0.6) this.finishRun();
        return;
      }
      if (key === "Escape") {
        event.preventDefault();
        this.pause();
      } else if (key === "Enter") {
        event.preventDefault();
        if (!event.repeat) this.clearTyped();
      } else if (key === "Tab") {
        event.preventDefault();
        if (!event.repeat) this.useSuperpower();
      } else if (key === "Backspace") {
        event.preventDefault();
        this.backspace();
      } else if (key === "Delete") {
        event.preventDefault();
        this.clearTyped();
      } else if (key.length === 1) {
        event.preventDefault();
        if (!event.repeat) this.typeChar(key);
      }
      return;
    }

    if (this.phase === "paused") {
      if (key === "Escape" || key === "Enter") {
        event.preventDefault();
        this.resume();
      } else if (key.toLowerCase() === "r") {
        event.preventDefault();
        this.restart();
      } else if (key.toLowerCase() === "e" || key.toLowerCase() === "q" || key.toLowerCase() === "h") {
        event.preventDefault();
        this.toMenu();
      } else if (key.toLowerCase() === "m") {
        event.preventDefault();
        music.toggleSfxMute();
        this.emit();
      }
      return;
    }

    if (this.phase === "over") {
      if (this.overLock > 0) return;
      if (key === " ") event.preventDefault();
      if (key === "Enter" || key.toLowerCase() === "r") {
        event.preventDefault();
        this.restart();
      } else if (key === "Escape" || key.toLowerCase() === "e") {
        event.preventDefault();
        this.toMenu();
      }
    }
  };

  private onAutoPause = () => this.pause();
  private onVisibility = () => {
    if (document.hidden) this.pause();
  };

  /* ------------------------------ loop ------------------------------- */

  private frame = (now: number) => {
    if (this.destroyed) return;
    this.raf = requestAnimationFrame(this.frame);

    const real = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.phase === "paused") return;
    this.realDt = real;
    this.samplePerformance(real);

    if (this.slowTimer > 0) this.slowTimer -= real;
    const targetScale = this.slowTimer > 0 ? 0.3 : 1;
    this.timeScale += (targetScale - this.timeScale) * Math.min(1, real * 9);
    const dt = real * this.timeScale;
    this.time += dt;
    this.overLock = Math.max(0, this.overLock - real);
    this.resumeGuard = Math.max(0, this.resumeGuard - real);

    this.tickStars(dt);

    if (this.phase === "menu") {
      this.updateAmbient(dt);
    } else if (this.phase === "playing") {
      if (this.dying) this.updateDying(dt);
      else this.updateGame(dt);
      this.updateEffects(dt);
    } else {
      this.updateEffects(dt);
    }

    this.applyShake(real);
    this.render();
  };

  private samplePerformance(real: number) {
    this.perfAcc += real;
    this.perfFrames += 1;
    if (this.perfFrames < 90) return;
    const average = this.perfAcc / this.perfFrames;
    this.perfAcc = 0;
    this.perfFrames = 0;
    this.perfBad = average > 0.026 ? this.perfBad + 1 : 0;
    if (this.perfBad >= 2 && this.dprCap > 1) {
      this.perfBad = 0;
      this.dprCap = Math.max(1, this.dprCap - 0.5);
      this.resize(this.W, this.H);
    }
  }

  private applyShake(real: number) {
    const el = this.shakeEl;
    if (!el) return;
    if (this.trauma > 0) {
      this.trauma = Math.max(0, this.trauma - real * 1.7);
      const magnitude = this.trauma * this.trauma * (this.reducedMotion ? 4 : 16);
      const dx = (Math.random() * 2 - 1) * magnitude;
      const dy = (Math.random() * 2 - 1) * magnitude;
      el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      this.shaking = true;
    } else if (this.shaking) {
      el.style.transform = "";
      this.shaking = false;
    }
  }

  private get lineY() {
    return this.H - 12;
  }

  private get shipY() {
    return this.H - 46;
  }

  /* ------------------------------ update ----------------------------- */

  private maxEnemies() {
    return Math.min(10, 2 + this.level);
  }

  private spawnInterval() {
    if (this.spawned <= 2) return (0.7 + this.spawned * 0.3) / Math.pow(this.initialSpeed, 0.35);
    const accelDrop = this.acceleration > 0 ? (this.level - 1) * (this.acceleration / 0.08) * 0.1 : 0;
    const baseInterval = 1.4 / Math.pow(this.initialSpeed, 0.45);
    return Math.max(0.45, baseInterval - accelDrop) + Math.random() * 0.45;
  }

  private updateGame(dt: number) {
    this.runTime += dt;
    this.spawnTimer -= dt;

    if (!this.enemies.length) this.spawnTimer = Math.min(this.spawnTimer, 0.25);
    if (this.spawnTimer <= 0) {
      if (this.enemies.length < this.maxEnemies()) {
        this.spawnEnemy();
        this.spawnTimer = this.spawnInterval();
      } else {
        this.spawnTimer = 0.12;
      }
    }

    // typing timers run on real time so slow-mo never makes the keyboard feel laggy
    const real = this.realDt;
    if (this.fireTimer > 0) {
      this.fireTimer -= real;
      if (this.fireTimer <= 0) {
        this.fireTimer = 0;
        this.submit(false);
      }
    }
    if (this.errorTimer > 0) {
      this.errorTimer -= real;
      if (this.errorTimer <= 0) {
        this.errorTimer = 0;
        this.evaluateTyped(false);
        this.emit();
      }
    }

    for (let i = this.toastQueue.length - 1; i >= 0; i -= 1) {
      const item = this.toastQueue[i];
      item.delay -= real;
      if (item.delay <= 0) {
        this.toastQueue.splice(i, 1);
        this.showToast(item.key, item.tone, item.vars);
      }
    }

    const limit = this.lineY - 4;
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      e.age += dt;
      e.y += e.speed * dt;
      e.x = e.baseX + Math.sin(e.age * e.swayFreq + e.swayPhase) * e.swayAmp;

      if (e.golden && Math.random() < dt * 24) {
        this.addParticle(e.x + rand(-e.w / 2, e.w / 2), e.y + rand(-10, 10), rand(-20, 20), rand(-40, 10), GOLD, rand(8, 16), rand(0.35, 0.7), 0, 0);
      }

      if (e.y + e.fontPx * 0.6 >= limit) {
        this.loseEnemy(e);
        if (this.dying) break;
      }
    }
  }

  private updateDying(dt: number) {
    this.dyingTimer += dt;
    for (let i = this.enemies.length - 1; i >= 0; i -= 1) {
      const e = this.enemies[i];
      e.age += dt;
      if (e.fuse > 0) {
        e.fuse -= dt;
        if (e.fuse <= 0) {
          this.burst(e.x, e.y, e.golden ? GOLD : e.color, 0.9, true);
          this.enemies.splice(i, 1);
        }
      }
    }
    if (this.dyingTimer >= this.dyingEnd && !this.enemies.length) this.finishRun();
    else if (this.dyingTimer >= this.dyingEnd + 0.8) this.finishRun();
  }

  private finishRun() {
    if (this.phase !== "playing") return;
    this.phase = "over";
    this.overLock = 0.5;
    this.enemies = [];
    const total = this.kills + this.wrong;
    const summary: RunSummary = {
      score: this.score,
      kills: this.kills,
      bestCombo: this.bestCombo,
      wrong: this.wrong,
      lost: this.lost,
      level: this.level,
      seconds: Math.round(this.runTime),
      accuracy: total > 0 ? this.kills / total : 1,
      missed: [...this.missed.values()].slice(0, 12)
    };
    this.onGameOver(summary);
    this.emit();
  }

  private updateEffects(dt: number) {
    const p = this.particles;
    for (let i = p.length - 1; i >= 0; i -= 1) {
      const q = p[i];
      q.life -= dt;
      if (q.life <= 0) {
        p[i] = p[p.length - 1];
        p.pop();
        continue;
      }
      const drag = Math.exp(-q.drag * dt);
      q.vx *= drag;
      q.vy = q.vy * drag + q.gravity * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      this.rings[i].life -= dt;
      if (this.rings[i].life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.lasers.length - 1; i >= 0; i -= 1) {
      this.lasers[i].life -= dt;
      if (this.lasers[i].life <= 0) this.lasers.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i -= 1) {
      this.floaters[i].life -= dt;
      if (this.floaters[i].life <= 0) this.floaters.splice(i, 1);
    }
    for (let i = this.ghosts.length - 1; i >= 0; i -= 1) {
      this.ghosts[i].life -= dt;
      if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    }

    this.flashA = Math.max(0, this.flashA - dt * 2.6);
    this.lineFlash = Math.max(0, this.lineFlash - dt * 1.8);
    this.shipRecoil = Math.max(0, this.shipRecoil - dt * 70);
    this.muzzle = Math.max(0, this.muzzle - dt * 9);

    const targetAngle =
      this.aim && !this.dying
        ? clamp(Math.atan2(this.aim.x - this.W / 2, this.shipY - this.aim.y), -1.05, 1.05)
        : 0;
    this.shipAngle += (targetAngle - this.shipAngle) * Math.min(1, dt * 14);
  }

  private tickStars(dt: number) {
    const speeds = [5, 11, 20];
    const gridSpeed = this.phase === "playing" ? 14 + this.level * 2 + Math.min(this.combo, 20) : 12;
    this.gridPhase = (this.gridPhase + gridSpeed * dt) % 54;
    for (let layer = 0; layer < 3; layer += 1) {
      const list = this.stars[layer];
      const boost = this.phase === "playing" ? 1 + this.level * 0.08 : 1;
      for (const s of list) {
        s.y += speeds[layer] * dt * boost;
        if (s.y > this.H) {
          s.y = -2;
          s.x = Math.random() * this.W;
        }
      }
    }
  }

  /* ----------------------------- spawning ---------------------------- */

  private nextEntry(): Entry {
    if (!this.bag.length) this.bag = shuffle([...this.deck]);
    for (let i = this.bag.length - 1; i >= 0; i -= 1) {
      const candidate = this.bag[i];
      if (!this.enemies.some((e) => e.entry === candidate)) {
        this.bag.splice(i, 1);
        return candidate;
      }
    }
    return this.bag.pop() as Entry;
  }

  private spawnEnemy() {
    if (!this.deck.length) return;
    const entry = this.nextEntry();
    this.spawned += 1;

    const golden =
      this.level >= 2 &&
      !this.enemies.some((e) => e.golden) &&
      Math.random() < 0.05 + (MAX_LIVES - this.lives) * 0.02;
    const color = golden ? GOLD : COLORS[Math.floor(Math.random() * COLORS.length)];

    const base = clamp(Math.min(this.W * 0.1, this.H * 0.13), 34, 56);
    const length = Array.from(entry.kanji).length;
    const fit = length <= 1 ? 1 : length === 2 ? 0.88 : Math.max(0.42, (2.4 / length) * 0.8);
    const fontPx = Math.round(base * fit);
    const sprite = this.glyphSprite(entry.kanji, color, fontPx);
    const w = sprite.textW;

    const margin = Math.min(this.W / 2, w / 2 + 14);
    let bestX = margin;
    let bestClearance = -Infinity;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const x = margin + Math.random() * Math.max(1, this.W - margin * 2);
      let clearance = Infinity;
      for (const e of this.enemies) {
        if (e.y < fontPx * 3.4) clearance = Math.min(clearance, Math.abs(e.baseX - x) - (e.w + w) / 2);
      }
      if (clearance > bestClearance) {
        bestClearance = clearance;
        bestX = x;
      }
      if (clearance > 18) break;
    }

    const hs = clamp(this.H / 640, 0.62, 1.35);
    const levelProgress = this.kills / KILLS_PER_LEVEL;
    const pace = this.initialSpeed * (1 + Math.min(levelProgress, 20) * this.acceleration);
    const speed = (30 + Math.random() * 30) * hs * pace * (golden ? 1.25 : 1);

    this.enemies.push({
      entry,
      x: bestX,
      baseX: bestX,
      y: -fontPx,
      fontPx,
      w,
      speed,
      color,
      golden,
      age: 0,
      swayPhase: Math.random() * TAU,
      swayAmp: rand(2, 8),
      swayFreq: rand(1.2, 2.4),
      locked: false,
      fuse: 0,
      sprite
    });
    this.evaluateTyped(false);
    if (this.typed) this.emit();
  }

  /* ----------------------------- gameplay ---------------------------- */

  private fire(enemy: Enemy, answerLength: number) {
    this.typed = "";
    this.fireTimer = 0;
    this.errorTimer = 0;

    const index = this.enemies.indexOf(enemy);
    if (index === -1) return;
    this.enemies.splice(index, 1);

    this.kills += 1;
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);

    const heightBonus = Math.round(60 * Math.max(0, 1 - enemy.y / this.lineY));
    let points = 100 + Math.min(this.combo - 1, 9) * 20 + answerLength * 6 + heightBonus;
    if (enemy.golden) points *= 3;
    this.score += points;

    // ship aims + recoils, laser leaves the nose
    this.shipAngle = clamp(Math.atan2(enemy.x - this.W / 2, this.shipY - enemy.y), -1.05, 1.05);
    this.shipRecoil = 7;
    this.muzzle = 1;
    const nose = this.nose();
    this.lasers.push({ x0: nose.x, y0: nose.y, x1: enemy.x, y1: enemy.y, life: 0.16, max: 0.16, color: enemy.color });

    const color = enemy.golden ? GOLD : enemy.color;
    const power = 1 + Math.min(this.combo, 12) * 0.05;
    this.burst(enemy.x, enemy.y, color, power, false);
    this.ghosts.push({ sprite: enemy.sprite, x: enemy.x, y: enemy.y, life: 0.3, max: 0.3 });
    this.floaters.push({
      x: enemy.x,
      y: enemy.y - enemy.fontPx * 0.4,
      text: `+${points}`,
      life: 0.9,
      max: 0.9,
      color: enemy.golden ? GOLD : this.combo >= 5 ? LIME : "#eaffff",
      size: 17 + Math.min(this.combo, 10)
    });

    this.trauma = Math.min(1, this.trauma + 0.1 + Math.min(this.combo, 10) * 0.012);
    sfx.hit(this.combo);
    vibrate(8);

    if (enemy.golden) {
      sfx.gold();
      this.flashColor = GOLD;
      this.flashA = 0.5;
      this.trauma = Math.min(1, this.trauma + 0.25);
      this.rings.push({ x: enemy.x, y: enemy.y, maxR: Math.max(this.W, this.H) * 0.5, life: 0.6, max: 0.6, color: GOLD, width: 5 });
      if (this.lives < MAX_LIVES) {
        this.lives += 1;
        this.showToast("toast.extraLife", "gold");
      } else {
        this.showToast("toast.goldenBonus", "gold");
      }
    }

    // best score
    if (!this.recordAnnounced && this.best > 0 && this.score > this.best) {
      this.recordAnnounced = true;
      this.queueToast("toast.newRecord", "gold", 0.25);
      sfx.record();
    }

    // combo milestones
    if (this.combo === 3 || (this.combo >= 5 && this.combo % 5 === 0)) {
      const big = this.combo >= 5;
      const tone: Tone = this.combo >= 10 ? "magenta" : big ? "lime" : "cyan";
      this.showToast("toast.combo", tone, { combo: this.combo });
      sfx.milestone(this.combo);
      const ringColor = tone === "magenta" ? MAGENTA : tone === "lime" ? LIME : CYAN;
      this.rings.push({
        x: this.W / 2,
        y: this.shipY,
        maxR: Math.max(this.W, this.H) * (big ? 0.7 : 0.45),
        life: 0.55,
        max: 0.55,
        color: ringColor,
        width: big ? 4 : 2.5
      });
      if (big) {
        this.flashColor = ringColor;
        this.flashA = 0.35;
        this.trauma = Math.min(1, this.trauma + 0.3);
      }
      if (this.combo % 10 === 0) this.slowTimer = 0.16;
    }

    // superpower recharge: +1 charge every 10 eliminated pieces, capped at maxPowerCharges
    if (this.powerCharges < this.maxPowerCharges) {
      this.powerKillProgress += 1;
      if (this.powerKillProgress >= KILLS_PER_POWER_CHARGE) {
        this.powerKillProgress = 0;
        this.powerCharges = Math.min(this.maxPowerCharges, this.powerCharges + 1);
        sfx.powerCharge();
        this.queueToast("toast.powerGained", "gold", this.toast ? 0.45 : 0);
        this.rings.push({ x: this.W / 2, y: this.shipY, maxR: Math.max(this.W, this.H) * 0.45, life: 0.5, max: 0.5, color: GOLD, width: 3.5 });
      }
    } else {
      this.powerKillProgress = 0;
    }

    // level up
    const level = 1 + Math.floor(this.kills / KILLS_PER_LEVEL);
    if (level > this.level) {
      this.level = level;
      this.queueToast("toast.levelUp", "cyan", this.toast && this.toast.tone !== "cyan" ? 0.5 : 0, { level });
      sfx.levelUp();
      this.rings.push({ x: this.W / 2, y: this.lineY, maxR: this.W * 0.9, life: 0.7, max: 0.7, color: CYAN, width: 3 });
    }

    this.evaluateTyped(false);
    this.emit();
  }

  private loseEnemy(enemy: Enemy) {
    const index = this.enemies.indexOf(enemy);
    if (index !== -1) this.enemies.splice(index, 1);

    this.combo = 0;
    this.lives -= 1;
    this.lost += 1;
    this.missed.set(enemy.entry.kanji, enemy.entry);
    this.flashColor = RED;
    this.flashA = 0.55;
    this.lineFlash = 1;
    this.trauma = Math.min(1, this.trauma + 0.75);
    this.slowTimer = Math.max(this.slowTimer, 0.2);

    this.burst(enemy.x, this.lineY - 8, RED, 1.1, false);
    this.rings.push({ x: enemy.x, y: this.lineY, maxR: 150, life: 0.5, max: 0.5, color: RED, width: 4 });
    this.correctionId += 1;
    this.correction = { id: this.correctionId, kanji: enemy.entry.kanji, text: enemy.entry.meanings.join(" / ") };
    sfx.miss();
    vibrate([40, 30, 70]);

    if (this.lives <= 0) {
      this.lives = 0;
      this.beginDeath();
    } else if (this.lives === 1) {
      this.queueToast("toast.lastLife", "red", 0.4);
    }

    this.evaluateTyped(false);
    this.emit();
  }

  private beginDeath() {
    this.dying = true;
    this.dyingTimer = 0;
    this.typed = "";
    this.typedState = "empty";
    this.fireTimer = 0;
    this.errorTimer = 0;
    this.aim = null;
    this.slowTimer = 0.55;
    this.trauma = 1;
    this.toastQueue = [];
    this.flashColor = MAGENTA;
    this.flashA = 0.7;
    sfx.over();
    vibrate([80, 40, 120, 40, 200]);

    this.enemies.forEach((e, i) => {
      e.fuse = 0.1 + i * 0.05;
      e.locked = false;
    });
    this.dyingEnd = Math.min(1.25, 0.8 + this.enemies.length * 0.05);

    const x = this.W / 2;
    const y = this.shipY;
    this.rings.push({ x, y, maxR: Math.max(this.W, this.H), life: 0.9, max: 0.9, color: MAGENTA, width: 6 });
    this.rings.push({ x, y, maxR: Math.max(this.W, this.H) * 0.6, life: 0.65, max: 0.65, color: RED, width: 4 });
    this.burst(x, y, CYAN, 1.7, true);
  }

  /* ------------------------------ effects ---------------------------- */

  private addParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    color: string,
    size: number,
    life: number,
    kind: 0 | 1,
    gravity: number,
    drag = 2.4
  ) {
    if (this.particles.length >= MAX_PARTICLES) return;
    this.particles.push({ x, y, vx, vy, gravity, drag, life, max: life, size, color, kind });
  }

  private burst(x: number, y: number, color: string, power: number, big: boolean) {
    const dots = Math.round((big ? 30 : 16) * power);
    for (let i = 0; i < dots; i += 1) {
      const angle = Math.random() * TAU;
      const speed = rand(60, 260) * power;
      this.addParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, color, rand(12, 26), rand(0.35, 0.85), 0, 60);
    }
    const shards = Math.round((big ? 18 : 10) * power);
    for (let i = 0; i < shards; i += 1) {
      const angle = Math.random() * TAU;
      const speed = rand(180, 460) * power;
      this.addParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, i % 3 === 0 ? "#ffffff" : color, 2, rand(0.22, 0.5), 1, 0, 3);
    }
    this.rings.push({ x, y, maxR: (big ? 150 : 84) * power, life: 0.38, max: 0.38, color, width: 3 });
  }

  private showToast(key: string, tone: Tone, vars?: Record<string, string | number>) {
    this.toastId += 1;
    this.toast = { id: this.toastId, key, vars, tone };
    this.emit();
  }

  private queueToast(key: string, tone: Tone, delay: number, vars?: Record<string, string | number>) {
    if (delay <= 0) this.showToast(key, tone, vars);
    else this.toastQueue.push({ delay, key, vars, tone });
  }

  /* ----------------------------- sprites ----------------------------- */

  private glyphSprite(text: string, color: string, fontPx: number): Sprite {
    const key = `${text}|${color}|${fontPx}|${this.dpr}`;
    const cached = this.sprites.get(key);
    if (cached) return cached;
    if (this.sprites.size > 420) this.sprites.clear();

    const font = `700 ${fontPx}px ${KANJI_FONT}`;
    this.measure.font = font;
    const textW = Math.ceil(this.measure.measureText(text).width);
    const pad = 28;
    const w = textW + pad * 2;
    const h = Math.ceil(fontPx * 1.3) + pad * 2;

    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(w * this.dpr);
    canvas.height = Math.ceil(h * this.dpr);
    const g = canvas.getContext("2d");
    if (g) {
      g.scale(this.dpr, this.dpr);
      g.font = font;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = color;
      g.shadowColor = color;
      g.shadowBlur = 20;
      g.fillText(text, w / 2, h / 2);
      g.shadowBlur = 8;
      g.fillText(text, w / 2, h / 2);
      g.shadowBlur = 0;
      g.fillText(text, w / 2, h / 2);
      g.globalAlpha = 0.38;
      g.fillStyle = "#ffffff";
      g.fillText(text, w / 2, h / 2);
    }

    const sprite: Sprite = { canvas, w, h, textW, dpr: this.dpr };
    this.sprites.set(key, sprite);
    return sprite;
  }

  private dotSprite(color: string): HTMLCanvasElement {
    let sprite = this.dots.get(color);
    if (sprite) return sprite;
    sprite = document.createElement("canvas");
    sprite.width = 48;
    sprite.height = 48;
    const g = sprite.getContext("2d");
    if (g) {
      const gradient = g.createRadialGradient(24, 24, 0, 24, 24, 24);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.18, color);
      gradient.addColorStop(0.5, color + "66");
      gradient.addColorStop(1, color + "00");
      g.fillStyle = gradient;
      g.fillRect(0, 0, 48, 48);
    }
    this.dots.set(color, sprite);
    return sprite;
  }

  private buildShip() {
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(80 * this.dpr);
    canvas.height = Math.ceil(90 * this.dpr);
    const g = canvas.getContext("2d");
    if (g) {
      g.scale(this.dpr, this.dpr);
      g.translate(40, 50);
      g.lineJoin = "round";
      g.strokeStyle = CYAN;
      g.fillStyle = "rgba(0, 245, 255, 0.16)";
      g.shadowColor = CYAN;
      g.shadowBlur = 14;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, -34);
      g.lineTo(-20, 16);
      g.lineTo(0, 8);
      g.lineTo(20, 16);
      g.closePath();
      g.fill();
      g.stroke();
      g.shadowBlur = 6;
      g.strokeStyle = LIME;
      g.beginPath();
      g.moveTo(0, -20);
      g.lineTo(0, 2);
      g.stroke();
      g.shadowBlur = 8;
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(0, -34, 2.2, 0, TAU);
      g.fill();
    }
    this.shipSprite = canvas;
  }

  private buildBackground() {
    const { W, H } = this;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.ceil(W * this.dpr));
    canvas.height = Math.max(1, Math.ceil(H * this.dpr));
    const g = canvas.getContext("2d");
    if (!g) return;
    g.scale(this.dpr, this.dpr);

    const base = g.createRadialGradient(W * 0.5, H * 0.15, 0, W * 0.5, H * 0.3, Math.max(W, H) * 0.85);
    base.addColorStop(0, "#0b1730");
    base.addColorStop(0.45, "#050a17");
    base.addColorStop(1, "#02030a");
    g.fillStyle = base;
    g.fillRect(0, 0, W, H);

    g.strokeStyle = "rgba(0, 245, 255, 0.05)";
    g.lineWidth = 1;
    g.beginPath();
    for (let x = W / 2 % 54; x <= W; x += 54) {
      g.moveTo(Math.round(x) + 0.5, 0);
      g.lineTo(Math.round(x) + 0.5, H);
    }
    g.stroke();

    g.fillStyle = "rgba(255, 255, 255, 0.022)";
    for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);

    const vignette = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.8);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,0.5)");
    g.fillStyle = vignette;
    g.fillRect(0, 0, W, H);

    this.bg = canvas;

    const shield = this.g.createLinearGradient(0, this.lineY - 90, 0, this.lineY);
    shield.addColorStop(0, "rgba(0, 245, 255, 0)");
    shield.addColorStop(1, "rgba(0, 245, 255, 0.11)");
    this.shieldGradient = shield;

    const danger = this.g.createLinearGradient(0, this.lineY - 150, 0, this.lineY);
    danger.addColorStop(0, "rgba(255, 74, 115, 0)");
    danger.addColorStop(1, "rgba(255, 74, 115, 0.6)");
    this.dangerGradient = danger;
  }

  private buildStars() {
    const total = clamp(Math.floor((this.W * this.H) / 11000), 40, 130);
    this.stars = [[], [], []];
    for (let i = 0; i < total; i += 1) {
      this.stars[i % 3].push({ x: Math.random() * this.W, y: Math.random() * this.H });
    }
  }

  /* ----------------------------- ambient ----------------------------- */

  private seedAmbient() {
    this.ambient = [];
    for (let i = 0; i < 9; i += 1) this.spawnAmbient(Math.random() * this.H);
  }

  private spawnAmbient(y = -60) {
    if (this.W <= 1) return;
    const size = [38, 52, 68][Math.floor(Math.random() * 3)];
    const glyph = AMBIENT_GLYPHS[Math.floor(Math.random() * AMBIENT_GLYPHS.length)];
    const color = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.ambient.push({
      x: Math.random() * this.W,
      y,
      speed: rand(16, 42),
      alpha: rand(0.32, 0.56),
      sprite: this.glyphSprite(glyph, color, size)
    });
  }

  private updateAmbient(dt: number) {
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0 && this.ambient.length < 14) {
      this.spawnAmbient();
      this.ambientTimer = rand(0.5, 1.1);
    }
    for (let i = this.ambient.length - 1; i >= 0; i -= 1) {
      const a = this.ambient[i];
      a.y += a.speed * dt;
      if (a.y > this.H + 80) this.ambient.splice(i, 1);
    }
  }

  /* ------------------------------ render ----------------------------- */

  private nose() {
    return {
      x: this.W / 2 + Math.sin(this.shipAngle) * 36,
      y: this.shipY - Math.cos(this.shipAngle) * 36 + this.shipRecoil
    };
  }

  private render() {
    const g = this.g;
    const { W, H } = this;
    if (!this.bg) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.drawImage(this.bg, 0, 0, W, H);
    this.drawStars(g);
    this.drawGrid(g);

    if (this.phase === "menu") {
      for (const a of this.ambient) {
        g.globalAlpha = a.alpha;
        g.drawImage(a.sprite.canvas, a.x - a.sprite.w / 2, a.y - a.sprite.h / 2, a.sprite.w, a.sprite.h);
      }
      g.globalAlpha = 1;
      return;
    }

    if (this.lives <= 2 && this.lives > 0 && this.dangerGradient) {
      g.globalAlpha = 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(this.time * 6));
      g.fillStyle = this.dangerGradient;
      g.fillRect(0, this.lineY - 150, W, 150);
      g.globalAlpha = 1;
    }

    this.drawAimLine(g);
    this.drawEnemies(g);
    this.drawGhosts(g);
    this.drawLasers(g);
    this.drawRings(g);
    this.drawParticles(g);
    this.drawShip(g);
    this.drawDefenseLine(g);
    this.drawFloaters(g);

    if (this.flashA > 0) {
      g.globalAlpha = Math.min(0.35, this.flashA * 0.4);
      g.fillStyle = this.flashColor;
      g.fillRect(0, 0, W, H);
      g.globalAlpha = 1;
    }
  }

  private drawStars(g: CanvasRenderingContext2D) {
    const sizes = [1, 1.4, 2];
    g.fillStyle = "#b4f5ff";
    for (let layer = 0; layer < 3; layer += 1) {
      g.globalAlpha = 0.18 + layer * 0.12 + (Math.sin(this.time * (0.8 + layer * 0.6) + layer * 2) + 1) * 0.1;
      g.beginPath();
      const size = sizes[layer];
      for (const s of this.stars[layer]) g.rect(s.x, s.y, size, size);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  private drawGrid(g: CanvasRenderingContext2D) {
    const spacing = 54;
    const offset = this.gridPhase;
    g.strokeStyle = "rgba(0, 245, 255, 0.055)";
    g.lineWidth = 1;
    g.beginPath();
    for (let y = offset - spacing; y <= this.H; y += spacing) {
      g.moveTo(0, Math.round(y) + 0.5);
      g.lineTo(this.W, Math.round(y) + 0.5);
    }
    g.stroke();
  }

  private drawAimLine(g: CanvasRenderingContext2D) {
    if (!this.aim || this.dying) return;
    const nose = this.nose();
    g.save();
    g.strokeStyle = this.aim.golden ? GOLD : this.aim.color;
    g.globalAlpha = 0.4;
    g.lineWidth = 1.5;
    g.setLineDash([5, 7]);
    g.lineDashOffset = -this.time * 60;
    g.beginPath();
    g.moveTo(nose.x, nose.y);
    g.lineTo(this.aim.x, this.aim.y);
    g.stroke();
    g.restore();
  }

  private drawEnemies(g: CanvasRenderingContext2D) {
    const limit = this.lineY;
    for (const e of this.enemies) {
      if (e.sprite.dpr !== this.dpr) {
        e.sprite = this.glyphSprite(e.entry.kanji, e.color, e.fontPx);
        e.w = e.sprite.textW;
      }
      const appear = Math.min(1, e.age / 0.3);
      const pop = Math.max(0.01, easeOutBack(appear));
      const x = e.x;
      const y = e.y + Math.sin(e.age * 3 + e.swayPhase) * 2;
      const ringH = e.fontPx * 1.25;
      const ringW = Math.max(ringH, e.w + e.fontPx * 0.55);
      const color = e.golden ? GOLD : e.color;

      // pod ring
      g.strokeStyle = color;
      g.lineWidth = 1.4;
      g.globalAlpha = 0.55 * appear;
      pillPath(g, x, y + e.fontPx * 0.04, ringW * pop, ringH * pop);
      g.stroke();

      if (e.golden) {
        g.globalAlpha = 0.9 * appear;
        g.lineWidth = 2;
        g.setLineDash([10, 8]);
        g.lineDashOffset = -this.time * 50;
        pillPath(g, x, y + e.fontPx * 0.04, (ringW + 14) * pop, (ringH + 14) * pop);
        g.stroke();
        g.setLineDash([]);
      }

      if (e.locked) {
        g.strokeStyle = "#ffffff";
        g.globalAlpha = 0.9;
        g.lineWidth = 2;
        g.setLineDash([7, 6]);
        g.lineDashOffset = -this.time * 45;
        pillPath(g, x, y + e.fontPx * 0.04, ringW + 12, ringH + 12);
        g.stroke();
        g.setLineDash([]);
      }

      if (e.y > limit * 0.66) {
        const danger = clamp((e.y / limit - 0.66) / 0.3, 0, 1);
        g.strokeStyle = RED;
        g.lineWidth = 2;
        g.globalAlpha = danger * (0.45 + 0.45 * Math.sin(this.time * 14));
        pillPath(g, x, y + e.fontPx * 0.04, ringW + 6, ringH + 6);
        g.stroke();
      }

      g.globalAlpha = Math.min(1, e.age / 0.14);
      const sw = e.sprite.w * pop;
      const sh = e.sprite.h * pop;
      g.drawImage(e.sprite.canvas, x - sw / 2, y - sh / 2, sw, sh);
    }
    g.globalAlpha = 1;
  }

  private drawGhosts(g: CanvasRenderingContext2D) {
    if (!this.ghosts.length) return;
    g.globalCompositeOperation = "lighter";
    for (const ghost of this.ghosts) {
      const a = ghost.life / ghost.max;
      const scale = 1 + (1 - a) * 0.9;
      g.globalAlpha = a * 0.8;
      const w = ghost.sprite.w * scale;
      const h = ghost.sprite.h * scale;
      g.drawImage(ghost.sprite.canvas, ghost.x - w / 2, ghost.y - h / 2, w, h);
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }

  private drawLasers(g: CanvasRenderingContext2D) {
    if (!this.lasers.length) return;
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (const l of this.lasers) {
      const a = l.life / l.max;
      g.strokeStyle = l.color;
      g.globalAlpha = a * 0.5;
      g.lineWidth = 12 * a + 2;
      g.beginPath();
      g.moveTo(l.x0, l.y0);
      g.lineTo(l.x1, l.y1);
      g.stroke();
      g.strokeStyle = "#ffffff";
      g.globalAlpha = a;
      g.lineWidth = 3 * a + 0.5;
      g.beginPath();
      g.moveTo(l.x0, l.y0);
      g.lineTo(l.x1, l.y1);
      g.stroke();
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }

  private drawRings(g: CanvasRenderingContext2D) {
    if (!this.rings.length) return;
    g.globalCompositeOperation = "lighter";
    for (const r of this.rings) {
      const t = 1 - r.life / r.max;
      const radius = easeOutCubic(t) * r.maxR;
      const a = 1 - t;
      g.strokeStyle = r.color;
      g.globalAlpha = a * 0.9;
      g.lineWidth = Math.max(0.5, r.width * a);
      g.beginPath();
      g.arc(r.x, r.y, radius, 0, TAU);
      g.stroke();
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }

  private drawParticles(g: CanvasRenderingContext2D) {
    g.globalCompositeOperation = "lighter";
    g.lineWidth = 2;
    g.lineCap = "round";
    for (const p of this.particles) {
      const a = p.life / p.max;
      g.globalAlpha = a;
      if (p.kind === 0) {
        const size = p.size * (0.35 + 0.65 * a);
        g.drawImage(this.dotSprite(p.color), p.x - size / 2, p.y - size / 2, size, size);
      } else {
        g.strokeStyle = p.color;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
        g.stroke();
      }
    }
    if (this.muzzle > 0) {
      const nose = this.nose();
      const size = 26 + this.muzzle * 34;
      g.globalAlpha = this.muzzle;
      g.drawImage(this.dotSprite("#ffffff"), nose.x - size / 2, nose.y - size / 2, size, size);
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
  }

  private drawShip(g: CanvasRenderingContext2D) {
    if (!this.shipSprite) this.buildShip();
    if (!this.shipSprite) return;
    if (this.dying && this.dyingTimer > 0.12) return;
    g.save();
    g.translate(this.W / 2, this.shipY + this.shipRecoil);
    g.rotate(this.shipAngle);
    g.globalCompositeOperation = "lighter";
    g.fillStyle = "rgba(0, 245, 255, 0.55)";
    const flame = 12 + Math.random() * 9;
    g.beginPath();
    g.moveTo(-6, 11);
    g.lineTo(0, 11 + flame);
    g.lineTo(6, 11);
    g.closePath();
    g.fill();
    g.globalCompositeOperation = "source-over";
    g.drawImage(this.shipSprite, -40, -50, 80, 90);
    g.restore();
  }

  private drawDefenseLine(g: CanvasRenderingContext2D) {
    const y = this.lineY;
    if (this.shieldGradient) {
      g.fillStyle = this.shieldGradient;
      g.fillRect(0, y - 90, this.W, 90);
    }

    const hot = this.lineFlash > 0;
    const color = hot ? RED : this.lives <= 2 && this.phase === "playing" ? MAGENTA : CYAN;
    g.strokeStyle = color;
    g.lineWidth = hot ? 12 : 7;
    g.globalAlpha = hot ? 0.45 * this.lineFlash + 0.15 : 0.16;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(this.W, y);
    g.stroke();
    g.lineWidth = 2;
    g.globalAlpha = 1;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(this.W, y);
    g.stroke();

    const sweepX = (this.time * 160) % (this.W + 260) - 130;
    const sweep = g.createLinearGradient(sweepX - 130, 0, sweepX + 130, 0);
    sweep.addColorStop(0, "rgba(255,255,255,0)");
    sweep.addColorStop(0.5, "rgba(255,255,255,0.75)");
    sweep.addColorStop(1, "rgba(255,255,255,0)");
    g.strokeStyle = sweep;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(this.W, y);
    g.stroke();
  }

  private drawFloaters(g: CanvasRenderingContext2D) {
    if (!this.floaters.length) return;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    for (const f of this.floaters) {
      const a = f.life / f.max;
      const t = 1 - a;
      const size = f.size * (1 + 0.45 * Math.max(0, 1 - t * 7));
      g.font = `800 ${size.toFixed(1)}px ${UI_FONT}`;
      g.globalAlpha = Math.min(1, a * 2.2);
      g.lineWidth = 4;
      g.strokeStyle = "rgba(3, 5, 11, 0.9)";
      const y = f.y - easeOutCubic(t) * 52;
      g.strokeText(f.text, f.x, y);
      g.fillStyle = f.color;
      g.fillText(f.text, f.x, y);
    }
    g.globalAlpha = 1;
  }

  /* ------------------------------- hud ------------------------------- */

  private emit() {
    if (this.destroyed) return;
    const into = this.kills % KILLS_PER_LEVEL;
    this.onChange({
      phase: this.phase,
      score: this.score,
      best: Math.max(this.best, this.score),
      newRecord: this.recordAnnounced,
      lives: this.lives,
      combo: this.combo,
      level: this.level,
      levelProgress: into / KILLS_PER_LEVEL,
      kills: this.kills,
      wrong: this.wrong,
      typed: this.typed,
      typedState: this.typedState,
      powerCharges: this.powerCharges,
      maxPowerCharges: this.maxPowerCharges,
      powerProgress: this.powerKillProgress,
      toast: this.toast,
      correction: this.correction,
      muted: sfx.isMuted()
    });
  }

  forceEmit() {
    this.emit();
  }
}
