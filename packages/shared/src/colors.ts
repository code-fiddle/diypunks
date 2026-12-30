/** Names a visitor (and the on-device model) can use. The first two are already minted. */
export const COLOR_NAMES = {
  Purple: "#7b3fc4",
  Midnight: "#1b2447",
  Black: "#000000",
  White: "#ffffff",
  Grey: "#8d939c",
  Silver: "#d3d6db",
  Red: "#e0332c",
  Orange: "#f28c28",
  Gold: "#f2c230",
  Yellow: "#ffe14d",
  Lime: "#a4d83a",
  Green: "#378805",
  Teal: "#1c8f8a",
  Steel: "#638596",
  Sky: "#7cc6ee",
  Blue: "#1f5fae",
  Pink: "#ff8fc2",
  Magenta: "#d62f7f",
  Brown: "#5b3416",
  Sand: "#e5d3ad",
} as const;
export type ColorName = keyof typeof COLOR_NAMES;

/** Skin tones, the four classic ones plus the odd ones out. */
export const SKIN_TONES = {
  Dark: "#713f1d",
  Brown: "#ae8b61",
  Light: "#dbb180",
  Pale: "#ead9d9",
  Zombie: "#7da269",
  Ape: "#856f56",
  Alien: "#c8fbfb",
  Robot: "#b8c0cc",
} as const;
export type SkinTone = keyof typeof SKIN_TONES;

export type Rgba = [number, number, number, number];

export const isHex = (s: unknown): s is string =>
  typeof s === "string" && /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s);

export function toRgba(hex: string): Rgba {
  const n = (i: number) => Number.parseInt(hex.slice(i, i + 2), 16);
  return [n(1), n(3), n(5), hex.length === 9 ? n(7) : 255];
}

export function nearestColorName(hex: string): ColorName {
  const [r, g, b] = toRgba(hex);
  let best: ColorName = "Black";
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const [name, value] of Object.entries(COLOR_NAMES) as [ColorName, string][]) {
    const [r2, g2, b2] = toRgba(value);
    const mean = (r + r2) / 2;
    const d =
      (2 + mean / 256) * (r - r2) ** 2 +
      4 * (g - g2) ** 2 +
      (2 + (255 - mean) / 256) * (b - b2) ** 2;
    if (d < bestDistance) [best, bestDistance] = [name, d];
  }
  return best;
}
