import { rugPalettes } from "./rug-art";

// Colours owners often type for a carpet. The four rug palettes (Ivory, Sand, Beige, Charcoal) come first.
const named: Record<string, string> = {
  gray: "#8f8f8f",
  grey: "#8f8f8f",
  silver: "#c4c4c4",
  black: "#1f1f1f",
  white: "#ffffff",
  cream: "#f3ead8",
  offwhite: "#f5f1e8",
  brown: "#7b5a3c",
  coffee: "#5c4130",
  tan: "#c8a27a",
  camel: "#c19a6b",
  natural: "#d8c3a0",
  jute: "#c9ad7f",
  red: "#b3261e",
  maroon: "#7a1f2b",
  rust: "#b5532c",
  terracotta: "#c0643f",
  orange: "#d97a2b",
  peach: "#f2b48c",
  yellow: "#e3b341",
  mustard: "#c9a227",
  gold: "#c9a227",
  green: "#4f7a4a",
  sage: "#9caf88",
  olive: "#7a7a3a",
  teal: "#2f7f7f",
  turquoise: "#3fb0ac",
  blue: "#3b5b8c",
  navy: "#1f2f55",
  indigo: "#3f3f8f",
  pink: "#e3a6b4",
  blush: "#e8c4c4",
  rose: "#c98a94",
  purple: "#6b4c8a",
  lavender: "#b9a7d6",
  multi: "conic-gradient(#b3261e, #e3b341, #4f7a4a, #3b5b8c, #b3261e)",
  multicolor: "conic-gradient(#b3261e, #e3b341, #4f7a4a, #3b5b8c, #b3261e)",
  multicolour: "conic-gradient(#b3261e, #e3b341, #4f7a4a, #3b5b8c, #b3261e)",
};

/**
 * A CSS background for the little colour dot next to a colour name, such as "Gray", "Navy Blue" or
 * "Multicolour". The first word that is a known colour wins. Null when no word is known, so the dot is
 * left out instead of showing a wrong colour.
 */
export function colourSwatch(name: string): string | null {
  const words = name.toLowerCase().replace(/off[\s-]+white/g, "offwhite").split(/[^a-z]+/).filter(Boolean);
  for (const word of words) {
    const palette = Object.entries(rugPalettes).find(([key]) => key.toLowerCase() === word);
    if (palette) return palette[1].field;
    if (word in named) return named[word];
  }
  return null;
}
