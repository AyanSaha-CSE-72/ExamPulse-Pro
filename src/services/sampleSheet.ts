import type { QuestionCount, OptionsCount, SetCode } from '../types/omr';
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
  RING_THICK_MM,
  answerGeometry,
  bubbleCenter,
} from '../utils/omrLayout';
import { LETTERS, mulberry32, generateSampleMarks } from '../utils/helpers';

export { generateSampleMarks };

export const SAMPLE_DPI = 150;
const PX = SAMPLE_DPI / 25.4;
const MARGIN_PX = 90;
const PAGE_W = Math.round(PAGE_W_MM * PX);
const PAGE_H = Math.round(PAGE_H_MM * PX);
export const SAMPLE_W = PAGE_W + MARGIN_PX * 2;
export const SAMPLE_H = PAGE_H + MARGIN_PX * 2;

export interface SampleSheetSpec {
  questionCount: QuestionCount;
  optionsCount: OptionsCount;
  roll: string;
  set: SetCode;
  marks: Record<number, string[]>;
  instituteName: string;
  examTitle: string;
  examDate: string;
  subjectName: string;
  mode: 'Academic' | 'Admission';
  studentName: string;
  rotationDeg: number;
  seed: number;
  /** Phone-photo look: slight keystone perspective, lateral shift and uneven lighting. */
  phoneLike?: boolean;
}

type Ctx = CanvasRenderingContext2D;

