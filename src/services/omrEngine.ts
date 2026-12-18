import type { BubbleRead, RollRead, SetRead, AnswerKeyMap, MarkingRule, BubbleStatus } from '../types/exam';
import type { OptionsCount, SetCode } from '../types/omr';
import { CORNER_CENTERS_MM, PAGE_W_MM, PAGE_H_MM } from '../utils/omrLayout';
import {
  RawBubble,
  rgbToGray,
  otsuThreshold,
  binarize,
  connectedComponents,
  detectCornerBlobs,
  computeHomography,
  warpGray,
  classifyBubbles,
  fillRatioOf,
} from './omrCore';

export const ENGINE_DPI = 150;
export const MM2PX = ENGINE_DPI / 25.4;
export const WARP_W = Math.round(PAGE_W_MM * MM2PX);
export const WARP_H = Math.round(PAGE_H_MM * MM2PX);

export type ImageSource = HTMLImageElement | HTMLCanvasElement;

export interface OverlayMark {
  x: number;
  y: number;
  r: number;
  group: 'corner' | 'question' | 'roll' | 'set';
  question?: number;
  letter?: string;
  marked?: boolean;
  status?: BubbleStatus;
}

export interface EngineLog {
  step: string;
  ms: number;
  detail?: string;
}

export interface EngineOptions {
  fillThreshold?: number;
  optionsCount?: OptionsCount;
}

export interface Evaluation {
  questions: BubbleRead[];
  roll: RollRead | null;
  set: SetRead;
  overlay: OverlayMark[];
  warnings: string[];
}

export interface EngineOutput {
  warpCanvas: HTMLCanvasElement;
  bubbles: RawBubble[];
  evaluation: Evaluation;
  otsu: number;
  fillThreshold: number;
  corners: Array<{ x: number; y: number }>;
  cornersDetected: number;
  skewDeg: number;
  grid: { blocks: number; rows: number } | null;
  bubbleCount: number;
  log: EngineLog[];
  warnings: string[];
  totalMs: number;
  sourceSize: { w: number; h: number };
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('The image could not be decoded. Please use a JPG or PNG file.'));
    img.src = url;
  });
}

