/**
 * The animated part of the boss stage (PixiJS). Uses the boss's pictures from the asset pack
 * (idle, hurt, enraged, defeated) when there are any; otherwise placeholder art drawn in code,
 * so nothing from the original app is ever needed.
 */
import type { DamageType, GameEvent } from "@bfc/engine";
import {
  Application,
  Assets,
  Container,
  Graphics,
  Sprite,
  Text,
  type Texture,
  type Ticker,
} from "pixi.js";
// The exe's security policy forbids building code from strings (no 'unsafe-eval'), which Pixi's
// WebGL renderer does by default; this module swaps in versions that don't need it.
import "pixi.js/unsafe-eval";
import { POSES, type BossArt, type Pose } from "../assets/packs";

export const DAMAGE_COLOR: Record<DamageType | "poison", number> = {
  melee: 0xd0603f,
  ranged: 0x86ad55,
  magic: 0x9d83e3,
  poison: 0xbac24c,
};

const STONE = 0x6f7a73;
const STONE_DARK = 0x535d58;
const STONE_LIGHT = 0x8a948b;
const EMBER = 0xf0b24a;
const ABYSS = 0x24443f;
const ABYSS_DARK = 0x16302c;
const ABYSS_LIGHT = 0x3d6a5f;
const ELDRITCH = 0x9fe6c1;
const RAGE = 0xe2553a;
/** Tints for the moment the boss is hit or enrages. */
const HIT_FLASH = 0xffc9b8;

/** Height of the boss figure in scene units, before fitting it to the stage. */
const FIGURE_HEIGHT = 300;
/** How long the hurt pose shows after a hit, in ticker frames (about 60 per second). */
const HURT_FRAMES = 40;

/** Which code-drawn figure stands in for a boss without pictures. */
export type Placeholder = "golem" | "deep-one";

export interface SceneOptions {
  readonly art: BossArt | null;
  readonly placeholder: Placeholder;
}

interface Particle {
  readonly view: Container;
  vx: number;
  vy: number;
  life: number;
  readonly maxLife: number;
  readonly gravity: number;
}

export class BossScene {
  readonly #app = new Application();
  readonly #figure = new Container();
  readonly #eyes = new Graphics();
  readonly #particles: Particle[] = [];
  readonly #calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  readonly #options: SceneOptions;
  #sprite: Sprite | null = null;
  #textures: Partial<Record<Pose, Texture>> = {};
  #ready = false;
  #destroyed = false;
  #shake = 0;
  #flash = 0;
  #flashColor = HIT_FLASH;
  #hurt = 0;
  #enraged = false;
  #defeated = 0;

  constructor(options: SceneOptions) {
    this.#options = options;
  }