/** Draws the OMR sheet (paper layer only) in mm coordinates. */
function drawPage(ctx: Ctx, spec: SampleSheetSpec): void {
  const rnd = mulberry32(spec.seed + 11);
  const ink = (): string => 'rgba(22,22,26,1)';
  const paper = '#f6f5f1';
  ctx.scale(PX, PX);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, PAGE_W_MM, PAGE_H_MM);

  const text = (
    str: string,
    x: number,
    y: number,
    size: number,
    align: CanvasTextAlign = 'left',
    weight: number | string = 600,
    family: 'sans' | 'mono' = 'sans',
    color?: string,
  ): void => {
    ctx.font = `${weight} ${size}px ${family === 'mono' ? '"JetBrains Mono", Menlo, monospace' : '"Plus Jakarta Sans", Arial, sans-serif'}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color || ink();
    ctx.fillText(str, x, y);
  };
  const rect = (x: number, y: number, w: number, h: number, fill?: string): void => {
    ctx.fillStyle = fill || ink();
    ctx.fillRect(x, y, w, h);
  };
  const outlined = (x: number, y: number, w: number, h: number, fill = '#ffffff', lw = 0.25, stroke = '#2a2a2e'): void => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.strokeRect(x, y, w, h);
  };
  const ring = (x: number, y: number, r: number): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.arc(x, y, Math.max(0.3, r - RING_THICK_MM), 0, Math.PI * 2, true);
    ctx.fillStyle = ink();
    ctx.fill('evenodd');
  };
  const disc = (x: number, y: number, r: number): void => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = ink();
    ctx.fill();
  };
  const line = (x1: number, y1: number, x2: number, y2: number, lw = 0.3, color?: string): void => {
    ctx.strokeStyle = color || ink();
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  // Timing tracks + frame border
  for (let i = 0; i < 42; i++) {
    const y = 18 + i * (261 / 41);
    rect(1.2, y, 1.8, 1.8);
    rect(206.9, y, 1.8, 1.8);
  }
  outlined(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, '#ffffff', 0.45);
  // Corner alignment markers (white quiet-zone wrapper keeps them isolated from the frame border)
  CORNER_CENTERS_MM.forEach((c) => {
    rect(c.x - 5.25, c.y - 5.25, 10.5, 10.5, paper);
    rect(c.x - CORNER_SIZE_MM / 2, c.y - CORNER_SIZE_MM / 2, CORNER_SIZE_MM, CORNER_SIZE_MM);
    rect(c.x - CORNER_INNER_MM / 2, c.y - CORNER_INNER_MM / 2, CORNER_INNER_MM, CORNER_INNER_MM, paper);
    rect(c.x - 0.5, c.y - 0.5, 1, 1);
  });

  // Header
  text(spec.instituteName, 105, 14.2, 4.1, 'center', 800);
  text('Directorate of Academic Evaluations & Competitive Examinations', 105, 18.6, 2.5, 'center', 600);
  line(72, 20.8, 138, 20.8, 0.3);
  text(spec.examTitle.slice(0, 70), 105, 24.2, 3.3, 'center', 800);
  text(spec.subjectName, 105, 27.8, 2.4, 'center', 500);
  let bx = 11.5;
  while (bx < 40) {
    const w = 0.25 + Math.floor(rnd() * 4) * 0.22;
    rect(bx, 11, w, 5);
    bx += w + 0.25 + rnd() * 0.3;
  }
  text('OMR-2026-NTA-90412', 11.5, 18, 2.2, 'left', 600, 'mono');
  rect(170, 10.5, 28, 4.2);
  text(spec.mode === 'Admission' ? 'ADMISSION / ENTRANCE' : 'ACADEMIC ASSESSMENT', 184, 12.7, 2.1, 'center', 800, 'sans', paper);
  text(`DATE: ${spec.examDate}`, 198, 17.4, 2.3, 'right', 600, 'mono');
  text('TIME: 180 MINS | MARKS: 400', 198, 20.4, 2.1, 'right', 500, 'mono');
  outlined(11, 29.5, 188, 3.6, '#f0f0ee', 0.2);
  text(`SUBJECT: ${spec.subjectName.slice(0, 30)}   CODE: PHM-101   CENTER: CTR-4802`, 12, 31.4, 2.2, 'left', 600, 'mono');

  // Candidate name box
  outlined(11, 35, 78, 64);
  text('1. CANDIDATE NAME (IN CAPITAL LETTERS)', 12.5, 38.3, 2.8, 'left', 800);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 16; col++) {
      const x = 12.5 + col * 4.75;
      const y = 40.5 + row * 6.2;
      outlined(x, y, 4.6, 5.2, '#ffffff', 0.2, '#444');
      const ch = spec.studentName.toUpperCase()[row * 16 + col];
      if (ch && ch !== ' ') text(ch, x + 2.3, y + 2.8, 3, 'center', 700, 'mono');
    }
  }
  text('Leave one box blank between First, Middle, and Last Name.', 12.5, 54.3, 2.1, 'left', 400);
  line(11, 57.3, 89, 57.3, 0.15, '#bbb');
  text('CORRECT:', 13, 60.5, 2.3, 'left', 800);
  disc(22, 60.3, 1.8);
  text('A', 22, 60.7, 1.9, 'center', 800, 'sans', paper);
  text('WRONG:', 40, 60.5, 2.3, 'left', 800);
  ring(48, 60.3, 1.8);
  text('✓', 48, 60.5, 2.4, 'center', 700, 'sans', '#b91c1c');
  ring(54, 60.3, 1.8);
  text('✕', 54, 60.4, 2.2, 'center', 700, 'sans', '#b91c1c');
  ring(60, 60.3, 1.8);
  rect(60, 58.6, 1.8, 3.4);

  // Roll number grid
  outlined(91.5, 35, 68, 64);
  text('2. ROLL NUMBER (6 DIGITS)', 125.5, 38.3, 2.8, 'center', 800);
  for (let c = 0; c < 6; c++) {
    const x = ROLL_GRID.centerX + (c - 2.5) * ROLL_GRID.colPitch;
    outlined(x - 2.9, ROLL_GRID.boxTop, 5.8, 5.8, '#f1f1ef', 0.35);
    text(spec.roll[c] || '', x, ROLL_GRID.boxTop + 3, 3.6, 'center', 800, 'mono');
  }
  for (let c = 0; c < 6; c++) {
    for (let r = 0; r < 10; r++) {
      const x = ROLL_GRID.firstColX + c * ROLL_GRID.colPitch;
      const y = ROLL_GRID.bubbleTop + r * ROLL_GRID.rowPitch;
      ring(x, y, 1.9);
      text(String(r), x, y + 0.15, 1.8, 'center', 700, 'mono');
      if (spec.roll[c] === String(r)) disc(x + (rnd() - 0.5) * 0.3, y + (rnd() - 0.5) * 0.3, 1.85);
    }
  }

  // Set code (bubble A–D printed top to bottom = Set 1–4)
  outlined(162.5, 35, 35.5, 64);
  text('3. SET CODE', 180, 38.3, 2.8, 'center', 800);
  outlined(175, 41, 10, 7, '#f1f1ef', 0.4);
  text(spec.set, 180, 44.7, 4.4, 'center', 800, 'mono');
  LETTERS.slice(0, 4).forEach((L, k) => {
    const y = SET_GRID.firstY + k * SET_GRID.rowPitch;
    outlined(164.5, y - 3.2, 31.5, 6.4, '#ffffff', 0.15, '#cfd0d4');
    text(`SET ${k + 1} (${L})`, SET_GRID.labelX, y, 2.5, 'left', 800, 'mono');
    ring(SET_GRID.bubbleX, y, SET_GRID.bubbleR);
    text(L, SET_GRID.bubbleX, y + 0.1, 1.9, 'center', 700, 'mono');
    if (spec.set === L) disc(SET_GRID.bubbleX, y, 1.95);
  });

  // Instructions
  outlined(11, REGIONS.instructionsTop, 188, 7.5, '#f7f7f5', 0.2);
  rect(12, 102.5, 17, 2.6);
  text('INSTRUCTIONS', 20.5, 103.9, 1.9, 'center', 800, 'sans', '#ffffff');
  text(
    '1. Use Blue or Black Ball Point Pen only.   2. Darken only ONE bubble per question completely.   3. Do not make stray marks on corner alignment blocks.',
    30.5,
    104,
    2.1,
    'left',
    600,
  );
  text('Rough work will not be evaluated. Do not fold or staple this sheet.', 12, 107.3, 2, 'left', 400);

  // Answer grid
  outlined(11, REGIONS.answersTop, 188, REGIONS.answersBottom - REGIONS.answersTop);
  const geo = answerGeometry(spec.questionCount, spec.optionsCount);
  const letters = LETTERS.slice(0, spec.optionsCount);
  for (let b = 0; b < geo.blocks; b++) {
    const left = SHEET.left + b * (geo.blockWidth + geo.blockGap);
    outlined(left + 0.5, 112, geo.blockWidth - 1, 4.5, '#f2f3f3', 0.15, '#d9dadd');
    text('Q.NO', left + 4.5, 114.3, 2.2, 'center', 800, 'mono');
    letters.forEach((L, k) => {
      const c = bubbleCenter(1 + b * geo.rows, k, geo);
      text(L, c.x, 114.3, 2.2, 'center', 800, 'mono');
    });
  }
  for (let q = 1; q <= spec.questionCount; q++) {
    const b = Math.floor((q - 1) / geo.rows);
    const r = (q - 1) % geo.rows;
    const left = SHEET.left + b * (geo.blockWidth + geo.blockGap);
    const rowY = REGIONS.answersTop + (r + 0.5) * geo.rowPitch;
    if (r % 5 === 4 && r !== geo.rows - 1) {
      line(left + 0.5, REGIONS.answersTop + (r + 1) * geo.rowPitch, left + geo.blockWidth - 0.5, REGIONS.answersTop + (r + 1) * geo.rowPitch, 0.1, '#ddd');
    }
    text(String(q).padStart(2, '0'), left + 4.5, rowY, 2.6, 'center', 700, 'mono');
    letters.forEach((L, k) => {
      const c = bubbleCenter(q, k, geo);
      ring(c.x, c.y, 1.9);
      text(L, c.x, c.y + 0.15, 1.8, 'center', 700, 'mono');
      if ((spec.marks[q] || []).includes(L)) {
        disc(c.x + (rnd() - 0.5) * 0.4, c.y + (rnd() - 0.5) * 0.4, 1.7 + rnd() * 0.2);
      }
    });
  }

  // Footer
  outlined(11, REGIONS.footerTop, 60, 17);
  text("CANDIDATE'S SIGNATURE (WITH DATE)", 12.5, 266.5, 2.4, 'left', 800);
  line(12.5, 274, 69.5, 274, 0.2, '#999');
  outlined(75, REGIONS.footerTop, 60, 17);
  text("INVIGILATOR'S SIGNATURE & STAMP", 76.5, 266.5, 2.4, 'left', 800);
  line(76.5, 274, 133.5, 274, 0.2, '#999');
  outlined(139, REGIONS.footerTop, 60, 17, '#f5f5f3');
  text('OMR CALIBRATION CODE', 140.5, 267, 2.2, 'left', 800, 'mono');
  text('SCAN GRID: A4-ISO-210', 140.5, 271, 2, 'left', 500, 'mono');
  text('DO NOT FOLD SHEET', 140.5, 275, 2, 'left', 800, 'mono');
}

/**
 * Renders a synthetic "scanned" OMR sheet: desk background, rotation, scanner noise and – when
 * `phoneLike` – a mild keystone perspective with uneven lighting, like a phone photo.
 */
export function renderSampleSheet(spec: SampleSheetSpec): HTMLCanvasElement {
  const page = document.createElement('canvas');
  page.width = PAGE_W;
  page.height = PAGE_H;
  const pctx = page.getContext('2d');
  if (pctx) drawPage(pctx, spec);

  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_W;
  canvas.height = SAMPLE_H;
  const ctx = canvas.getContext('2d') as Ctx;
  ctx.fillStyle = '#d6d3cc';
  ctx.fillRect(0, 0, SAMPLE_W, SAMPLE_H);
  ctx.save();
  ctx.translate(SAMPLE_W / 2, SAMPLE_H / 2);
  ctx.rotate((spec.rotationDeg * Math.PI) / 180);
  ctx.translate(-SAMPLE_W / 2, -SAMPLE_H / 2);
  const keystone = spec.phoneLike ? 0.08 : 0;
  const shift = spec.phoneLike ? PAGE_W * 0.01 : 0;
  const N = 160;
  const sliceH = PAGE_H / N;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    const s = 1 + keystone * (t - 0.5);
    const sy = i * sliceH;
    const dx = MARGIN_PX + (PAGE_W - PAGE_W * s) / 2 + shift * (t - 0.5);
    const dy = MARGIN_PX + sy;
    ctx.drawImage(page, 0, sy, PAGE_W, sliceH + 1, dx, dy, PAGE_W * s, sliceH + 1);
  }
  ctx.restore();

  // Scanner noise (+ uneven lighting for phone photos)
  const img = ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);
  const d = img.data;
  if (spec.phoneLike) {
    for (let y = 0; y < SAMPLE_H; y++) {
      const fy = 1 - 0.12 * (y / SAMPLE_H);
      const row = y * SAMPLE_W;
      for (let x = 0; x < SAMPLE_W; x++) {
        const i = (row + x) * 4;
        const f = fy * (1 - 0.06 * (x / SAMPLE_W));
        const n = (Math.random() - 0.5) * 18;
        d[i] = d[i] * f + n;
        d[i + 1] = d[i + 1] * f + n;
        d[i + 2] = d[i + 2] * f + n;
      }
    }
  } else {
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 16;
      d[i] += n;
      d[i + 1] += n;
      d[i + 2] += n;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