export async function loadImageFromFile(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    return await loadImageFromUrl(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Re-evaluates bubble fills against a new threshold without re-scanning the image. */
export function evaluateLayout(bubbles: RawBubble[], fillThreshold: number, optionsCount?: number): Evaluation {
  const warnings: string[] = [];
  const overlay: OverlayMark[] = CORNER_CENTERS_MM.map((c) => ({
    x: c.x * MM2PX,
    y: c.y * MM2PX,
    r: 4.25 * MM2PX,
    group: 'corner',
  }));
  const isMarked = (b: RawBubble): boolean => b.fill >= fillThreshold;

  const byQuestion = new Map<number, RawBubble[]>();
  bubbles.filter((b) => b.group === 'question').forEach((b) => {
    const list = byQuestion.get(b.question as number) || [];
    list.push(b);
    byQuestion.set(b.question as number, list);
  });
  const questions: BubbleRead[] = [...byQuestion.keys()]
    .sort((a, b) => a - b)
    .map((q) => {
      const list = byQuestion.get(q) || [];
      const marked = list.filter(isMarked).map((b) => b.letter as string);
      const fill: Record<string, number> = {};
      list.forEach((b) => {
        fill[b.letter as string] = Math.round(b.fill * 1000) / 1000;
      });
      let status: BubbleStatus = 'ok';
      let answer: string | null = null;
      if (optionsCount && list.length !== optionsCount) {
        status = 'invalid';
        warnings.push(`Q${q}: ${list.length} bubbles detected (expected ${optionsCount})`);
      } else if (marked.length === 0) {
        status = 'blank';
      } else if (marked.length > 1) {
        status = 'double';
        warnings.push(`Q${q} double-marked (${marked.sort().join(' + ')})`);
      } else {
        answer = marked[0];
      }
      list.forEach((b) => overlay.push({ x: b.cx, y: b.cy, r: b.r, group: 'question', question: q, letter: b.letter, marked: isMarked(b), status }));
      return { question: q, status, answer, marked: marked.sort(), fill };
    });

  // Roll number
  const rollGroups = new Map<number, RawBubble[]>();
  bubbles.filter((b) => b.group === 'roll').forEach((b) => {
    const list = rollGroups.get(b.rollCol as number) || [];
    list.push(b);
    rollGroups.set(b.rollCol as number, list);
  });
  let roll: RollRead | null = null;
  if (rollGroups.size) {
    const digits: Array<number | null> = Array(6).fill(null);
    const status: RollRead['status'] = Array(6).fill('missing');
    [...rollGroups.keys()]
      .sort((a, b) => a - b)
      .slice(0, 6)
      .forEach((col) => {
        const list = rollGroups.get(col) || [];
        const marked = list.filter(isMarked);
        if (marked.length === 1) {
          digits[col] = marked[0].rollDigit as number;
          status[col] = 'ok';
          overlay.push({ x: marked[0].cx, y: marked[0].cy, r: marked[0].r, group: 'roll' });
        } else if (marked.length === 0) {
          status[col] = 'blank';
          warnings.push(`Roll number digit ${col + 1} is blank`);
        } else {
          status[col] = 'double';
          marked.forEach((m) => overlay.push({ x: m.cx, y: m.cy, r: m.r, group: 'roll' }));
          warnings.push(`Roll number digit ${col + 1} is double-marked`);
        }
      });
    const value = digits.every((d) => d !== null) ? digits.join('') : null;
    roll = { digits, status, value };
  }

  // Set code
  const setBubbles = bubbles.filter((b) => b.group === 'set');
  let set: SetRead = { value: null, status: 'not-detected' };
  if (setBubbles.length) {
    const marked = setBubbles.filter(isMarked);
    marked.forEach((m) => overlay.push({ x: m.cx, y: m.cy, r: m.r, group: 'set' }));
    if (marked.length === 1) set = { value: (marked[0].letter as string) as SetCode, status: 'ok' };
    else if (marked.length === 0) {
      set = { value: null, status: 'blank' };
      warnings.push('Set code bubble is blank');
    } else {
      set = { value: null, status: 'double' };
      warnings.push('Set code is double-marked');
    }
  }

  return { questions, roll, set, overlay, warnings };
}

export interface GradeSummary {
  correct: number;
  wrong: number;
  blank: number;
  double: number;
  score: number;
  maxScore: number;
  percent: number;
  answers: Record<number, string>;
}

export function gradeSheet(
  questions: BubbleRead[],
  key: AnswerKeyMap,
  marking: MarkingRule,
  questionCount: number,
): GradeSummary {
  const byQ = new Map(questions.map((q) => [q.question, q]));
  let correct = 0;
  let wrong = 0;
  let blank = 0;
  let double = 0;
  const answers: Record<number, string> = {};
  for (let q = 1; q <= questionCount; q++) {
    const read = byQ.get(q);
    if (!read || read.status === 'blank' || read.status === 'invalid') {
      blank++;
      continue;
    }
    if (read.status === 'double') {
      double++;
      wrong++;
      continue;
    }
    answers[q] = read.answer as string;
    if (!key[q]) {
      // No saved key for this question – leave it unscored rather than penalising the student.
      blank++;
      continue;
    }
    if (read.answer === key[q]) correct++;
    else wrong++;
  }
  const maxScore = questionCount * marking.marksPerCorrect;
  const raw = correct * marking.marksPerCorrect - wrong * marking.negativePerWrong;
  const score = Math.round(raw * 100) / 100;
  const percent = maxScore ? Math.max(0, Math.min(100, (score / maxScore) * 100)) : 0;
  return { correct, wrong, blank, double, score, maxScore, percent, answers };
}

export async function processOmrImage(source: ImageSource, opts: EngineOptions = {}): Promise<EngineOutput> {
  const t0 = performance.now();
  const log: EngineLog[] = [];
  const lap = (step: string, since: number, detail?: string): number => {
    log.push({ step, ms: Math.max(0, Math.round(performance.now() - since)), detail });
    return performance.now();
  };

  const sw0 = (source as HTMLImageElement).naturalWidth || source.width;
  const sh0 = (source as HTMLImageElement).naturalHeight || source.height;
  if (!sw0 || !sh0) throw new Error('The image is empty or could not be read.');
  const maxSide = 1400;
  const scale = Math.min(1, maxSide / Math.max(sw0, sh0));
  const sw = Math.max(1, Math.round(sw0 * scale));
  const sh = Math.max(1, Math.round(sh0 * scale));
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = sw;
  srcCanvas.height = sh;
  const sctx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!sctx) throw new Error('Canvas 2D is not available in this browser.');
  sctx.drawImage(source, 0, 0, sw, sh);
  const rgba = sctx.getImageData(0, 0, sw, sh).data;

  let t = performance.now();
  const gray = rgbToGray(rgba);
  t = lap('Grayscale conversion', t, `${sw} × ${sh} px`);
  const otsuSrc = otsuThreshold(gray);
  const binSrc = binarize(gray, otsuSrc);
  t = lap('Otsu darkness threshold', t, `threshold ${otsuSrc}`);
  const srcBlobs = connectedComponents(binSrc, sw, sh);
  t = lap('Connected components (scan)', t, `${srcBlobs.length} regions`);
  const corners = detectCornerBlobs(srcBlobs, sw, sh);
  t = lap(
    'Corner alignment markers',
    t,
    corners.found === 4 ? '4 / 4 black markers locked' : `${corners.found} / 4 markers found – falling back to page bounds`,
  );
  const canonical = CORNER_CENTERS_MM.map((c) => ({ x: c.x * MM2PX, y: c.y * MM2PX }));
  const H = computeHomography(canonical, corners.pts);
  if (!H) throw new Error('Perspective alignment failed – the sheet corners could not be resolved.');
  const warped = warpGray(gray, sw, sh, H, WARP_W, WARP_H);
  t = lap('Perspective alignment (homography warp)', t, `${WARP_W} × ${WARP_H} px @ ${ENGINE_DPI} DPI`);
  const otsu = otsuThreshold(warped);
  const bin = binarize(warped, otsu);
  t = lap('Binarisation of aligned page', t, `threshold ${otsu}`);
  const blobs = connectedComponents(bin, WARP_W, WARP_H);
  t = lap('Connected components (page)', t, `${blobs.length} regions`);
  const layout = classifyBubbles(blobs, WARP_W, WARP_H, opts.optionsCount ?? 4);
  t = lap(
    'Bubble grid analysis',
    t,
    layout.grid ? `${layout.grid.blocks} column block(s) × ${layout.grid.rows} rows` : 'no answer grid found',
  );
  const bubbles = layout.bubbles.map((b) => ({ ...b, fill: fillRatioOf(bin, WARP_W, b.cx, b.cy, b.r) }));
  t = lap('Fill-ratio measurement', t, `${bubbles.length} bubbles measured`);

  const fillThreshold = opts.fillThreshold ?? 0.45;
  const evaluation = evaluateLayout(bubbles, fillThreshold, opts.optionsCount);
  t = lap('Double-mark / blank detection', t, `${evaluation.warnings.length} note(s)`);

  const warpCanvas = document.createElement('canvas');
  warpCanvas.width = WARP_W;
  warpCanvas.height = WARP_H;
  const wctx = warpCanvas.getContext('2d');
  if (wctx) {
    const img = wctx.createImageData(WARP_W, WARP_H);
    for (let i = 0, j = 0; i < warped.length; i++, j += 4) {
      img.data[j] = warped[i];
      img.data[j + 1] = warped[i];
      img.data[j + 2] = warped[i];
      img.data[j + 3] = 255;
    }
    wctx.putImageData(img, 0, 0);
  }

  const [tl, tr] = corners.pts;
  const skewDeg = corners.found === 4 ? (Math.atan2(tr.y - tl.y, tr.x - tl.x) * 180) / Math.PI : 0;

  return {
    warpCanvas,
    bubbles,
    evaluation,
    otsu,
    fillThreshold,
    corners: corners.pts,
    cornersDetected: corners.found,
    skewDeg: Math.round(skewDeg * 100) / 100,
    grid: layout.grid,
    bubbleCount: bubbles.length,
    log,
    warnings: [...layout.warnings, ...evaluation.warnings],
    totalMs: Math.round(performance.now() - t0),
    sourceSize: { w: sw0, h: sh0 },
  };
}
