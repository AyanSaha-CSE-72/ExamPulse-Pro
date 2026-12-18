import type { QuestionCount, OptionsCount } from '../types/omr';

/** Canonical A4 geometry (in mm) shared by the synthetic sample-sheet renderer and the engine's corner map. */
export const PAGE_W_MM = 210;
export const PAGE_H_MM = 297;
export const CORNER_SIZE_MM = 8.5;
export const CORNER_INNER_MM = 2.5;

/** Order: top-left, top-right, bottom-left, bottom-right (matches the printed OMRSheet corner markers). */
export const CORNER_CENTERS_MM = [
  { x: 8.25, y: 8.25 },
  { x: 201.75, y: 8.25 },
  { x: 8.25, y: 288.75 },
  { x: 201.75, y: 288.75 },
];

export const SHEET = { left: 11, right: 199, top: 9.5, bottom: 287 };
export const REGIONS = {
  headerTop: 9.5,
  headerBottom: 33.5,
  identityTop: 35,
  identityBottom: 100,
  instructionsTop: 101.5,
  instructionsBottom: 109,
  answersTop: 111,
  answersBottom: 262,
  footerTop: 264,
};
export const BUBBLE_MM = 3.8;
export const BUBBLE_GAP_MM = 2.2;
export const RING_THICK_MM = 0.35;

export const ROLL_GRID = {
  boxTop: 41,
  bubbleTop: 51,
  colPitch: 9.5,
  rowPitch: 4.6,
  firstColX: 101.75,
  boxSize: 5.8,
  centerX: 125.5,
};

export const SET_GRID = { labelX: 166, bubbleX: 190, firstY: 54, rowPitch: 9, bubbleR: 2 };

export interface AnswerGeometry {
  blocks: number;
  rows: number;
  rowPitch: number;
  blockWidth: number;
  blockGap: number;
  optionsCount: number;
}

export function answerGeometry(questionCount: QuestionCount, optionsCount: OptionsCount): AnswerGeometry {
  const blocks = questionCount === 100 ? 4 : 2;
  const rows = questionCount / blocks;
  const blockGap = 3;
  const blockWidth = (SHEET.right - SHEET.left - blockGap * (blocks - 1)) / blocks;
  const rowPitch = (REGIONS.answersBottom - REGIONS.answersTop) / rows;
  return { blocks, rows, rowPitch, blockWidth, blockGap, optionsCount };
}

export function bubbleCenter(question: number, optionIndex: number, geo: AnswerGeometry): { x: number; y: number } {
  const b = Math.floor((question - 1) / geo.rows);
  const r = (question - 1) % geo.rows;
  const y = REGIONS.answersTop + (r + 0.5) * geo.rowPitch;
  const span = geo.optionsCount * BUBBLE_MM + (geo.optionsCount - 1) * BUBBLE_GAP_MM;
  const blockLeft = SHEET.left + b * (geo.blockWidth + geo.blockGap);
  const startX = blockLeft + (geo.blockWidth - span) / 2 + BUBBLE_MM / 2;
  return { x: startX + optionIndex * (BUBBLE_MM + BUBBLE_GAP_MM), y };
}
