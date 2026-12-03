/**
 * App entry point. M0: an empty Pixi stage that proves rendering and the engine import work.
 */
import { Application, Container, Text } from "pixi.js";
import { ACTIONS_PER_ROUND, ROUND_PHASES } from "@bfc/engine";

async function start(): Promise<void> {
  const app = new Application();
  await app.init({ background: "#14101c", resizeTo: window, antialias: true });
  document.body.appendChild(app.canvas);

  const title = new Text({
    text: "Boss Fight Companion",
    style: {
      fill: "#f2e6ff",
      fontFamily: "system-ui, sans-serif",
      fontSize: 48,
      fontWeight: "700",
    },
  });
  const status = new Text({
    text: `Engine ready: ${ROUND_PHASES.length} phases per round, ${ACTIONS_PER_ROUND} actions per hero`,
    style: { fill: "#a99bc0", fontFamily: "system-ui, sans-serif", fontSize: 18 },
  });

  const centre = new Container();
  title.anchor.set(0.5);
  status.anchor.set(0.5);
  status.y = 56;
  centre.addChild(title, status);
  app.stage.addChild(centre);

  const layout = () => {
    centre.position.set(app.screen.width / 2, app.screen.height / 2);
  };
  layout();
  app.renderer.on("resize", layout);

  // Gentle idle motion so it's visible that the render loop runs.
  app.ticker.add((ticker) => {
    title.scale.set(1 + 0.02 * Math.sin(ticker.lastTime / 600));
  });
}

void start();
