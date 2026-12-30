import { getBackground, type Recipe, renderPixels, SIZE, toRgba } from "@diypunks/shared";
import { useLayoutEffect, useRef } from "preact/hooks";

/** A 24 by 24 canvas; CSS scales it up without smoothing. */
export function Sprite({ recipe }: { recipe: Recipe }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    ctx?.putImageData(
      new ImageData(renderPixels(recipe) as Uint8ClampedArray<ArrayBuffer>, SIZE, SIZE),
      0,
      0,
    );
  }, [recipe]);
  return <canvas ref={ref} class="sprite" width={SIZE} height={SIZE} aria-hidden="true" />;
}

/**
 * The punk on its background, which runs on to the edges of the panel. The canvas has one pixel
 * per punk pixel, and the frame marks the 24 by 24 that become the image.
 */
export function Stage({ recipe, label }: { recipe: Recipe; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const draw = () => {
      const { clientWidth: w, clientHeight: h } = el;
      const ctx = cv.getContext("2d");
      if (!ctx || !w || !h) return;
      const cell = Math.max(4, Math.floor(Math.min((w * 0.94) / SIZE, (h * 0.86) / SIZE)));
      const cols = Math.ceil(w / cell / 2) * 2 + 2; // even, so the punk can sit in the middle
      const rows = Math.ceil(h / cell);
      const left = (cols - SIZE) / 2;
      const top = rows - SIZE;
      cv.width = cols;
      cv.height = rows;
      cv.style.width = `${cols * cell}px`;
      cv.style.height = `${rows * cell}px`;
      const bg = getBackground(recipe.background.id);
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          ctx.fillStyle = recipe.background.colors[bg?.at(x - left, y - top) ?? 0] ?? "#000000";
          ctx.fillRect(x, y, 1, 1);
        }
      const punk = new OffscreenCanvas(SIZE, SIZE);
      const pixels = renderPixels(recipe, { background: false }) as Uint8ClampedArray<ArrayBuffer>;
      punk.getContext("2d")?.putImageData(new ImageData(pixels, SIZE, SIZE), 0, 0);
      ctx.drawImage(punk, left, top);
      if (frame.current) frame.current.style.width = `${SIZE * cell}px`;
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    return () => observer.disconnect();
  }, [recipe]);

  const [r, g, b] = toRgba(recipe.background.colors[0] ?? "#000000");
  const ink = 0.299 * r + 0.587 * g + 0.114 * b > 140 ? "#000000" : "#ffffff";
  return (
    <div ref={box} class="stage" style={{ color: ink }}>
      <canvas ref={canvas} role="img" aria-label={label} />
      <div ref={frame} class="stage-frame" aria-hidden="true" />
    </div>
  );
}

const GLYPHS: Record<string, string[]> = {
  D: ["###.", "#..#", "#..#", "#..#", "###."],
  I: ["#", "#", "#", "#", "#"],
  Y: ["#.#", "#.#", ".#.", ".#.", ".#."],
  P: ["###.", "#..#", "###.", "#...", "#..."],
  U: ["#..#", "#..#", "#..#", "#..#", ".##."],
  N: ["#..#", "##.#", "#.##", "#..#", "#..#"],
  K: ["#..#", "#.#.", "##..", "#.#.", "#..#"],
  S: [".###", "#...", ".##.", "...#", "###."],
};

/** The name, drawn on the same kind of grid as the punks. */
export function Wordmark() {
  let x = 0;
  const cells: [number, number][] = [];
  for (const ch of "DIYPUNKS") {
    const rows = GLYPHS[ch] ?? [];
    rows.forEach((row, y) => {
      for (let i = 0; i < row.length; i++) if (row[i] === "#") cells.push([x + i, y]);
    });
    x += (rows[0]?.length ?? 0) + 1;
  }
  return (
    <svg
      class="wordmark"
      viewBox={`0 0 ${x - 1} 5`}
      shape-rendering="crispEdges"
      aria-hidden="true"
    >
      <path fill="currentColor" d={cells.map(([cx, cy]) => `M${cx} ${cy}h1v1h-1z`).join("")} />
    </svg>
  );
}
