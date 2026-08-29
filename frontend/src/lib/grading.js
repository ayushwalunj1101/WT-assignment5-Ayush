/**
 * An exact mirror of the backend GradeCalculator, used for the live preview
 * while marks are being typed and as the offline fallback for the grade
 * legend when GET /api/meta/grade-scale cannot be reached.
 *
 * The server is authoritative: a saved grade card renders the numbers that
 * came back in the response, never these. This module exists so the running
 * total under the form agrees with what the save will produce, to the digit.
 */

import { GRADING_NOTE, INSTITUTE } from './constants.js';

export const SUBJECT_COUNT = 4;
export const MSE_MAX = 30;
export const ESE_MAX = 70;
export const SUBJECT_MAX = 100;
export const TOTAL_MAX = 400;
export const PASS_MARK = 40;
export const DEFAULT_CREDITS = 4;
export const MIN_CREDITS = 1;
export const MAX_CREDITS = 6;
export const SEMESTER_CREDITS = 16;
/** Up to this many FF subjects is ATKT; beyond it the semester is FAIL. */
export const ATKT_THRESHOLD = 2;
export const GRADING_SCHEME = INSTITUTE.gradingScheme;

export const RESULT_STATUS = Object.freeze({
  PASS: 'PASS',
  ATKT: 'ATKT',
  FAIL: 'FAIL',
});

export const SUBJECT_STATUS = Object.freeze({
  PASS: 'PASS',
  FAIL: 'FAIL',
});

/**
 * Declared high to low and matched on the first `total >= min` hit. Written
 * bottom-up or with non-exclusive tests, BC (65-69) silently collapses into
 * CC (60-64); this ordering is the whole guard against that.
 */
export const GRADE_BANDS = Object.freeze([
  Object.freeze({ grade: 'AA', min: 90, max: 100, points: 10, description: 'Outstanding' }),
  Object.freeze({ grade: 'AB', min: 80, max: 89, points: 9, description: 'Excellent' }),
  Object.freeze({ grade: 'BB', min: 70, max: 79, points: 8, description: 'Very Good' }),
  Object.freeze({ grade: 'BC', min: 65, max: 69, points: 7, description: 'Good' }),
  Object.freeze({ grade: 'CC', min: 60, max: 64, points: 6, description: 'Above Average' }),
  Object.freeze({ grade: 'CD', min: 50, max: 59, points: 5, description: 'Average' }),
  Object.freeze({ grade: 'DD', min: 40, max: 49, points: 4, description: 'Pass' }),
  Object.freeze({ grade: 'FF', min: 0, max: 39, points: 0, description: 'Fail' }),
]);

export const GRADE_LETTERS = Object.freeze(GRADE_BANDS.map((band) => band.grade));

/**
 * The shape GET /api/meta/grade-scale returns, rebuilt from these constants
 * so useGradeScale() can drop it in when the request fails and the legend,
 * the input limits and the disclaimer still render.
 */
export const FALLBACK_GRADE_SCALE = Object.freeze({
  gradingScheme: GRADING_SCHEME,
  institute: INSTITUTE.shortName,
  subjectCount: SUBJECT_COUNT,
  mseMaxMarks: MSE_MAX,
  eseMaxMarks: ESE_MAX,
  subjectMaxMarks: SUBJECT_MAX,
  totalMaxMarks: TOTAL_MAX,
  subjectPassMark: PASS_MARK,
  defaultCredits: DEFAULT_CREDITS,
  minCredits: MIN_CREDITS,
  maxCredits: MAX_CREDITS,
  semesterCredits: SEMESTER_CREDITS,
  atktThreshold: ATKT_THRESHOLD,
  note: GRADING_NOTE,
  grades: Object.freeze(
    GRADE_BANDS.map((band) =>
      Object.freeze({
        grade: band.grade,
        minTotal: band.min,
        maxTotal: band.max,
        gradePoint: band.points,
        description: band.description,
      }),
    ),
  ),
});

/* ------------------------------------------------------------------ *
 * Parsing
 * ------------------------------------------------------------------ */

/**
 * Marks live in form state as strings, and '' must never become 0. Anything
 * that is not a whole number - '', '  ', '7.5', '12a', NaN - yields null.
 */
export function parseInteger(raw) {
  if (typeof raw === 'number') return Number.isInteger(raw) ? raw : null;
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (!/^[+-]?\d+$/.test(text)) return null;
  const value = Number.parseInt(text, 10);
  return Number.isSafeInteger(value) ? value : null;
}

/** A mark that is out of range is unusable, not clamped: the preview skips it. */
export function parseMark(raw, max) {
  const value = parseInteger(raw);
  if (value === null || value < 0) return null;
  return typeof max === 'number' && value > max ? null : value;
}

