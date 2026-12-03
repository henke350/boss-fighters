/**
 * The animated part of the boss stage (PixiJS). Uses the boss's pictures from the asset pack
 * (idle, hurt, enraged, defeated) when there are any; otherwise placeholder art drawn in code,
 * so nothing from the original app is ever needed.
 */
import type { BossPosition, DamageType, GameEvent } from "@bfc/engine";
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
const ASH = 0x77706a;
const ASH_DARK = 0x4d4743;
const ASH_LIGHT = 0x9c9189;
/** How high a flying boss hovers, in scene units, and how far below its middle its feet are. */
const FLIGHT_HEIGHT = 36;
const FEET = 140;
/** How far an underwater boss sinks, and where the water line is, below its middle. */
const SINK_DEPTH = 95;
const WATER_LINE = 70;
const WATER = 0x0f3a3c;
const FOAM = 0xbfe9dd;
/** Where guards (tentacles) rise around the boss, in scene units from its middle. */
const GUARD_SPOTS = [-170, 175, -235, 240, -110, 115] as const;
/** Tints for the moment the boss is hit or enrages. */
const HIT_FLASH = 0xffc9b8;

/** Height of the boss figure in scene units, before fitting it to the stage. */
const FIGURE_HEIGHT = 300;
/** How long the hurt pose shows after a hit, in ticker frames (about 60 per second). */
const HURT_FRAMES = 40;

/** Which code-drawn figure stands in for a boss without pictures. */
export type Placeholder = "golem" | "deep-one" | "wyvern";

export interface SceneOptions {
  readonly art: BossArt | null;
  readonly placeholder: Placeholder;
}