  async mount(host: HTMLElement): Promise<void> {
    await Promise.all([
      this.#app.init({ resizeTo: host, backgroundAlpha: 0, antialias: true }),
      document.fonts.load('48px "IM Fell English SC"').catch(() => undefined),
      this.#loadArt(),
    ]);
    if (this.#destroyed) {
      this.#app.destroy(true, { children: true });
      return;
    }
    this.#ready = true;
    host.appendChild(this.#app.canvas);

    const idle = this.#textures.idle;
    if (idle) {
      this.#sprite = new Sprite(idle);
      this.#sprite.anchor.set(0.5);
      this.#sprite.scale.set(FIGURE_HEIGHT / idle.height);
      this.#figure.addChild(this.#sprite);
    } else if (this.#options.placeholder === "deep-one") {
      this.#figure.addChild(drawDeepOne(), this.#eyes);
      drawDeepOneEyes(this.#eyes);
    } else {
      this.#figure.addChild(drawGolem(), this.#eyes);
      drawGolemEyes(this.#eyes);
    }
    this.#app.stage.addChild(this.#figure);
    this.#app.ticker.add(this.#tick);
  }

  /** Load every pose picture. A picture that fails to load is skipped (placeholder instead). */
  async #loadArt(): Promise<void> {
    const poses = this.#options.art?.poses ?? {};
    await Promise.all(
      POSES.map(async (pose) => {
        const url = poses[pose];
        if (!url) return;
        try {
          this.#textures[pose] = await Assets.load<Texture>(url);
        } catch (error) {
          console.warn(`Could not load the ${pose} picture`, error);
        }
      }),
    );
  }

  destroy(): void {
    this.#destroyed = true;
    if (this.#ready) this.#app.destroy(true, { children: true });
  }

  /** Enraged bosses use their enraged picture and glow (rulebook p. 10). */
  setEnraged(enraged: boolean): void {
    this.#enraged = enraged;
  }

  /** Show the effects of the latest command. */
  play(events: readonly GameEvent[]): void {
    if (!this.#ready) return;
    let delay = 0;
    for (const event of events) {
      if (event.type === "bossDamaged") {
        this.#hit(event.amount, DAMAGE_COLOR[event.source], delay);
        delay += 220;
      } else if (event.type === "shieldDamaged") {
        this.#floater(`−${event.amount}`, DAMAGE_COLOR[event.damageType], delay, 0.7);
        delay += 160;
      } else if (event.type === "bossEnraged") {
        this.#rage(delay);
      } else if (event.type === "bossHealed") {
        this.#floater(`+${event.amount}`, ELDRITCH, delay, 0.9);
        delay += 200;
      } else if (event.type === "won") {
        this.#defeated = 0.001;
        this.#burst(this.#options.placeholder === "deep-one" ? ABYSS_LIGHT : STONE_LIGHT, 40);
      }
    }
  }

  #hit(amount: number, color: number, delay: number): void {
    window.setTimeout(() => {
      if (!this.#ready || this.#destroyed) return;
      this.#shake = this.#calm ? 0 : Math.min(18, 5 + amount * 2);
      this.#flash = 1;
      this.#flashColor = HIT_FLASH;
      this.#hurt = HURT_FRAMES;
      this.#floater(`−${amount}`, color, 0, 1);
    }, delay);
  }

  /** The enrage moment: a red flash, a shake and embers rising off the boss. */
  #rage(delay: number): void {
    window.setTimeout(() => {
      if (!this.#ready || this.#destroyed) return;
      this.#flash = 1;
      this.#flashColor = RAGE;
      this.#shake = this.#calm ? 0 : 14;
      if (this.#calm) return;
      const { x, y } = this.#figure.position;
      for (let i = 0; i < 46; i++) {
        const ember = new Graphics().circle(0, 0, 2 + Math.random() * 3).fill(i % 3 ? RAGE : EMBER);
        ember.position.set(x + (Math.random() - 0.5) * 220, y + 40 + Math.random() * 90);
        this.#app.stage.addChild(ember);
        const life = 60 + Math.random() * 60;
        this.#particles.push({
          view: ember,
          vx: (Math.random() - 0.5) * 1.2,
          vy: -1.5 - Math.random() * 2.5,
          life,
          maxLife: life,
          gravity: -0.01,
        });
      }
    }, delay);
  }

  #floater(text: string, color: number, delay: number, size: number): void {
    window.setTimeout(() => {
      if (!this.#ready || this.#destroyed) return;
      const label = new Text({
        text,
        style: {
          fontFamily: '"IM Fell English SC", Georgia, serif',
          fontSize: 64 * size,
          fill: color,
          stroke: { color: 0x101618, width: 6 },
        },
      });
      label.anchor.set(0.5);
      const { x, y } = this.#figure.position;
      label.position.set(x + (Math.random() - 0.5) * 120, y - 60 * this.#figure.scale.y);
      this.#app.stage.addChild(label);
      this.#particles.push({ view: label, vx: 0, vy: -1.2, life: 70, maxLife: 70, gravity: 0 });
    }, delay);
  }

  #burst(color: number, count: number): void {
    const { x, y } = this.#figure.position;
    for (let i = 0; i < count; i++) {
      const shard = new Graphics().poly([0, 0, 10, 3, 4, 12]).fill(color);
      shard.position.set(x + (Math.random() - 0.5) * 160, y + (Math.random() - 0.5) * 120);
      shard.rotation = Math.random() * Math.PI * 2;
      this.#app.stage.addChild(shard);
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 5;
      this.#particles.push({
        view: shard,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        life: 50,
        maxLife: 50,
        gravity: 0.25,
      });
    }
  }

  /** The picture for the boss's current state; falls back to idle when a pose is missing. */
  #currentTexture(): Texture | undefined {
    const t = this.#textures;
    if (this.#defeated > 0) return t.defeated ?? t.idle;
    if (this.#hurt > 0 && t.hurt) return t.hurt;
    if (this.#enraged && t.enraged) return t.enraged;
    return t.idle;
  }

  readonly #tick = (ticker: Ticker): void => {
    const { width, height } = this.#app.screen;
    const scale = Math.min(1.1, height / 300, width / 340);
    const t = ticker.lastTime / 1000;
    const breathe = this.#calm || this.#defeated > 0 ? 0 : Math.sin(t * 1.6) * 0.015;

    const shakeX = this.#shake ? (Math.random() - 0.5) * this.#shake : 0;
    this.#shake = Math.max(0, this.#shake - ticker.deltaTime * 0.9);
    this.#hurt = Math.max(0, this.#hurt - ticker.deltaTime);
    this.#figure.position.set(width / 2 + shakeX, height * 0.56);
    this.#figure.scale.set(scale * (1 - breathe * 0.4), scale * (1 + breathe));

    this.#flash = Math.max(0, this.#flash - ticker.deltaTime * 0.06);
    const rage = this.#enraged && !this.#textures.enraged ? 0xffb0a0 : 0xffffff;
    this.#figure.tint = this.#flash > 0 ? this.#flashColor : rage;
    this.#eyes.alpha = 0.75 + (this.#calm ? 0.25 : Math.sin(t * 3) * 0.25);

    if (this.#sprite) {
      const texture = this.#currentTexture();
      if (texture && this.#sprite.texture !== texture) this.#sprite.texture = texture;
    } else if (this.#defeated > 0 && this.#defeated < 1) {
      // Placeholder art has no defeated picture: it topples and fades instead.
      this.#defeated = Math.min(1, this.#defeated + ticker.deltaTime * 0.012);
      this.#figure.alpha = 1 - this.#defeated;
      this.#figure.rotation = this.#defeated * 0.35;
      this.#figure.y += this.#defeated * 40;
    }

    for (let i = this.#particles.length - 1; i >= 0; i--) {
      const p = this.#particles[i]!;
      p.vy += p.gravity * ticker.deltaTime;
      p.view.x += p.vx * ticker.deltaTime;
      p.view.y += p.vy * ticker.deltaTime;
      p.life -= ticker.deltaTime;
      p.view.alpha = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) {
        p.view.destroy();
        this.#particles.splice(i, 1);
      }
    }
  };
}

/** A stone golem made of rounded blocks (original placeholder art). */
function drawGolem(): Graphics {
  const g = new Graphics();
  // Legs
  g.roundRect(-62, 40, 46, 72, 12).fill(STONE_DARK);
  g.roundRect(16, 40, 46, 72, 12).fill(STONE_DARK);
  // Arms
  g.roundRect(-138, -54, 52, 116, 22).fill(STONE_DARK);
  g.roundRect(86, -54, 52, 116, 22).fill(STONE_DARK);
  g.roundRect(-146, 46, 66, 40, 16).fill(STONE);
  g.roundRect(80, 46, 66, 40, 16).fill(STONE);
  // Body
  g.roundRect(-90, -66, 180, 128, 30).fill(STONE);
  g.roundRect(-70, -50, 70, 40, 14).fill(STONE_LIGHT);
  // Head
  g.roundRect(-42, -124, 84, 64, 18).fill(STONE_LIGHT);
  // Cracks and the chest rune
  g.moveTo(-30, -20).lineTo(-12, 0).lineTo(-22, 26).stroke({ width: 4, color: STONE_DARK });
  g.moveTo(40, -40).lineTo(56, -14).stroke({ width: 4, color: STONE_DARK });
  g.circle(30, 18, 18).stroke({ width: 4, color: EMBER, alpha: 0.85 });
  g.moveTo(30, 4).lineTo(30, 32).stroke({ width: 3, color: EMBER, alpha: 0.85 });
  return g;
}

function drawGolemEyes(g: Graphics): void {
  g.circle(-16, -94, 8).fill(EMBER);
  g.circle(16, -94, 8).fill(EMBER);
  g.circle(-16, -94, 16).fill({ color: EMBER, alpha: 0.18 });
  g.circle(16, -94, 16).fill({ color: EMBER, alpha: 0.18 });
}

/** A winged, tentacle-faced sea horror (original placeholder art). */
function drawDeepOne(): Graphics {
  const g = new Graphics();
  // Ragged wings behind the body
  g.poly([-40, -40, -170, -120, -150, -60, -175, -20, -130, 0, -60, 20]).fill(ABYSS_DARK);
  g.poly([40, -40, 170, -120, 150, -60, 175, -20, 130, 0, 60, 20]).fill(ABYSS_DARK);
  // Hunched body and arms
  g.roundRect(-78, -40, 156, 140, 46).fill(ABYSS);
  g.roundRect(-118, -10, 44, 100, 20).fill(ABYSS_DARK);
  g.roundRect(74, -10, 44, 100, 20).fill(ABYSS_DARK);
  // Clawed hands
  for (const x of [-96, 96]) {
    for (const dx of [-14, 0, 14]) {
      g.moveTo(x + dx, 86)
        .lineTo(x + dx * 1.4, 110)
        .stroke({ width: 5, color: ABYSS_LIGHT });
    }
  }
  // Domed head
  g.ellipse(0, -84, 62, 56).fill(ABYSS_LIGHT);
  g.ellipse(-18, -104, 22, 14).fill({ color: 0xffffff, alpha: 0.06 });
  // Face tentacles, curling down over the chest
  const tentacles: [number, number][] = [
    [-34, -14],
    [-18, 10],
    [-4, 24],
    [10, 22],
    [24, 8],
    [38, -10],
  ];
  for (const [x, curl] of tentacles) {
    g.moveTo(x * 0.8, -50)
      .bezierCurveTo(x * 1.1, 0, x + curl, 30, x + curl * 0.6, 64)
      .stroke({ width: 10, color: ABYSS_LIGHT, cap: "round" });
  }
  return g;
}

function drawDeepOneEyes(g: Graphics): void {
  g.ellipse(-24, -88, 9, 5).fill(ELDRITCH);
  g.ellipse(24, -88, 9, 5).fill(ELDRITCH);
  g.ellipse(-24, -88, 18, 11).fill({ color: ELDRITCH, alpha: 0.18 });
  g.ellipse(24, -88, 18, 11).fill({ color: ELDRITCH, alpha: 0.18 });
}
