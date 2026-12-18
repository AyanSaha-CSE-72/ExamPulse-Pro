/**
 * Node test for the DOM-free OMR core: rasterises a synthetic sheet (with rotation + desk margin)
 * directly into a grayscale buffer, then runs the full detection pipeline and reports accuracy.
 * Run:  npx esbuild scripts/omr-test.ts --bundle --platform=node --format=esm --outfile=scripts/.omr-test.mjs && node scripts/.omr-test.mjs
 */
import {
  PAGE_W_MM,
  PAGE_H_MM,
  CORNER_CENTERS_MM,
  CORNER_SIZE_MM,
  CORNER_INNER_MM,
  SHEET,
  REGIONS,
  ROLL_GRID,
  SET_GRID,
  answerGeometry,
  bubbleCenter,
} from '../src/utils/omrLayout';
import { LETTERS, mulberry32, generateSampleMarks } from '../src/utils/helpers';

type Shape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; value?: number }
  | { kind: 'disc'; x: number; y: number; r: number }
  | { kind: 'ring'; x: number; y: number; r: number; thick: number };

const PX = 150 / 25.4;
const MARGIN = 90;
const W = Math.round(PAGE_W_MM * PX) + MARGIN * 2;
const H = Math.round(PAGE_H_MM * PX) + MARGIN * 2;
const ROT = (1.4 * Math.PI) / 180;