/** One guard (tentacle) drawn around a diving boss. */
interface Tentacle {
  readonly view: Graphics;
  readonly spot: number;
  readonly phase: number;
  /** 0 → 1 as it rises out of the water. */
  rise: number;
  /** 0 while standing; 0 → 1 as it drops back after being cut or sinking. */
  drop: number;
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
  /** Shadow on the ground under a flying boss. */
  readonly #shadow = new Graphics().ellipse(0, 0, 110, 18).fill({ color: 0x000000, alpha: 1 });
  readonly #particles: Particle[] = [];
  /** Under-water layers: the figure is masked at the water line, tentacles and waves on top. */
  readonly #mask = new Graphics();
  readonly #tentacleLayer = new Container();
  readonly #water = new Graphics();
  #tentacles: Tentacle[] = [];
  #underwater = false;
  /** 0 above water, 1 fully sunk; eases between the two. */
  #sink = 0;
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
  #flying = false;
  /** 0 on the ground, 1 fully in the air; eases between the two. */
  #lift = 0;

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
    } else if (this.#options.placeholder === "wyvern") {
      this.#figure.addChild(drawWyvern(), this.#eyes);
      drawWyvernEyes(this.#eyes);
    } else if (this.#options.placeholder === "deep-one") {
      this.#figure.addChild(drawDeepOne(), this.#eyes);
      drawDeepOneEyes(this.#eyes);
    } else {
      this.#figure.addChild(drawGolem(), this.#eyes);
      drawGolemEyes(this.#eyes);
    }
    this.#shadow.alpha = 0;
    this.#app.stage.addChild(this.#shadow, this.#figure, this.#tentacleLayer, this.#water);
    this.#app.stage.addChild(this.#mask);
    this.#figure.mask = this.#mask;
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

  /**
   * Our rules: a flying boss hovers above its shadow and landing shakes the stage; a diving boss
   * sinks below the water line, unless it has a picture of itself under water.
   */
  setPosition(position: BossPosition): void {
    const flying = position === "air";
    if (this.#flying && !flying && !this.#calm) this.#shake = 12;
    this.#flying = flying;
    this.#underwater = position === "water";
  }

  /** The guards' life, in order: new ones rise, cut ones (life 0) or missing ones drop. */
  setGuards(lives: readonly number[]): void {
    if (lives.length > 0 && this.#tentacles.every((t) => t.drop > 0)) {
      for (const tentacle of this.#tentacles) tentacle.view.destroy();
      this.#tentacles = lives.map((_, index) => {
        const view = new Graphics();
        this.#tentacleLayer.addChild(view);
        const spot = GUARD_SPOTS[index % GUARD_SPOTS.length] ?? 0;
        return { view, spot, phase: index * 1.7, rise: this.#calm ? 1 : 0, drop: 0 };
      });
    }
    this.#tentacles.forEach((tentacle, index) => {
      const life = lives[index] ?? 0;
      if (life <= 0 && tentacle.drop === 0) {
        tentacle.drop = 0.001;
        if (!this.#calm) this.#splash(tentacle.spot);
      }
    });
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
      } else if (event.type === "guardDamaged") {
        const spot = this.#tentacles[event.index]?.spot ?? 0;
        this.#floater(`−${event.amount}`, FOAM, delay, 0.8, spot);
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

  /** Spray where a tentacle falls back into the water. */
  #splash(spot: number): void {
    const { width, height } = this.#app.screen;
    const scale = this.#scale();
    const x = width / 2 + spot * scale;
    const y = height * 0.56 + WATER_LINE * scale;
    for (let i = 0; i < 18; i++) {
      const drop = new Graphics().circle(0, 0, 2 + Math.random() * 3).fill(FOAM);
      drop.position.set(x + (Math.random() - 0.5) * 30, y);
      this.#app.stage.addChild(drop);
      this.#particles.push({
        view: drop,
        vx: (Math.random() - 0.5) * 3,
        vy: -2 - Math.random() * 3,
        life: 40,
        maxLife: 40,
        gravity: 0.18,
      });
    }
  }

  #scale(): number {
    const { width, height } = this.#app.screen;
    return Math.min(1.1, height / 300, width / 340);
  }

  #floater(text: string, color: number, delay: number, size: number, spot?: number): void {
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
      if (spot === undefined) {
        label.position.set(x + (Math.random() - 0.5) * 120, y - 60 * this.#figure.scale.y);
      } else {
        const { width, height } = this.#app.screen;
        const scale = this.#scale();
        label.position.set(width / 2 + spot * scale, height * 0.56 - 60 * scale);
      }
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
    if (this.#flying && t.flying) return t.flying;
    if (this.#underwater && t.submerged) return t.submerged;
    if (this.#enraged && t.enraged) return t.enraged;
    return t.idle;
  }

  readonly #tick = (ticker: Ticker): void => {
    const { width, height } = this.#app.screen;
    const scale = this.#scale();
    const t = ticker.lastTime / 1000;
    const breathe = this.#calm || this.#defeated > 0 ? 0 : Math.sin(t * 1.6) * 0.015;

    const shakeX = this.#shake ? (Math.random() - 0.5) * this.#shake : 0;
    this.#shake = Math.max(0, this.#shake - ticker.deltaTime * 0.9);
    this.#hurt = Math.max(0, this.#hurt - ticker.deltaTime);
    // Flying: rise, bob and beat the wings; the shadow stays on the ground and shrinks.
    // A picture of the boss in the air already shows it flying, so only drawn figures rise.
    const target = this.#flying && this.#defeated === 0 && !this.#textures.flying ? 1 : 0;
    this.#lift += (target - this.#lift) * Math.min(1, ticker.deltaTime * (target ? 0.04 : 0.12));
    const lift = this.#lift;
    const bob = this.#calm ? 0 : Math.sin(t * 2.2) * 8 * lift;
    const flap = this.#calm ? 0 : Math.sin(t * 6) * 0.035 * lift;
    const ground = height * 0.56;
    // Under water: sink below the water line (a picture of it under water stays in place).
    const sinkTarget =
      this.#underwater && this.#defeated === 0 && !this.#textures.submerged ? 1 : 0;
    this.#sink = this.#calm
      ? sinkTarget
      : this.#sink + (sinkTarget - this.#sink) * Math.min(1, ticker.deltaTime * 0.05);
    const sinkY = SINK_DEPTH * this.#sink * scale;
    this.#figure.position.set(
      width / 2 + shakeX,
      ground - (FLIGHT_HEIGHT * lift + bob) * scale + sinkY,
    );
    this.#drawWater(width, ground + WATER_LINE * scale, scale, t);
    this.#figure.scale.set(scale * (1 - breathe * 0.4 + flap), scale * (1 + breathe - flap * 0.5));
    this.#shadow.position.set(width / 2, ground + FEET * scale);
    this.#shadow.scale.set(scale * (1 - lift * 0.35), scale * (1 - lift * 0.35));
    this.#shadow.alpha = 0.4 * lift;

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

    this.#drawTentacles(width, ground + WATER_LINE * scale, scale, t, ticker.deltaTime);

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

  /** The mask that hides the sunk part of the figure, and the water surface over it. */
  #drawWater(width: number, line: number, scale: number, t: number): void {
    const { height } = this.#app.screen;
    // A picture of the boss under water brings its own water: no mask, nothing drawn over it.
    const shown = this.#sink > 0.01;
    this.#mask
      .clear()
      .rect(0, 0, width, shown ? line : height)
      .fill(0xffffff);
    this.#water.clear();
    if (!shown) return;
    const alpha = Math.min(1, this.#sink * 1.4);
    const wave = this.#calm ? 0 : Math.sin(t * 1.3) * 3;
    this.#water
      .rect(0, line + wave * scale, width, height - line)
      .fill({ color: WATER, alpha: 0.55 * alpha });
    this.#water
      .moveTo(0, line + wave * scale)
      .lineTo(width, line + wave * scale)
      .stroke({ width: 2, color: FOAM, alpha: 0.5 * alpha });
    // Rings spreading from where the boss went under.
    for (let i = 0; i < (this.#calm ? 1 : 3); i++) {
      const grow = this.#calm ? 0.5 : (t * 0.35 + i / 3) % 1;
      this.#water
        .ellipse(width / 2, line + wave * scale, (60 + grow * 170) * scale, (8 + grow * 18) * scale)
        .stroke({ width: 2, color: FOAM, alpha: 0.4 * (1 - grow) * alpha });
    }
  }

  /** Tentacles: rise, sway, and drop back into the water when cut. */
  #drawTentacles(width: number, line: number, scale: number, t: number, dt: number): void {
    for (const tentacle of this.#tentacles) {
      const g = tentacle.view.clear();
      if (tentacle.drop >= 1) continue;
      tentacle.rise = Math.min(1, tentacle.rise + dt * 0.03);
      if (tentacle.drop > 0)
        tentacle.drop = this.#calm ? 1 : Math.min(1, tentacle.drop + dt * 0.04);
      const length = 120 * scale * tentacle.rise * (1 - tentacle.drop);
      const baseX = width / 2 + tentacle.spot * scale;
      const side = tentacle.spot < 0 ? -1 : 1;
      const sway = this.#calm ? 0 : 1;
      const steps = 14;
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        const curl = Math.sin(t * 1.8 + tentacle.phase + f * 3.2) * 22 * f * sway;
        const x = baseX + (curl + side * f * f * 26) * scale;
        const y = line - length * f;
        const radius = Math.max(2, (18 - 13 * f) * scale);
        g.circle(x, y, radius).fill(k % 2 ? ABYSS : ABYSS_LIGHT);
        if (k > 2 && k < steps - 2 && k % 3 === 0) {
          g.circle(x - side * radius * 0.45, y, radius * 0.28).fill({
            color: ELDRITCH,
            alpha: 0.5,
          });
        }
      }
      g.alpha = 1 - tentacle.drop * 0.6;
    }
  }
}

