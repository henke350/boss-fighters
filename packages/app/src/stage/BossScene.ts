/**
 * The animated part of the boss stage (PixiJS). Uses the boss's pictures from the asset pack
 * (idle, hurt, enraged, defeated) when there are any; otherwise placeholder art drawn in code,
 * so nothing from the original app is ever needed. Our position rules show here too: flying,
 * diving (water and tentacles) and burrowing (an earth mound and tunnel ticks). The tentacles
 * use the pack's guard pictures too when it has any: the scene bends each picture as it sways.
 */
import type { BossPosition, DamageType, GameEvent } from "@bfc/engine";
import {
  Application,
  Assets,
  Container,
  Graphics,
  MeshSimple,
  Sprite,
  Text,
  type Texture,
  type Ticker,
} from "pixi.js";
// The exe's security policy forbids building code from strings (no 'unsafe-eval'), which Pixi's
// WebGL renderer does by default; this module swaps in versions that don't need it.
import "pixi.js/unsafe-eval";
import { POSES, type BossArt, type Pose } from "../assets/packs";

export const DAMAGE_COLOR: Record<DamageType | "poison" | "direct", number> = {
  melee: 0xd0603f,
  ranged: 0x86ad55,
  magic: 0x9d83e3,
  poison: 0xbac24c,
  direct: 0xe9e4d8,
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
const SOIL = 0x5a3f2b;
const SOIL_DARK = 0x33251a;
const SOIL_LIGHT = 0x8a6a4a;
const MOLE = 0x3a3233;
const MOLE_DARK = 0x262021;
const MOLE_LIGHT = 0x5b5052;
const NOSE = 0xe7909a;
const NOSE_DARK = 0xb85d6c;
const CLAW = 0xe2d6bd;
const TICK = 0x6b2e28;
const TICK_LIGHT = 0x9a4a3c;
const KISS = 0xf29bc4;
const VELVET = 0x4a1f3d;
const VELVET_DARK = 0x2e1226;
const VELVET_LIGHT = 0x7a3563;
const SKIN = 0xc98a8f;
const HAIR = 0x1d1420;
const HORN = 0x2a2226;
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
/**
 * Pictured tentacles stand closer in, beside the boss's head: further out they would be behind the
 * stage's life and shield panels.
 */
const PICTURE_SPOTS = [-95, 100, -150, 155, -205, 210] as const;
/** Tints for the moment the boss is hit or enrages. */
const HIT_FLASH = 0xffc9b8;

/** Height of the boss figure in scene units, before fitting it to the stage. */
const FIGURE_HEIGHT = 300;
/**
 * How much of the figure's height the stage shows. A boss picture has at least a tenth of empty
 * margin above and below (measured on every picture in the default pack), so it may be a fifth
 * taller than the stage and stand a little higher: the painted boss then fills the stage from top
 * to bottom. A drawn stand-in has no margin and is fitted whole.
 */
const PICTURE_FIT = { shown: 250, ground: 0.52 } as const;
const DRAWN_FIT = { shown: FIGURE_HEIGHT, ground: 0.56 } as const;
/** The largest the figure is drawn, as a multiple of scene units: a 1024 px picture stays sharp. */
const MAX_SCALE = 3.2;
/** How long the hurt pose shows after a hit, in ticker frames (about 60 per second). */
const HURT_FRAMES = 40;

/** Which code-drawn figure stands in for a boss without pictures. */
export type Placeholder = "golem" | "deep-one" | "wyvern" | "mole" | "succubus" | "djinn";

export interface SceneOptions {
  readonly art: BossArt | null;
  readonly placeholder: Placeholder;
}

/** A pictured tentacle: how tall it stands in scene units, and how many slices bend it. */
const TENTACLE_HEIGHT = 140;
const TENTACLE_SLICES = 16;

/** Where a sunk boss is: under water (tentacles) or underground (tunnel ticks). */
type Below = "water" | "underground";

/** One guard drawn around a sunk boss: a tentacle in the water, a tick on the earth. */
interface Guard {
  readonly view: Graphics;
  /** The tentacle's picture as a bendable strip; null when it is drawn in code. */
  readonly strip: MeshSimple | null;
  readonly kind: Below;
  readonly spot: number;
  readonly phase: number;
  /** 0 → 1 as it rises out of the water or crawls out of its hole. */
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
  /** Sunk layers: the figure is masked at the water (or earth) line, guards and surface on top. */
  readonly #mask = new Graphics();
  readonly #guardLayer = new Container();
  readonly #water = new Graphics();
  #guards: Guard[] = [];
  /** Where the boss is sunk now, if anywhere; `#below` remembers the last place for the way up. */
  #sunk: Below | null = null;
  #below: Below = "water";
  /** 0 above water or ground, 1 fully sunk; eases between the two. */
  #sink = 0;
  /** A charged attack under way: the figure glows and sparks. */
  #charging = false;
  readonly #calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  readonly #options: SceneOptions;
  #sprite: Sprite | null = null;
  #textures: Partial<Record<Pose, Texture>> = {};
  #guardTextures: Texture[] = [];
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
    } else if (this.#options.placeholder === "mole") {
      this.#figure.addChild(drawMole(), this.#eyes);
      drawMoleEyes(this.#eyes);
    } else if (this.#options.placeholder === "djinn") {
      this.#figure.addChild(drawDjinn(), this.#eyes);
      drawDjinnEyes(this.#eyes);
    } else if (this.#options.placeholder === "succubus") {
      this.#figure.addChild(drawSuccubus(), this.#eyes);
      drawSuccubusEyes(this.#eyes);
    } else if (this.#options.placeholder === "deep-one") {
      this.#figure.addChild(drawDeepOne(), this.#eyes);
      drawDeepOneEyes(this.#eyes);
    } else {
      this.#figure.addChild(drawGolem(), this.#eyes);
      drawGolemEyes(this.#eyes);
    }
    this.#shadow.alpha = 0;
    this.#app.stage.addChild(this.#shadow, this.#figure, this.#water, this.#guardLayer);
    this.#app.stage.addChild(this.#mask);
    this.#figure.mask = this.#mask;
    this.#app.ticker.add(this.#tick);
  }

  /** Load every pose picture. A picture that fails to load is skipped (placeholder instead). */
  async #loadArt(): Promise<void> {
    const poses = this.#options.art?.poses ?? {};
    const guards = await Promise.all(
      (this.#options.art?.guards ?? []).map((url) =>
        Assets.load<Texture>(url).catch((error: unknown) => {
          console.warn("Could not load a guard picture", error);
          return null;
        }),
      ),
    );
    this.#guardTextures = guards.filter((texture) => texture !== null);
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
   * sinks below the water line and a burrowing one into an earth mound, unless it has a picture
   * of itself there.
   */
  setPosition(position: BossPosition): void {
    const flying = position === "air";
    if (this.#flying && !flying && !this.#calm) this.#shake = 12;
    if (this.#sunk === "underground" && position !== "underground" && !this.#calm && this.#ready) {
      this.#shake = 14;
      this.#splash(0, SOIL_LIGHT, 40);
    }
    this.#flying = flying;
    this.#sunk = position === "water" || position === "underground" ? position : null;
    if (this.#sunk) this.#below = this.#sunk;
  }

  /** A charged attack is under way (our rule): the boss glows until it goes off or breaks. */
  setCharging(charging: boolean): void {
    this.#charging = charging;
  }

  /** The guards' life, in order: new ones rise, cut ones (life 0) or missing ones drop. */
  setGuards(lives: readonly number[]): void {
    if (lives.length > 0 && this.#guards.every((g) => g.drop > 0)) {
      for (const guard of this.#guards) {
        guard.view.destroy();
        guard.strip?.destroy();
      }
      this.#guards = lives.map((_, index) => {
        const view = new Graphics();
        const texture =
          this.#below === "water"
            ? this.#guardTextures[index % Math.max(1, this.#guardTextures.length)]
            : undefined;
        const strip = texture ? tentacleStrip(texture) : null;
        if (strip) this.#guardLayer.addChild(strip);
        this.#guardLayer.addChild(view);
        const spots = strip ? PICTURE_SPOTS : GUARD_SPOTS;
        const spot = spots[index % spots.length] ?? 0;
        return {
          view,
          strip,
          kind: this.#below,
          spot,
          phase: index * 1.7,
          rise: this.#calm ? 1 : 0,
          drop: 0,
        };
      });
    }
    this.#guards.forEach((guard, index) => {
      const life = lives[index] ?? 0;
      if (life <= 0 && guard.drop === 0) {
        guard.drop = 0.001;
        if (!this.#calm && this.#ready) {
          this.#splash(guard.spot, guard.kind === "water" ? FOAM : SOIL_LIGHT);
        }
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
        const spot = this.#guards[event.index]?.spot ?? 0;
        this.#floater(`−${event.amount}`, FOAM, delay, 0.8, spot);
        delay += 160;
      } else if (event.type === "bossEnraged") {
        this.#rage(delay);
      } else if (event.type === "charmedHit") {
        this.#floater(event.healed > 0 ? `+${event.healed} ♥` : "♥", KISS, delay, 0.9);
        delay += 200;
      } else if (event.type === "bossHealed") {
        this.#floater(`+${event.amount}`, ELDRITCH, delay, 0.9);
        delay += 200;
      } else if (event.type === "chargeUnleashed") {
        this.#rage(delay);
      } else if (event.type === "won") {
        this.#defeated = 0.001;
        this.#burst(BURST_COLOR[this.#options.placeholder], 40);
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

  /** Spray where a tentacle falls back into the water, or dirt where a tick is squashed. */
  #splash(spot: number, color = FOAM, count = 18): void {
    const { width } = this.#app.screen;
    const scale = this.#scale();
    const x = width / 2 + spot * scale;
    const y = this.#ground() + WATER_LINE * scale;
    const spread = count > 20 ? 160 : 30;
    for (let i = 0; i < count; i++) {
      const drop = new Graphics().circle(0, 0, 2 + Math.random() * 3).fill(color);
      drop.position.set(x + (Math.random() - 0.5) * spread, y);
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

  #fit(): typeof PICTURE_FIT | typeof DRAWN_FIT {
    return this.#textures.idle ? PICTURE_FIT : DRAWN_FIT;
  }

  #scale(): number {
    const { width, height } = this.#app.screen;
    return Math.min(MAX_SCALE, height / this.#fit().shown, width / 340);
  }

  /** Where the middle of a standing boss is, in pixels from the top of the stage. */
  #ground(): number {
    return this.#app.screen.height * this.#fit().ground;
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
        const { width } = this.#app.screen;
        const scale = this.#scale();
        label.position.set(width / 2 + spot * scale, this.#ground() - 60 * scale);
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
    if (this.#sunk === "water" && t.submerged) return t.submerged;
    if (this.#sunk === "underground" && t.burrowed) return t.burrowed;
    if (this.#enraged && t.enraged) return t.enraged;
    return t.idle;
  }

  readonly #tick = (ticker: Ticker): void => {
    const { width } = this.#app.screen;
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
    const ground = this.#ground();
    // Under water or underground: sink below the line (a picture of it there stays in place).
    const ownPicture = this.#sunk === "water" ? this.#textures.submerged : this.#textures.burrowed;
    const sinkTarget = this.#sunk && this.#defeated === 0 && !ownPicture ? 1 : 0;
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
    // Charging: a slow ember pulse, with sparks drifting up.
    const glow = this.#charging && !this.#calm && Math.sin(t * 4) > 0.2;
    this.#figure.tint = this.#flash > 0 ? this.#flashColor : glow ? 0xffd9a0 : rage;
    if (this.#charging && !this.#calm && Math.random() < 0.25 * ticker.deltaTime) this.#spark();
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

    this.#drawGuards(width, ground + WATER_LINE * scale, scale, t, ticker.deltaTime);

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

  /** One ember drifting up from a charging boss. */
  #spark(): void {
    const { x, y } = this.#figure.position;
    const ember = new Graphics().circle(0, 0, 1.5 + Math.random() * 2.5).fill(EMBER);
    ember.position.set(x + (Math.random() - 0.5) * 200, y + (Math.random() - 0.3) * 120);
    this.#app.stage.addChild(ember);
    const life = 50 + Math.random() * 40;
    this.#particles.push({
      view: ember,
      vx: 0,
      vy: -1 - Math.random(),
      life,
      maxLife: life,
      gravity: 0,
    });
  }

  /** The mask that hides the sunk part of the figure, and the surface (water or earth) over it. */
  #drawWater(width: number, line: number, scale: number, t: number): void {
    const { height } = this.#app.screen;
    // A picture of the boss down there brings its own surface: no mask, nothing drawn over it.
    const shown = this.#sink > 0.01;
    this.#mask
      .clear()
      .rect(0, 0, width, shown ? line : height)
      .fill(0xffffff);
    this.#water.clear();
    if (!shown) return;
    const alpha = Math.min(1, this.#sink * 1.4);
    if (this.#below === "underground") {
      this.#drawMound(width, line, scale, alpha);
      return;
    }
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

  /** Churned earth over a burrowed boss, with a hole for each tunnel tick. */
  #drawMound(width: number, line: number, scale: number, alpha: number): void {
    const { height } = this.#app.screen;
    const g = this.#water;
    g.rect(0, line, width, height - line).fill({ color: SOIL_DARK, alpha: 0.7 * alpha });
    g.ellipse(width / 2, line + 6 * scale, 210 * scale, 40 * scale).fill({ color: SOIL, alpha });
    for (const [dx, dy, r] of MOUND_CLODS) {
      g.circle(width / 2 + dx * scale, line + dy * scale, r * scale).fill({
        color: dx % 20 === 0 ? SOIL_LIGHT : SOIL,
        alpha,
      });
    }
    for (const guard of this.#guards) {
      if (guard.kind !== "underground") continue;
      g.ellipse(width / 2 + guard.spot * scale, line + 4 * scale, 22 * scale, 7 * scale).fill({
        color: SOIL_DARK,
        alpha,
      });
    }
  }

  #drawGuards(width: number, line: number, scale: number, t: number, dt: number): void {
    for (const guard of this.#guards) {
      guard.view.clear();
      if (guard.strip) guard.strip.visible = guard.drop < 1;
      if (guard.drop >= 1) continue;
      guard.rise = Math.min(1, guard.rise + dt * 0.03);
      if (guard.drop > 0) guard.drop = this.#calm ? 1 : Math.min(1, guard.drop + dt * 0.04);
      if (guard.kind === "underground") this.#drawTick(guard, width, line, scale, t);
      else if (guard.strip) this.#bendTentacle(guard, guard.strip, width, line, scale, t);
      else this.#drawTentacle(guard, width, line, scale, t);
    }
  }

  /** A tunnel tick: scuttles by its hole, and is squashed flat when it's down. */
  #drawTick(tick: Guard, width: number, line: number, scale: number, t: number): void {
    const g = tick.view;
    const scuttle = this.#calm ? 0 : Math.sin(t * 2.4 + tick.phase) * 14 * (1 - tick.drop);
    const x = width / 2 + (tick.spot + scuttle) * scale;
    const size = scale * (0.4 + 0.6 * tick.rise);
    const squash = 1 - tick.drop * 0.75;
    const y = line - 12 * size * squash;
    const step = this.#calm ? 0 : Math.sin(t * 14 + tick.phase) * 3;
    for (const side of [-1, 1]) {
      for (let leg = 0; leg < 4; leg++) {
        const lx = x + (leg - 1.5) * 7 * size;
        const kick = (leg % 2 ? step : -step) * size;
        g.moveTo(lx, y)
          .lineTo(lx + side * 4 * size + kick, y + side * 13 * size * squash)
          .stroke({ width: 2.5 * size, color: TICK, cap: "round" });
      }
    }
    g.ellipse(x, y, 20 * size, 13 * size * squash).fill(TICK);
    g.ellipse(x - 5 * size, y - 4 * size * squash, 9 * size, 5 * size * squash).fill(TICK_LIGHT);
    const face = tick.spot < 0 ? 1 : -1;
    g.circle(x + face * 20 * size, y, 6 * size * squash).fill(TICK);
    g.circle(x + face * 22 * size, y - 2 * size, 1.6 * size).fill(EMBER);
    g.alpha = 1 - tick.drop * 0.5;
  }

  /**
   * A tentacle from a picture: the tip comes out of the water first, the whole of it sways, and
   * it slides back under when cut. The picture is cut into slices that follow the same curve as
   * the code-drawn tentacle, so nothing is ever stretched.
   */
  #bendTentacle(
    tentacle: Guard,
    strip: MeshSimple,
    width: number,
    line: number,
    scale: number,
    t: number,
  ): void {
    const texture = strip.texture;
    /** How much of the picture is above the water, from the tip down. */
    const shown = tentacle.rise * (1 - tentacle.drop);
    const full = TENTACLE_HEIGHT * scale;
    const half = (full * texture.width) / texture.height / 2;
    const baseX = width / 2 + tentacle.spot * scale;
    const side = tentacle.spot < 0 ? -1 : 1;
    const sway = this.#calm ? 0 : 1;
    const centre = (height: number): [number, number] => {
      const curl = Math.sin(t * 1.8 + tentacle.phase + height * 3.2) * 24 * height * sway;
      return [baseX + (curl + side * height * height * 30) * scale, line - full * height];
    };
    const vertices = strip.vertices;
    const uvs = strip.geometry.uvs;
    for (let k = 0; k <= TENTACLE_SLICES; k++) {
      const height = (k / TENTACLE_SLICES) * shown;
      const [x, y] = centre(height);
      const [ax, ay] = centre(Math.max(0, height - 0.02));
      const [bx, by] = centre(height + 0.02);
      const along = Math.hypot(bx - ax, by - ay) || 1;
      // Across the tentacle: at right angles to the way it runs here.
      const nx = (-(by - ay) / along) * half;
      const ny = ((bx - ax) / along) * half;
      const i = k * 4;
      vertices[i] = x - nx;
      vertices[i + 1] = y - ny;
      vertices[i + 2] = x + nx;
      vertices[i + 3] = y + ny;
      // The picture's top row is the tip; tentacles on the left are mirrored.
      const v = shown - height;
      uvs[i] = side < 0 ? 1 : 0;
      uvs[i + 1] = v;
      uvs[i + 2] = side < 0 ? 0 : 1;
      uvs[i + 3] = v;
    }
    strip.vertices = vertices;
    strip.geometry.uvs = uvs;
    strip.alpha = 1 - tentacle.drop * 0.6;
    // Foam where it breaks the water, which also hides the picture's cut edge.
    const lap = this.#calm ? 0 : Math.sin(t * 2.6 + tentacle.phase) * 2 * scale;
    tentacle.view
      .ellipse(baseX, line + 2 * scale, half * 1.25 + lap, 6 * scale)
      .fill({ color: FOAM, alpha: 0.4 * (1 - tentacle.drop) });
    tentacle.view
      .ellipse(baseX, line + 3 * scale, half * 0.9 - lap, 3.5 * scale)
      .fill({ color: WATER, alpha: 0.75 * (1 - tentacle.drop) });
  }

  /** A tentacle drawn in code: rises, sways, and drops back into the water when cut. */
  #drawTentacle(tentacle: Guard, width: number, line: number, scale: number, t: number): void {
    const g = tentacle.view;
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

/** A tentacle picture as a strip of slices the scene can bend (see `#bendTentacle`). */
function tentacleStrip(texture: Texture): MeshSimple {
  const points = (TENTACLE_SLICES + 1) * 2;
  const indices = new Uint32Array(TENTACLE_SLICES * 6);
  for (let k = 0; k < TENTACLE_SLICES; k++) {
    const a = k * 2;
    indices.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], k * 6);
  }
  return new MeshSimple({
    texture,
    vertices: new Float32Array(points * 2),
    uvs: new Float32Array(points * 2),
    indices,
  });
}

/** Earth clods around the burrow: x, y from the middle of the mound, radius. */
const MOUND_CLODS = [
  [-200, 4, 12],
  [-150, -14, 16],
  [-95, -26, 13],
  [-40, -32, 18],
  [25, -30, 15],
  [85, -24, 17],
  [140, -12, 13],
  [195, 2, 14],
] as const;

const DJINN_SKIN = 0x2f8f9d;
const DJINN_DARK = 0x1c5a66;
const DJINN_GOLD = 0xe0b040;
const DJINN_SILK = 0x6a3fa0;

const BURST_COLOR: Record<Placeholder, number> = {
  golem: STONE_LIGHT,
  "deep-one": ABYSS_LIGHT,
  wyvern: ASH_LIGHT,
  mole: SOIL_LIGHT,
  succubus: KISS,
  djinn: DJINN_GOLD,
};

/**
 * The Gambler Djinn: a broad-shouldered genie rising out of a smoke tail, arms crossed, in a
 * jewelled turban and gold bracers, with a coin floating over one shoulder (original
 * placeholder art).
 */
function drawDjinn(): Graphics {
  const g = new Graphics();
  // Smoke tail, curling down to a point
  g.poly([-60, 40, 60, 40, 40, 100, 5, 150, 30, 185, -15, 160, -45, 100]).fill(DJINN_DARK);
  g.poly([-40, 40, 40, 40, 22, 95, -8, 135, -28, 95]).fill({ color: DJINN_SKIN, alpha: 0.6 });
  // Sash and torso
  g.roundRect(-70, 20, 140, 30, 10).fill(DJINN_SILK);
  g.poly([-95, -70, 95, -70, 70, 25, -70, 25]).fill(DJINN_SKIN);
  // Crossed arms with gold bracers
  g.roundRect(-100, -40, 200, 34, 16).fill(DJINN_DARK);
  g.roundRect(-104, -42, 30, 38, 8).fill(DJINN_GOLD);
  g.roundRect(74, -42, 30, 38, 8).fill(DJINN_GOLD);
  // Head, pointed beard, turban with a jewel
  g.circle(0, -100, 34).fill(DJINN_SKIN);
  g.poly([-16, -76, 16, -76, 0, -48]).fill(DJINN_DARK);
  g.ellipse(0, -128, 46, 26).fill(DJINN_SILK);
  g.circle(0, -146, 16).fill(DJINN_SILK);
  g.circle(0, -126, 8).fill(DJINN_GOLD);
  // A lucky coin over his shoulder
  g.circle(130, -110, 16).fill(DJINN_GOLD);
  g.circle(130, -110, 9).fill({ color: 0xfff2c0, alpha: 0.7 });
  return g;
}

/** Narrow, gleaming gold eyes: he knows the odds. */
function drawDjinnEyes(g: Graphics): void {
  for (const x of [-12, 12]) {
    g.ellipse(x, -102, 7, 3).fill(DJINN_GOLD);
    g.circle(x, -102, 1.6).fill(DJINN_DARK);
  }
}

/**
 * The Succubus: bat wings, curled horns, long dark hair and a floor-length velvet gown, with a
 * heart-tipped tail (original placeholder art).
 */
function drawSuccubus(): Graphics {
  const g = new Graphics();
  // Bat wings behind her: bony fingers with membranes between them
  for (const side of [-1, 1]) {
    const s = side;
    g.poly([
      s * 20,
      -60,
      s * 190,
      -150,
      s * 175,
      -95,
      s * 205,
      -60,
      s * 160,
      -40,
      s * 175,
      5,
      s * 110,
      -10,
      s * 60,
      20,
    ]).fill(VELVET_DARK);
    for (const [x, y] of [
      [190, -150],
      [205, -60],
      [175, 5],
    ] as const) {
      g.moveTo(s * 20, -60)
        .lineTo(s * x, y)
        .stroke({ width: 4, color: VELVET_LIGHT });
    }
  }
  // Tail curling out to one side, heart-tipped
  g.moveTo(30, 90)
    .bezierCurveTo(110, 140, 170, 90, 150, 40)
    .stroke({ width: 7, color: VELVET_DARK, cap: "round" });
  g.circle(144, 30, 9).fill(KISS);
  g.circle(158, 30, 9).fill(KISS);
  g.poly([135, 34, 167, 34, 151, 54]).fill(KISS);
  // Floor-length gown, flaring at the hem
  g.poly([-34, -30, 34, -30, 70, 130, -70, 130]).fill(VELVET);
  g.poly([-10, -30, 10, -30, 26, 130, -6, 130]).fill({ color: VELVET_LIGHT, alpha: 0.4 });
  g.ellipse(0, 130, 72, 12).fill(VELVET_DARK);
  // Shoulders, arms on her hips, neck
  g.roundRect(-40, -56, 80, 34, 14).fill(VELVET);
  for (const side of [-1, 1]) {
    g.moveTo(side * 38, -44)
      .lineTo(side * 62, -8)
      .lineTo(side * 30, 10)
      .stroke({ width: 11, color: SKIN, cap: "round", join: "round" });
  }
  g.roundRect(-9, -76, 18, 24, 6).fill(SKIN);
  // Long hair behind the head, then the face
  g.ellipse(0, -96, 40, 34).fill(HAIR);
  g.roundRect(-38, -100, 22, 74, 10).fill(HAIR);
  g.roundRect(16, -100, 22, 74, 10).fill(HAIR);
  g.ellipse(0, -96, 25, 30).fill(SKIN);
  g.ellipse(0, -122, 30, 14).fill(HAIR);
  // Curled horns
  for (const side of [-1, 1]) {
    g.moveTo(side * 16, -120)
      .bezierCurveTo(side * 30, -150, side * 56, -146, side * 50, -124)
      .stroke({ width: 12, color: HORN, cap: "round" });
  }
  // A small smile
  g.moveTo(-8, -80)
    .quadraticCurveTo(0, -74, 8, -80)
    .stroke({ width: 3, color: KISS, cap: "round" });
  return g;
}

/** Dark almond eyes with a pink glow, a little narrowed. */
function drawSuccubusEyes(g: Graphics): void {
  for (const x of [-10, 10]) {
    g.circle(x, -99, 10).fill({ color: KISS, alpha: 0.25 });
    g.ellipse(x, -99, 6, 3.5).fill(HAIR);
    g.circle(x, -99, 2).fill(KISS);
  }
}

/**
 * Old Starnose: a colossal star-nosed mole, hunched over huge digging claws, with the fleshy
 * star of 22 feelers on its snout (original placeholder art).
 */
function drawMole(): Graphics {
  const g = new Graphics();
  // Stubby tail and hind feet
  g.moveTo(80, 100)
    .bezierCurveTo(140, 120, 160, 90, 170, 60)
    .stroke({ width: 12, color: MOLE_LIGHT, cap: "round" });
  g.ellipse(-60, 128, 30, 14).fill(MOLE_DARK);
  g.ellipse(60, 128, 30, 14).fill(MOLE_DARK);
  // Velvet body, round and low
  g.ellipse(0, 40, 128, 98).fill(MOLE);
  g.ellipse(-36, 6, 64, 40).fill({ color: MOLE_LIGHT, alpha: 0.45 });
  // Huge spade forepaws, turned out, with pale claws
  for (const side of [-1, 1]) {
    const x = side * 122;
    g.ellipse(x, 78, 50, 32).fill(NOSE_DARK);
    g.ellipse(x - side * 6, 72, 40, 22).fill({ color: NOSE, alpha: 0.55 });
    for (let c = 0; c < 5; c++) {
      const cx = x + side * (c * 9 - 16);
      g.moveTo(cx, 98)
        .lineTo(cx + side * (10 + c * 3), 128 - c * 2)
        .stroke({ width: 7, color: CLAW, cap: "round" });
    }
  }
  // Head, sloping into the body
  g.ellipse(0, -62, 74, 60).fill(MOLE);
  g.ellipse(0, -96, 50, 26).fill({ color: MOLE_LIGHT, alpha: 0.35 });
  // The star: 22 fleshy rays around the nostrils, the two lowest ones short
  const cy = -66;
  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2 + Math.PI / 22;
    const low = Math.sin(angle) > 0.95;
    const reach = low ? 30 : 44;
    g.moveTo(Math.cos(angle) * 14, cy + Math.sin(angle) * 14)
      .lineTo(Math.cos(angle) * reach, cy + Math.sin(angle) * reach)
      .stroke({ width: 10, color: i % 2 ? NOSE : NOSE_DARK, cap: "round" });
  }
  g.circle(0, cy, 17).fill(NOSE_DARK);
  g.circle(-6, cy + 2, 3.5).fill(MOLE_DARK);
  g.circle(6, cy + 2, 3.5).fill(MOLE_DARK);
  return g;
}

/** Tiny, nearly blind eyes above the star. */
function drawMoleEyes(g: Graphics): void {
  g.circle(-54, -100, 4).fill(EMBER);
  g.circle(54, -100, 4).fill(EMBER);
  g.circle(-54, -100, 10).fill({ color: EMBER, alpha: 0.2 });
  g.circle(54, -100, 10).fill({ color: EMBER, alpha: 0.2 });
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