function buildImage(marks: Record<number, string[]>, roll: string, set: string, questionCount: number, optionsCount: number): Uint8Array {
  const gray = new Uint8Array(W * H).fill(214);
  const shapes: Shape[] = [];
  const rect = (x: number, y: number, w: number, h: number) => shapes.push({ kind: 'rect', x, y, w, h });
  const disc = (x: number, y: number, r: number) => shapes.push({ kind: 'disc', x, y, r });
  const ring = (x: number, y: number, r: number) => shapes.push({ kind: 'ring', x, y, r, thick: 0.35 });
  const outlined = (x: number, y: number, w: number, h: number, t = 0.25) => {
    rect(x, y, w, t);
    rect(x, y + h - t, w, t);
    rect(x, y, t, h);
    rect(x + w - t, y, t, h);
  };
  const cos = Math.cos(-ROT);
  const sin = Math.sin(-ROT);
  const cx = PAGE_W_MM / 2;
  const cy = PAGE_H_MM / 2;
  // page paper
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = (x - MARGIN) / PX;
      const py = (y - MARGIN) / PX;
      const dx = px - cx;
      const dy = py - cy;
      const rx = dx * cos - dy * sin + cx;
      const ry = dx * sin + dy * cos + cy;
      if (rx >= 0 && rx <= PAGE_W_MM && ry >= 0 && ry <= PAGE_H_MM) gray[y * W + x] = 246;
    }
  }
  outlined(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 0.45);
  CORNER_CENTERS_MM.forEach((c) => {
    // white quiet-zone wrapper (10.5 mm) keeps the marker isolated from the frame border
    shapes.push({ kind: 'rect', x: c.x - 5.25, y: c.y - 5.25, w: 10.5, h: 10.5, value: 246 });
    rect(c.x - CORNER_SIZE_MM / 2, c.y - CORNER_SIZE_MM / 2, CORNER_SIZE_MM, CORNER_SIZE_MM);
    rect(c.x - 0.5, c.y - 0.5, 1, 1);
    shapes.push({ kind: 'rect', x: c.x - CORNER_INNER_MM / 2, y: c.y - CORNER_INNER_MM / 2, w: CORNER_INNER_MM, h: CORNER_INNER_MM, value: 246 });
  });
  // header glyphs (simulate bold text)
  const rnd = mulberry32(3);
  for (let i = 0; i < 40; i++) rect(60 + i * 2.3, 12.5, 1.6 + rnd(), 3);
  // name boxes + example bubbles
  for (let r = 0; r < 2; r++) for (let c = 0; c < 16; c++) outlined(12.5 + c * 4.75, 40.5 + r * 6.2, 4.6, 5.2, 0.2);
  disc(22, 60.3, 1.8);
  ring(48, 60.3, 1.8);
  ring(54, 60.3, 1.8);
  ring(60, 60.3, 1.8);
  // roll grid
  for (let c = 0; c < 6; c++) outlined(ROLL_GRID.centerX + (c - 2.5) * ROLL_GRID.colPitch - 2.9, ROLL_GRID.boxTop, 5.8, 5.8, 0.35);
  for (let c = 0; c < 6; c++)
    for (let r = 0; r < 10; r++) {
      const x = ROLL_GRID.firstColX + c * ROLL_GRID.colPitch;
      const y = ROLL_GRID.bubbleTop + r * ROLL_GRID.rowPitch;
      ring(x, y, 1.9);
      if (roll[c] === String(r)) disc(x, y, 1.85);
    }
  // set grid
  LETTERS.slice(0, 4).forEach((L, k) => {
    const y = SET_GRID.firstY + k * SET_GRID.rowPitch;
    outlined(164.5, y - 3.2, 31.5, 6.4, 0.15);
    ring(SET_GRID.bubbleX, y, SET_GRID.bubbleR);
    if (set === L) disc(SET_GRID.bubbleX, y, 1.95);
  });
  // instructions + answers frame + footer
  outlined(11, REGIONS.instructionsTop, 188, 7.5, 0.2);
  outlined(11, REGIONS.answersTop, 188, REGIONS.answersBottom - REGIONS.answersTop, 0.3);
  outlined(11, REGIONS.footerTop, 60, 17, 0.3);
  const geo = answerGeometry(questionCount as never, optionsCount as never);
  for (let q = 1; q <= questionCount; q++) {
    const b = Math.floor((q - 1) / geo.rows);
    const r = (q - 1) % geo.rows;
    rect(SHEET.left + b * (geo.blockWidth + geo.blockGap) + 3, REGIONS.answersTop + (r + 0.5) * geo.rowPitch - 1, 2.5, 2);
    for (let k = 0; k < optionsCount; k++) {
      const c = bubbleCenter(q, k, geo);
      ring(c.x, c.y, 1.9);
      if ((marks[q] || []).includes(LETTERS[k])) disc(c.x, c.y, 1.8);
    }
  }
  // rasterise shapes with rotation
  const maxR = 8;
  shapes.forEach((s) => {
    const ext = s.kind === 'ring' ? s.r + s.thick : s.r;
    const bx = s.kind === 'rect' ? s.x : s.x - ext;
    const by = s.kind === 'rect' ? s.y : s.y - ext;
    const bw = s.kind === 'rect' ? s.w : 2 * ext;
    const bh = s.kind === 'rect' ? s.h : 2 * ext;
    const pad = 12;
    const x0 = Math.max(0, Math.floor((bx - pad) * PX) + MARGIN);
    const y0 = Math.max(0, Math.floor((by - pad) * PX) + MARGIN);
    const x1 = Math.min(W - 1, Math.ceil((bx + bw + pad) * PX) + MARGIN);
    const y1 = Math.min(H - 1, Math.ceil((by + bh + pad) * PX) + MARGIN);
    const value = s.kind === 'rect' && s.value !== undefined ? s.value : 20;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = (x - MARGIN) / PX;
        const py = (y - MARGIN) / PX;
        const dx = px - cx;
        const dy = py - cy;
        const rx = dx * cos - dy * sin + cx;
        const ry = dx * sin + dy * cos + cy;
        let inside = false;
        if (s.kind === 'rect') inside = rx >= s.x && rx <= s.x + s.w && ry >= s.y && ry <= s.y + s.h;
        else {
          const d = Math.hypot(rx - s.x, ry - s.y);
          inside = s.kind === 'disc' ? d <= s.r : d <= s.r && d >= s.r - s.thick;
        }
        if (inside) gray[y * W + x] = value;
      }
    }
  });
  // noise
  const nr = mulberry32(99);
  for (let i = 0; i < gray.length; i++) gray[i] = Math.max(0, Math.min(255, gray[i] + (nr() - 0.5) * 16));
  return gray;
}