/** A wyvern of ash and embers, wings spread (original placeholder art). */
function drawWyvern(): Graphics {
  const g = new Graphics();
  // Wings: bony arms with membranes
  g.poly([-30, -40, -200, -130, -180, -70, -205, -30, -150, -10, -120, 30, -50, 20]).fill(ASH_DARK);
  g.poly([30, -40, 200, -130, 180, -70, 205, -30, 150, -10, 120, 30, 50, 20]).fill(ASH_DARK);
  g.moveTo(-30, -40).lineTo(-200, -130).stroke({ width: 6, color: ASH_LIGHT });
  g.moveTo(30, -40).lineTo(200, -130).stroke({ width: 6, color: ASH_LIGHT });
  // Tail curling down to one side, ember-tipped
  g.moveTo(10, 80)
    .bezierCurveTo(60, 130, 130, 110, 150, 70)
    .stroke({ width: 16, color: ASH, cap: "round" });
  g.poly([150, 70, 172, 50, 162, 86]).fill(EMBER);
  // Body with a glowing belly, legs and neck
  g.ellipse(0, 30, 62, 72).fill(ASH);
  g.ellipse(0, 46, 34, 44).fill({ color: EMBER, alpha: 0.25 });
  g.roundRect(-46, 80, 26, 46, 10).fill(ASH_DARK);
  g.roundRect(20, 80, 26, 46, 10).fill(ASH_DARK);
  g.roundRect(-18, -70, 36, 70, 16).fill(ASH);
  // Horned head
  g.roundRect(-34, -112, 68, 46, 18).fill(ASH_LIGHT);
  g.poly([-26, -108, -44, -140, -14, -112]).fill(ASH_DARK);
  g.poly([26, -108, 44, -140, 14, -112]).fill(ASH_DARK);
  return g;
}

function drawWyvernEyes(g: Graphics): void {
  g.circle(-14, -92, 6).fill(EMBER);
  g.circle(14, -92, 6).fill(EMBER);
  g.circle(-14, -92, 13).fill({ color: EMBER, alpha: 0.2 });
  g.circle(14, -92, 13).fill({ color: EMBER, alpha: 0.2 });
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
