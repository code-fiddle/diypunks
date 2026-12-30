import { renderPixels } from "./render";
import { SIZE, type Recipe } from "./types";

/** The original collection drew each pixel at 25 by 25, a 600 by 600 image. */
export const PIXEL_SIZE = 25;

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < 8 + data.length; i++)
    crc = (CRC[(crc ^ (out[i] ?? 0)) & 255] ?? 0) ^ (crc >>> 8);
  view.setUint32(8 + data.length, (crc ^ 0xffffffff) >>> 0);
  return out;
}

/** Encodes the punk as a PNG. Runs the same in a browser, a Worker and Node. */
export async function renderPng(
  recipe: Recipe,
  scale = PIXEL_SIZE,
): Promise<Uint8Array<ArrayBuffer>> {
  const px = renderPixels(recipe);
  const side = SIZE * scale;
  const stride = side * 4 + 1; // each row starts with its filter byte, 0
  const raw = new Uint8Array(stride * side);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const from = (Math.floor(y / scale) * SIZE + Math.floor(x / scale)) * 4;
      raw.set(px.subarray(from, from + 4), y * stride + 1 + x * 4);
    }
  const zlib = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate"));
  const idat = new Uint8Array(await new Response(zlib).arrayBuffer());

  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, side);
  view.setUint32(4, side);
  header.set([8, 6, 0, 0, 0], 8); // 8 bits per channel, RGBA

  const pieces = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk("IHDR", header),
    chunk("IDAT", idat),
    chunk("IEND", new Uint8Array(0)),
  ];
  const png = new Uint8Array(pieces.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pieces) {
    png.set(p, at);
    at += p.length;
  }
  return png;
}