async function main(): Promise<void> {
  const core = await import('../src/services/omrCore');
  const questionCount = Number(process.env.QC || 100);
  const optionsCount = 4;
  const key: Record<number, string> = {};
  for (let q = 1; q <= questionCount; q++) key[q] = LETTERS[(q * 7 + 3) % optionsCount];
  const marks = generateSampleMarks(key, questionCount, optionsCount, 42);
  const roll = '100907';
  const gray = buildImage(marks, roll, 'C', questionCount, optionsCount);
  const t0 = Date.now();
  const otsu = core.otsuThreshold(gray);
  const bin = core.binarize(gray, otsu);
  const blobs = core.connectedComponents(bin, W, H);
  const corners = core.detectCornerBlobs(blobs, W, H);
  const canonical = CORNER_CENTERS_MM.map((c) => ({ x: c.x * PX, y: c.y * PX }));
  const Hm = core.computeHomography(canonical, corners.pts);
  if (!Hm) throw new Error('homography failed');
  const warped = core.warpGray(gray, W, H, Hm, Math.round(PAGE_W_MM * PX), Math.round(PAGE_H_MM * PX));
  const otsu2 = core.otsuThreshold(warped);
  const bin2 = core.binarize(warped, otsu2);
  const blobs2 = core.connectedComponents(bin2, Math.round(PAGE_W_MM * PX), Math.round(PAGE_H_MM * PX));
  const layout = core.classifyBubbles(blobs2, Math.round(PAGE_W_MM * PX), Math.round(PAGE_H_MM * PX));
  const bubbles = layout.bubbles.map((b) => ({ ...b, fill: core.fillRatioOf(bin2, Math.round(PAGE_W_MM * PX), b.cx, b.cy, b.r) }));
  const T = 0.45;
  let correct = 0;
  let mismatched = 0;
  const read: Record<number, string[]> = {};
  bubbles.filter((b) => b.group === 'question').forEach((b) => {
    if (b.fill >= T) (read[b.question as number] ||= []).push(b.letter as string);
  });
  for (let q = 1; q <= questionCount; q++) {
    const a = [...(read[q] || [])].sort().join('');
    const e = [...(marks[q] || [])].sort().join('');
    if (a === e) correct++;
    else mismatched++;
  }
  const rollDigits: string[] = [];
  bubbles
    .filter((b) => b.group === 'roll' && b.fill >= T)
    .forEach((b) => (rollDigits[b.rollCol as number] = String(b.rollDigit)));
  const setRead = bubbles.filter((b) => b.group === 'set' && b.fill >= T).map((b) => b.letter).join('');
  console.log(JSON.stringify({
    ms: Date.now() - t0,
    otsu,
    otsu2,
    corners: corners.found,
    sourceBlobs: blobs.length,
    pageBlobs: blobs2.length,
    grid: layout.grid,
    rollCols: layout.rollCols,
    setCount: layout.setCount,
    warnings: layout.warnings,
    questionMatches: `${correct}/${questionCount}`,
    mismatched,
    roll: rollDigits.join('') || '(none)',
    set: setRead || '(none)',
    totalBubbles: bubbles.length,
    setCands: bubbles.filter((b) => b.group === 'set').map((b) => [Math.round((b.cx / PX) * 10) / 10, Math.round((b.cy / PX) * 10) / 10, Math.round(b.r * 2), b.fill]),
    qRows: [...new Set(bubbles.filter((b) => b.group === 'question').map((b) => Math.round(b.cy / PX)))].map((y) => [y, bubbles.filter((b) => b.group === 'question' && Math.round(b.cy / PX) === y).length]),
    rollRows: [...new Set(bubbles.filter((b) => b.group === 'roll').map((b) => Math.round(b.cy / PX)))].map((y) => [y, bubbles.filter((b) => b.group === 'roll' && Math.round(b.cy / PX) === y).length]),
  }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
