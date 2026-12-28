// Fast paths for the scanline and pixel routines in one verified canvas image.
// All positions, colours, masks, transformed vertices and calls come from the guest.
export const WIDTH = 1600, HEIGHT = 900;
export const SLOT = 0x1000, CANVAS = 0x100000;

export function raster(buffer) {
  const u8 = new Uint8Array(buffer);
  const w = new Int32Array(buffer);
  const p = new Int32Array(buffer, CANVAS, WIDTH * HEIGHT);
  const rgba = new Uint8ClampedArray(buffer, CANVAS, p.length * 4);
  const edges = new Int32Array(buffer, CANVAS + 0x584000, HEIGHT * 2);

  // Duplicate pixels horizontally and vertically, swapping B and R on lookup.
  function expand() {
    const lut = w[10] >> 2;
    let src = w[6], dst = (w[7] - CANVAS) >> 2;
    const lines = w[9];
    for (let n = 0; n < lines; n++) {
      for (let x = 0; x < WIDTH; x += 2) {
        const b = w[lut + u8[src++]];
        const c = (b & 0xff00ff00) | ((b & 255) << 16) | ((b >>> 16) & 255);
        p[dst + x] = p[dst + x + 1] = c;
        p[dst + WIDTH + x] = p[dst + WIDTH + x + 1] = c;
      }
      src += 32;
      dst += WIDTH * 2;
    }
    w[6] = src;
    w[7] = CANVAS + dst * 4;
    w[9] = 0;
    w[1] = 0;
  }

  function rect(x0, y0, x1, y1, colour) {
    x0 = Math.max(0, x0);
    y0 = Math.max(0, y0);
    x1 = Math.min(WIDTH, x1);
    y1 = Math.min(HEIGHT, y1);
    if (x1 <= x0 || y1 <= y0) return;
    for (let i = y0 * WIDTH; i < y1 * WIDTH; i += WIDTH) {
      p.fill(colour, i + x0, i + x1);
    }
  }

  // The game uses opaque colours and weights from 0 to 256. The unused
  // byte between red and blue keeps their products separate.
  function mix(ink, base, weight) {
    const rb = (base & 0xff00ff) + ((((ink & 0xff00ff) - (base & 0xff00ff)) * weight) >> 8);
    const g = (base & 0xff00) + ((((ink & 0xff00) - (base & 0xff00)) * weight) >> 8);
    return 0xff000000 | (rb & 0xff00ff) | (g & 0xff00);
  }

  // Window heights arrive in 20.12 fixed point. Blend only the boundary
  // pixels so a moving row doesn't snap when it crosses a pixel boundary.
  function band(x0, top, x1, end, ink, base) {
    if (top >= HEIGHT * 4096 || end <= 0) return;
    const first = top >> 12, last = end >> 12;
    const startWeight = 256 - ((top >>> 4) & 255), endWeight = (end >>> 4) & 255;
    rect(x0, first, x1, first + 1, mix(ink, base, startWeight));
    if (last > first + 1) rect(x0, first + 1, x1, last, ink);
    if (endWeight) rect(x0, last, x1, last + 1, mix(ink, base, endWeight));
  }

  // The two ends of a side window are at different depths. Interpolate
  // their top and bottom independently at the centre of each visible column.
  function slope(x0, top, x1, end, right, ink, base) {
    const span = x1 - x0;
    if (span <= 0) return;
    const dy0 = ((w[right] - top) / span) | 0;
    const dy1 = ((w[right + 1] - end) / span) | 0;
    top += (dy0 >> 1) - Math.min(x0, 0) * dy0;
    end += (dy1 >> 1) - Math.min(x0, 0) * dy1;
    x1 = Math.min(x1, WIDTH);
    for (let x = Math.max(0, x0); x < x1; x++, top += dy0, end += dy1) {
      if (top >= HEIGHT * 4096 || end <= 0) continue;
      const first = top >> 12, last = end >> 12;
      if (first >= 0) p[first * WIDTH + x] = mix(ink, base, 256 - ((top >>> 4) & 255));
      for (let y = Math.max(0, first + 1); y < Math.min(last, HEIGHT); y++) p[y * WIDTH + x] = ink;
      const weight = (end >>> 4) & 255;
      if (weight && last < HEIGHT) p[last * WIDTH + x] = mix(ink, base, weight);
    }
  }

  function face(start, count, colour) {
    let top = HEIGHT, end = 0;
    for (let i = 0; i < count; i++) {
      const a = start + 2 * i, b = i + 1 === count ? start : a + 2;
      let x = w[a], y = w[a + 1], x1 = w[b], y1 = w[b + 1], side = 0;
      if (y === y1) continue;
      if (y > y1) {
        x = w[b]; y = w[b + 1]; x1 = w[a]; y1 = w[a + 1];
        side = 1;
      }
      if (y1 <= 0 || y >= HEIGHT) continue;
      const dx = (((x1 - x) << 14) / (y1 - y)) | 0;
      x = (x << 14) + 8192;
      if (y < 0) { x -= Math.imul(y, dx); y = 0; }
      if (y1 > HEIGHT) y1 = HEIGHT;
      top = Math.min(top, y);
      end = Math.max(end, y1);
      for (; y < y1; y++, x += dx) edges[2 * y + side] = x >> 14;
    }
    for (let y = top; y < end; y++) {
      const a = edges[2 * y], b = edges[2 * y + 1];
      const left = Math.max(0, Math.min(a, b));
      const right = Math.min(WIDTH, Math.max(a, b));
      if (right > left) p.fill(colour, y * WIDTH + left, y * WIDTH + right);
    }
  }

  function lens(cx, cy, r, colour) {
    const rr = r * r;
    const x0 = Math.max(-r, -cx), x1 = Math.min(r, WIDTH - 1 - cx);
    const y0 = Math.max(-r, -cy), y1 = Math.min(r, HEIGHT - 1 - cy);
    for (let y = y0; y <= y1; y++) {
      const dy = rr - y * y;
      let pos = (cy + y) * WIDTH + cx + x0;
      for (let x = x0; x <= x1; x++, pos++) {
        const d = dy - x * x;
        if (d < 0) continue;
        if (colour < 0) { p[pos] = colour; continue; }
        const a = ((d << 8) / rr) | 0, weight = (a * a) >> 8;
        const j = 4 * pos;
        rgba[j] += ((colour & 255) * weight) >> 8;
        rgba[j + 1] += (((colour >> 8) & 255) * weight) >> 8;
        rgba[j + 2] += (((colour >> 16) & 255) * weight) >> 8;
      }
    }
  }

  function mask(dst, src, size, colour) {
    let at = (dst & 65535) + (dst >>> 16) * WIDTH;
    let read = SLOT + 0x10000 + (src >>> 16) * 512 + ((src & 65535) >>> 1);
    const width = size & 65535, height = size >>> 16;
    for (let y = 0; y < height; y++, at += WIDTH, read += 512) {
      for (let x = 0; x < width; x++) {
        const a = (u8[read + (x >>> 1)] >>> (4 * (x & 1))) & 15;
        if (!a) continue;
        if (a === 15) { p[at + x] = colour; continue; }
        const k = a * 17 + 1;
        let j = (at + x) * 4;
        rgba[j] += (((colour & 255) - rgba[j]) * k) >> 8;
        j++;
        rgba[j] += ((((colour >> 8) & 255) - rgba[j]) * k) >> 8;
        j++;
        rgba[j] += ((((colour >> 16) & 255) - rgba[j]) * k) >> 8;
      }
    }
  }

  function shade() {
    for (let i = 0; i < p.length; i++) p[i] = ((p[i] >>> 2) & 0x3f3f3f3f) + 0xc0200b04;
  }

  return { rgba, expand, rect, mix, band, slope, face, lens, mask, shade };
}
