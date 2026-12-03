/**
 * The animated part of the boss stage (PixiJS). Placeholder art drawn in code, so nothing from
 * the original app is needed. M6 replaces it with asset-pack sprites and richer effects.
 */
import type { DamageType, GameEvent } from "@bfc/engine";
import { Application, Container, Graphics, Text, type Ticker } from "pixi.js";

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
  #ready = false;
  #destroyed = false;
  #shake = 0;
  #flash = 0;
  #defeated = 0;

  async mount(host: HTMLElement): Promise<void> {
    await Promise.all([
      this.#app.init({ resizeTo: host, backgroundAlpha: 0, antialias: true }),
      document.fonts.load('48px "IM Fell English SC"').catch(() => undefined),
    ]);
    if (this.#destroyed) {
      this.#app.destroy(true, { children: true });
      return;
    }
    this.#ready = true;
    host.appendChild(this.#app.canvas);
    this.#figure.addChild(drawGolem(), this.#eyes);
    drawEyes(this.#eyes);
    this.#app.stage.addChild(this.#figure);
    this.#app.ticker.add(this.#tick);
  }

  destroy(): void {
    this.#destroyed = true;
    if (this.#ready) this.#app.destroy(true, { children: true });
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
      } else if (event.type === "shieldBroken") {
        this.#burst(DAMAGE_COLOR[event.damageType], 18);
      } else if (event.type === "won") {
        this.#defeated = 0.001;
        this.#burst(STONE_LIGHT, 40);
      }
    }
  }

  /** Back to an undefeated boss, e.g. for a new fight. */
  reset(): void {
    this.#defeated = 0;
    this.#figure.alpha = 1;
    this.#figure.rotation = 0;
  }

  #hit(amount: number, color: number, delay: number): void {
    window.setTimeout(() => {
      if (!this.#ready || this.#destroyed) return;
      this.#shake = this.#calm ? 0 : Math.min(18, 5 + amount * 2);
      this.#flash = 1;
      this.#floater(`−${amount}`, color, 0, 1);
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

  readonly #tick = (ticker: Ticker): void => {
    const { width, height } = this.#app.screen;
    const scale = Math.min(1.1, height / 300, width / 340);
    const t = ticker.lastTime / 1000;
    const breathe = this.#calm ? 0 : Math.sin(t * 1.6) * 0.015;

    const shakeX = this.#shake ? (Math.random() - 0.5) * this.#shake : 0;
    this.#shake = Math.max(0, this.#shake - ticker.deltaTime * 0.9);
    this.#figure.position.set(width / 2 + shakeX, height * 0.56);
    this.#figure.scale.set(scale * (1 - breathe * 0.4), scale * (1 + breathe));

    this.#flash = Math.max(0, this.#flash - ticker.deltaTime * 0.06);
    this.#figure.tint = this.#flash > 0 ? 0xffc9b8 : 0xffffff;
    this.#eyes.alpha = 0.75 + (this.#calm ? 0.25 : Math.sin(t * 3) * 0.25);

    if (this.#defeated > 0 && this.#defeated < 1) {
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

function drawEyes(g: Graphics): void {
  g.circle(-16, -94, 8).fill(EMBER);
  g.circle(16, -94, 8).fill(EMBER);
  g.circle(-16, -94, 16).fill({ color: EMBER, alpha: 0.18 });
  g.circle(16, -94, 16).fill({ color: EMBER, alpha: 0.18 });
}