/** Credits fall back to 4, exactly as the server does for a null. */
export function parseCredits(raw) {
  const value = parseInteger(raw);
  if (value === null) return DEFAULT_CREDITS;
  if (value < MIN_CREDITS || value > MAX_CREDITS) return DEFAULT_CREDITS;
  return value;
}

/* ------------------------------------------------------------------ *
 * The formula
 * ------------------------------------------------------------------ */

/**
 * HALF_UP to two decimals, matching BigDecimal.setScale(2, HALF_UP) on the
 * server. The epsilon nudge keeps a quotient that is exactly x.xx5 in binary
 * (8.125, 8.375, ...) from rounding down.
 */
export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const subjectTotal = (mse, ese) =>
  mse === null || mse === undefined || ese === null || ese === undefined ? null : mse + ese;

/** Returns the band object, or null for a total outside 0...100. */
export const gradeFor = (total) => {
  if (typeof total !== 'number' || !Number.isFinite(total) || total < 0 || total > SUBJECT_MAX) {
    return null;
  }
  return GRADE_BANDS.find((band) => total >= band.min) ?? null;
};

export const gradePointFor = (total) => gradeFor(total)?.points ?? null;

/** passed(subject) == totalMarks >= 40 == grade != FF. One rule, no head minimum. */
export const isSubjectPass = (total) => typeof total === 'number' && total >= PASS_MARK;

export const subjectStatus = (total) =>
  isSubjectPass(total) ? SUBJECT_STATUS.PASS : SUBJECT_STATUS.FAIL;

export function sgpa(totalGradePoints, totalCredits) {
  if (!totalCredits || totalCredits <= 0) return 0;
  return round2(totalGradePoints / totalCredits);
}

export function percentage(totalMarksObtained, maxMarks = TOTAL_MAX) {
  if (!maxMarks || maxMarks <= 0) return 0;
  return round2((totalMarksObtained * 100) / maxMarks);
}

export function resultStatus(failCount) {
  if (failCount === 0) return RESULT_STATUS.PASS;
  return failCount <= ATKT_THRESHOLD ? RESULT_STATUS.ATKT : RESULT_STATUS.FAIL;
}

/* ------------------------------------------------------------------ *
 * Live preview
 * ------------------------------------------------------------------ */

/**
 * Accepts the form's values object (marks as strings) or a bare subjects
 * array, and reports the running totals over the subjects scored so far.
 * `maxMarks` grows with `scoredCount`, so a half-filled form shows an honest
 * percentage instead of one silently divided by 400.
 */
export function computePreview(input) {
  const subjects = Array.isArray(input)
    ? input
    : Array.isArray(input?.subjects)
      ? input.subjects
      : [];

  const rows = subjects.map((subject, index) => {
    const credits = parseCredits(subject?.credits);
    const mse = parseMark(subject?.mse, MSE_MAX);
    const ese = parseMark(subject?.ese, ESE_MAX);
    const total = subjectTotal(mse, ese);
    const band = gradeFor(total);
    const scored = band !== null;
    return {
      index,
      code: typeof subject?.code === 'string' ? subject.code.trim().toUpperCase() : '',
      name: typeof subject?.name === 'string' ? subject.name.trim() : '',
      credits,
      mse,
      ese,
      total,
      scored,
      grade: band ? band.grade : null,
      gradePoint: band ? band.points : null,
      gradePointsEarned: band ? credits * band.points : null,
      description: band ? band.description : null,
      status: scored ? subjectStatus(total) : null,
    };
  });

  const scoredRows = rows.filter((row) => row.scored);
  const scoredCount = scoredRows.length;
  const totalMarks = scoredRows.reduce((sum, row) => sum + row.total, 0);
  const totalCredits = scoredRows.reduce((sum, row) => sum + row.credits, 0);
  const totalGradePoints = scoredRows.reduce((sum, row) => sum + row.gradePointsEarned, 0);
  const failCount = scoredRows.filter((row) => row.status === SUBJECT_STATUS.FAIL).length;
  const maxMarks = scoredCount * SUBJECT_MAX;

  return {
    rows,
    complete: rows.length === SUBJECT_COUNT && scoredCount === SUBJECT_COUNT,
    scoredCount,
    totalMarks,
    maxMarks,
    totalCredits,
    totalGradePoints,
    percentage: percentage(totalMarks, maxMarks),
    sgpa: sgpa(totalGradePoints, totalCredits),
    passCount: scoredCount - failCount,
    failCount,
    resultStatus: resultStatus(failCount),
  };
}
