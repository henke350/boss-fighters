// @ts-check
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist/**", "work/**", "node_modules/**", "src-tauri/**", "release/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ["eslint.config.js"] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // `const { unwanted, ...rest } = obj` is the usual way to drop a field.
      "@typescript-eslint/no-unused-vars": ["error", { ignoreRestSiblings: true }],
    },
  },
  {
    // The engine is pure, deterministic logic: no browser APIs, no hidden randomness or clock.
    files: ["packages/engine/**/*.ts"],
    languageOptions: { globals: {} },
    rules: {
      "no-restricted-properties": [
        "error",
        { object: "Math", property: "random", message: "Use the seeded RNG in rng.ts." },
        { object: "Date", property: "now", message: "Pass time in through commands." },
      ],
      "no-restricted-globals": ["error", "window", "document", "localStorage", "setTimeout"],
    },
  },
  {
    files: ["packages/app/**/*.ts"],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ["*.js", "*.ts"],
    languageOptions: { globals: globals.node },
  },
);
