import "@fontsource/im-fell-english-sc/400.css";
import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/500.css";
import "@fontsource/alegreya-sans/700.css";
import "@fontsource/alegreya-sans/800.css";
import { render } from "preact";
import { App } from "./App";
import { loadExeCards } from "./platform";
import "./styles.css";

const root = document.getElementById("app");
const exeCards = await loadExeCards();
if (root) render(<App exeCards={exeCards} />, root);
