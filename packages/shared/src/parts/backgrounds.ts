import type { Background } from "../types";

const mod = (n: number, m: number): number => ((n % m) + m) % m;
/** A small stable hash, so the night sky has the same stars everywhere. */
const hash = (x: number, y: number): number => {
  const n = Math.imul(x * 374761393 + y * 668265263, 1274126177);
  return ((n ^ (n >>> 13)) >>> 0) % 97;
};

export const BACKGROUNDS: Background[] = [
  { id: "background-single-color", name: "Single Color", colors: ["#638596"], at: () => 0 },
  {
    id: "background-stripes",
    name: "Stripes",
    colors: ["#f7c948", "#f2b01e"],
    isNew: true,
    at: (x, y) => (mod(x + y, 6) < 3 ? 0 : 1),
  },
  {
    id: "background-checker",
    name: "Checker",
    colors: ["#e9e4d8", "#d4cbb8"],
    isNew: true,
    at: (x, y) => mod(Math.floor(x / 4) + Math.floor(y / 4), 2),
  },
  {
    id: "background-sunset",
    name: "Sunset",
    colors: ["#3b2a6b", "#8a3f82", "#d9596f", "#f58c5a", "#fbc46b"],
    isNew: true,
    at: (_x, y) => Math.min(4, Math.max(0, Math.floor((y + 1) / 5))),
  },
  {
    id: "background-night-sky",
    name: "Night Sky",
    colors: ["#141b3c", "#f4f1d0", "#5a6699"],
    isNew: true,
    at: (x, y) => {
      const h = hash(x, y);
      return h < 3 ? 1 : h < 8 ? 2 : 0;
    },
  },
  {
    id: "background-grid",
    name: "Grid",
    colors: ["#cfe3e8", "#a9cbd3"],
    isNew: true,
    at: (x, y) => (mod(x, 4) === 0 || mod(y, 4) === 0 ? 1 : 0),
  },
  {
    id: "background-bricks",
    name: "Bricks",
    colors: ["#b5553c", "#8f3f2c"],
    isNew: true,
    at: (x, y) => (mod(y, 4) === 3 || mod(x + (mod(y, 8) < 4 ? 0 : 4), 8) === 7 ? 1 : 0),
  },
];
