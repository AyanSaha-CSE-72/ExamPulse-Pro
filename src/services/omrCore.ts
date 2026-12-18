/**
 * DOM-free pixel-analysis core for the OMR reader.
 * Pipeline: grayscale → Otsu threshold → connected components → corner-marker homography →
 * perspective warp → connected components → bubble clustering → fill-ratio measurement.
 */

export interface Pt {
  x: number;
  y: number;
}

export interface BlobInfo {
  label: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  area: number;
}

export type BubbleGroup = 'question' | 'roll' | 'set';

export interface RawBubble {
  cx: number;
  cy: number;
  r: number;
  group: BubbleGroup;
  question?: number;
  letter?: string;
  rollCol?: number;
  rollDigit?: number;
  fill: number;
}

export interface LayoutResult {
  bubbles: RawBubble[];
  grid: { blocks: number; rows: number } | null;
  rollCols: number;
  setCount: number;
  warnings: string[];
}

export const BUBBLE_MIN_PX = 15;
export const BUBBLE_MAX_PX = 29;
export const LETTERS = ['A', 'B', 'C', 'D', 'E'];

export function rgbToGray(rgba: Uint8ClampedArray): Uint8Array {
  const n = rgba.length / 4;
  const gray = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    gray[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  }
  return gray;
}

export function otsuThreshold(gray: ArrayLike<number>): number {
  const hist = new Float64Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
  const total = gray.length;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let thrLo = 127;
  const variance = new Float64Array(256);
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    variance[t] = v;
    if (v > best) {
      best = v;
      thrLo = t;
    }
  }
  // Use the middle of the near-maximal plateau instead of its lower edge (robust to noisy ink).
  let thrHi = thrLo;
  for (let t = thrLo + 1; t < 256; t++) {
    if (variance[t] >= best * 0.995) thrHi = t;
    else if (t - thrHi > 8) break;
  }
  return Math.round((thrLo + thrHi) / 2);
}

export function binarize(gray: ArrayLike<number>, threshold: number): Uint8Array {
  const bin = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) bin[i] = gray[i] < threshold ? 1 : 0;
  return bin;
}

/** Two-pass connected-component labelling (4-connected) with union-find. */
export function connectedComponents(bin: Uint8Array, w: number, h: number): BlobInfo[] {
  const labels = new Int32Array(bin.length);
  const parent: number[] = [0];
  const find = (p: number): number => {
    while (parent[p] !== p) {
      parent[p] = parent[parent[p]];
      p = parent[p];
    }
    return p;
  };
  let next = 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const i = row + x;
      if (!bin[i]) continue;
      const up = y > 0 ? labels[i - w] : 0;
      const left = x > 0 ? labels[i - 1] : 0;
      if (up && left) {
        const a = find(up);
        const b = find(left);
        const m = a < b ? a : b;
        if (a !== b) parent[a < b ? b : a] = m;
        labels[i] = m;
      } else if (up || left) {
        labels[i] = up || left;
      } else {
        parent.push(next);
        labels[i] = next;
        next++;
      }
    }
  }
  const minX = new Int32Array(next).fill(w);
  const minY = new Int32Array(next).fill(h);
  const maxX = new Int32Array(next);
  const maxY = new Int32Array(next);
  const area = new Int32Array(next);
  for (let i = 0; i < bin.length; i++) {
    if (!labels[i]) continue;
    const l = find(labels[i]);
    labels[i] = l;
    const x = i % w;
    const y = (i - x) / w;
    if (x < minX[l]) minX[l] = x;
    if (x > maxX[l]) maxX[l] = x;
    if (y < minY[l]) minY[l] = y;
    if (y > maxY[l]) maxY[l] = y;
    area[l]++;
  }
  const out: BlobInfo[] = [];
  for (let l = 1; l < next; l++) {
    if (area[l]) out.push({ label: l, minX: minX[l], minY: minY[l], maxX: maxX[l], maxY: maxY[l], area: area[l] });
  }
  return out;
}

export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    if (p !== c) [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      if (!f) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}

/** Homography mapping canonical page points → image points (8 coefficients, h8 = 1). */
export function computeHomography(src: Pt[], dst: Pt[]): number[] | null {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  return solveLinear(A, b);
}

export function warpGray(src: Uint8Array, sw: number, sh: number, h: number[], dw: number, dh: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(dw * dh);
  const [h0, h1, h2, h3, h4, h5, h6, h7] = h;
  for (let y = 0; y < dh; y++) {
    const rowBase = h1 * y + h2;
    const colBase = h4 * y + h5;
    const denBase = h7 * y + 1;
    const o = y * dw;
    for (let x = 0; x < dw; x++) {
      const den = h6 * x + denBase;
      const sx = (h0 * x + rowBase) / den;
      const sy = (h3 * x + colBase) / den;
      if (sx < 0 || sy < 0 || sx >= sw - 1 || sy >= sh - 1) {
        out[o + x] = 255;
        continue;
      }
      const x0 = sx | 0;
      const y0 = sy | 0;
      const fx = sx - x0;
      const fy = sy - y0;
      const i00 = y0 * sw + x0;
      const i10 = i00 + 1;
      const i01 = i00 + sw;
      const i11 = i01 + 1;
      const top = src[i00] + (src[i10] - src[i00]) * fx;
      const bot = src[i01] + (src[i11] - src[i01]) * fx;
      out[o + x] = top + (bot - top) * fy;
    }
  }
  return out;
}

