import "@fontsource/im-fell-english-sc/400.css";
import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/500.css";
import "@fontsource/alegreya-sans/700.css";
import "@fontsource/alegreya-sans/800.css";
import { render } from "preact";
import { App } from "./App";
import { addExternalPacks } from "./assets/packs";
import { loadExeCards, loadExePacks } from "./platform";
import "./styles.css";

const root = document.getElementById("app");
const [exeCards, exePacks] = await Promise.all([loadExeCards(), loadExePacks()]);
addExternalPacks(exePacks);
if (root) render(<App exeCards={exeCards} />, root);
