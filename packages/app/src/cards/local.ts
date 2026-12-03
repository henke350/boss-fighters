/**
 * Card files on this computer (gitignored `work/cards/`), bundled when the app starts or is
 * built. Missing files are fine: the globs then match nothing.
 */
export const localCardFiles: Record<string, unknown> = import.meta.glob(
  "../../../../work/cards/*.cards.json",
  { eager: true, import: "default" },
);

const nameFiles: Record<string, Record<string, string>> = import.meta.glob(
  "../../../../work/cards/card-names.json",
  { eager: true, import: "default" },
);

export const localCardNames: Record<number, string> = Object.assign(
  {},
  ...Object.values(nameFiles),
) as Record<number, string>;