export function detectCornerBlobs(blobs: BlobInfo[], sw: number, sh: number): { pts: Pt[]; found: number } {
  const minS = sw * 0.028;
  const maxS = sw * 0.07;
  const best: Array<BlobInfo | null> = [null, null, null, null];
  const bestD = [Infinity, Infinity, Infinity, Infinity];
  for (const b of blobs) {
    const bw = b.maxX - b.minX + 1;
    const bh = b.maxY - b.minY + 1;
    if (bw < minS || bw > maxS || bh < minS || bh > maxS) continue;
    const ar = bw / bh;
    if (ar < 0.7 || ar > 1.4) continue;
    if (b.area / (bw * bh) < 0.5) continue;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const qi = (cy < sh / 2 ? 0 : 2) + (cx < sw / 2 ? 0 : 1);
    const cornerX = cx < sw / 2 ? 0 : sw;
    const cornerY = cy < sh / 2 ? 0 : sh;
    const d = Math.hypot(cx - cornerX, cy - cornerY);
    if (d < bestD[qi]) {
      bestD[qi] = d;
      best[qi] = b;
    }
  }
  const found = best.filter(Boolean).length;
  const pts: Pt[] = [];
  if (found === 4) {
    for (let i = 0; i < 4; i++) {
      const b = best[i] as BlobInfo;
      pts.push({ x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 });
    }
  } else {
    pts.push({ x: 0, y: 0 }, { x: sw, y: 0 }, { x: 0, y: sh }, { x: sw, y: sh });
  }
  return { pts, found };
}

function clusterBy(indices: number[], value: (i: number) => number, tol: number): number[][] {
  const sorted = [...indices].sort((a, b) => value(a) - value(b));
  const groups: number[][] = [];
  let cur: number[] = [];
  let sum = 0;
  for (const i of sorted) {
    const v = value(i);
    if (!cur.length || v - sum / cur.length <= tol) {
      cur.push(i);
      sum += v;
    } else {
      groups.push(cur);
      cur = [i];
      sum = v;
    }
  }
  if (cur.length) groups.push(cur);
  return groups;
}

const mean = (arr: number[]): number => arr.reduce((a, b) => a + b, 0) / arr.length;

function mode(arr: number[]): number {
  const counts = new Map<number, number>();
  arr.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
  let bestV = arr[0];
  let bestC = 0;
  counts.forEach((c, v) => {
    if (c > bestC) {
      bestC = c;
      bestV = v;
    }
  });
  return bestV;
}

/** Splits a row (indices sorted by x) into blocks wherever the gap exceeds twice the typical within-block gap. */
function splitBlocks(sorted: number[], cx: (i: number) => number): number[][] {
  const gaps: number[] = [];
  for (let k = 1; k < sorted.length; k++) gaps.push(cx(sorted[k]) - cx(sorted[k - 1]));
  const med = gaps.length ? [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)] : 0;
  const blocks: number[][] = [[sorted[0]]];
  for (let k = 1; k < sorted.length; k++) {
    const gap = cx(sorted[k]) - cx(sorted[k - 1]);
    if (med && gap > med * 2) blocks.push([sorted[k]]);
    else blocks[blocks.length - 1].push(sorted[k]);
  }
  return blocks;
}

/**
 * Template-free bubble clustering (block based, works for 10 / 20 / 30 / 50 / 100 question layouts):
 *  – short vertical stacks (2–5) on the right of the identity band → set-code bubbles (A–D top to bottom)
 *  – every row is split into blocks by x-gaps; blocks with exactly `optionsCount` bubbles are questions,
 *    blocks of 5–7 bubbles in the identity band are roll-number digits, anything else (e.g. the printed
 *    "correct / wrong" example bubbles) is ignored
 */
export function classifyBubbles(blobs: BlobInfo[], w: number, h: number, optionsCount = 4): LayoutResult {
  const warnings: string[] = [];
  const pts: Array<{ cx: number; cy: number; r: number }> = [];
  for (const b of blobs) {
    const bw = b.maxX - b.minX + 1;
    const bh = b.maxY - b.minY + 1;
    if (bw < BUBBLE_MIN_PX || bw > BUBBLE_MAX_PX || bh < BUBBLE_MIN_PX || bh > BUBBLE_MAX_PX) continue;
    const ar = bw / bh;
    if (ar < 0.6 || ar > 1.6) continue;
    pts.push({ cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2, r: Math.min(bw, bh) / 2 });
  }
  const bubbles: RawBubble[] = [];
  if (!pts.length) {
    warnings.push('No bubble-sized marks were found – check that the sheet fills the image');
    return { bubbles, grid: null, rollCols: 0, setCount: 0, warnings };
  }
  const all = pts.map((_, i) => i);
  const upperCutoff = 0.45 * h;

  // Set-code stack: a short column entirely inside the identity band on the right side of the page
  const columns = clusterBy(all, (i) => pts[i].cx, 5);
  const setIdx: number[] = [];
  const rest: number[] = [];
  for (const col of columns) {
    const maxY = Math.max(...col.map((i) => pts[i].cy));
    const isSetStack =
      maxY < upperCutoff &&
      col.length >= 2 &&
      col.length <= 5 &&
      col.every((i) => pts[i].cx > 0.78 * w && pts[i].cy > 0.12 * h && pts[i].cy < 0.4 * h);
    if (isSetStack) setIdx.push(...col);
    else if (maxY < upperCutoff && col.length <= 5) {
      // isolated marks in the identity band (example bubbles, stray dots) – ignored
    } else rest.push(...col);
  }

  // Rows → blocks
  const rows = clusterBy(rest, (i) => pts[i].cy, 5)
    .map((g) => ({ idx: g, cy: mean(g.map((i) => pts[i].cy)) }))
    .sort((a, b) => a.cy - b.cy);
  const rollBlocks: number[][] = [];
  const answerRows: Array<{ blocks: number[][] }> = [];
  for (const row of rows) {
    const sorted = [...row.idx].sort((a, b) => pts[a].cx - pts[b].cx);
    const blocks = splitBlocks(sorted, (i) => pts[i].cx);
    const answerBlocks: number[][] = [];
    for (const block of blocks) {
      if (block.length === optionsCount) answerBlocks.push(block);
      else if (block.length >= 5 && block.length <= 7 && mean(block.map((i) => pts[i].cy)) < upperCutoff) rollBlocks.push(block);
    }
    if (answerBlocks.length) answerRows.push({ blocks: answerBlocks });
  }

  // Roll-number grid: cluster the roll-block bubbles into digit columns
  const rollPts = rollBlocks.flat();
  const rollCols = clusterBy(rollPts, (i) => pts[i].cx, 5).sort((a, b) => pts[a[0]].cx - pts[b[0]].cx);
  rollCols.forEach((col, ci) => {
    if (ci > 5) return;
    [...col]
      .sort((a, b) => pts[a].cy - pts[b].cy)
      .forEach((i, ri) => {
        if (ri > 9) return;
        bubbles.push({ ...pts[i], group: 'roll', rollCol: ci, rollDigit: ri, fill: 0 });
      });
  });
  if (rollCols.length && rollCols.length !== 6) warnings.push(`Roll grid: found ${rollCols.length} digit columns (expected 6)`);

  // Set code (ordered top → bottom = A, B, C, D)
  setIdx
    .sort((a, b) => pts[a].cy - pts[b].cy)
    .slice(0, 4)
    .forEach((i, k) => {
      bubbles.push({ ...pts[i], group: 'set', letter: LETTERS[k], fill: 0 });
    });
  if (setIdx.length > 4) warnings.push(`Set code: ${setIdx.length} candidate bubbles found (expected 4)`);

  // Answer grid
  let grid: LayoutResult['grid'] = null;
  if (answerRows.length) {
    const rowCount = answerRows.length;
    const blockCounts = answerRows.map((r) => r.blocks.length);
    answerRows.forEach((row, ri) => {
      row.blocks.forEach((block, bi) => {
        block.forEach((i, k) => {
          bubbles.push({ ...pts[i], group: 'question', question: bi * rowCount + ri + 1, letter: LETTERS[k] || '?', fill: 0 });
        });
      });
    });
    const blocks = mode(blockCounts);
    if (blockCounts.some((c) => c !== blocks)) warnings.push('Answer grid: column blocks are not consistent across every row');
    grid = { blocks, rows: rowCount };
  } else {
    warnings.push('No answer grid detected (no row with a complete block of bubbles)');
  }
  return { bubbles, grid, rollCols: rollCols.length, setCount: setIdx.length, warnings };
}

/** Fraction of dark pixels inside the inner 60 % of a bubble. */
export function fillRatioOf(bin: Uint8Array, w: number, cx: number, cy: number, r: number): number {
  const rr = r * 0.6;
  const rr2 = rr * rr;
  let dark = 0;
  let total = 0;
  const y0 = Math.max(0, Math.ceil(cy - rr));
  const y1 = Math.floor(cy + rr);
  const x0 = Math.max(0, Math.ceil(cx - rr));
  const x1 = Math.floor(cx + rr);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= rr2) {
        total++;
        if (bin[y * w + x]) dark++;
      }
    }
  }
  return total ? dark / total : 0;
}
