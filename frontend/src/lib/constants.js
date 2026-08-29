/**
 * Fixed strings and seed data for the VIT Pune examination results portal.
 *
 * Every literal here is printed on something that reads as an official
 * document, so it is stored once and copied verbatim from the build
 * specification. This module imports nothing: it is the bottom of the
 * frontend's dependency graph.
 */

export const APP_NAME = 'Examination Results Portal';

/**
 * Required verbatim on the grade-card footer, in the README and in the
 * `note` field of GET /api/meta/grade-scale. The band boundaries are adopted
 * by this application; only the grade points and the 40% floor are published
 * by the institute, and the document has to say so.
 */
export const GRADING_NOTE =
  'Absolute grading table adopted for this application. VIT Pune publishes the grade points and the 40% pass floor; it does not publish marks-to-grade band boundaries.';

export const INSTITUTE = Object.freeze({
  trust: "Bansilal Ramnath Agarwal Charitable Trust's",
  name: 'Vishwakarma Institute of Technology, Pune - 411037',
  shortName: 'Vishwakarma Institute of Technology, Pune',
  autonomy: 'An Autonomous Institute affiliated to Savitribai Phule Pune University',
  office: 'Office of the Controller of Examinations',
  documentTitle: 'Statement of Marks - Semester Grade Sheet',
  yearLabel: 'T.Y. (Third Year)',
  gradingScheme: 'VIT-PUNE-10-POINT',
  gradingNote: GRADING_NOTE,
  computerGenerated: 'This is a computer-generated statement and does not require a signature.',
  signatory: 'Controller of Examinations',
});

/** Shown under the live preview so nobody mistakes a client estimate for the record. */
export const PREVIEW_NOTE =
  'Provisional. Final values are recomputed and confirmed by the server on save.';

/* ------------------------------------------------------------------ *
 * Form seed data
 * ------------------------------------------------------------------ */

export const PROGRAMMES = Object.freeze([
  'B.Tech. (Computer Engineering)',
  'B.Tech. (Information Technology)',
  'B.Tech. (Artificial Intelligence and Data Science)',
  'B.Tech. (Electronics and Telecommunication Engineering)',
]);

export const DEFAULT_PROGRAMME = PROGRAMMES[0];

export const SEMESTERS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
export const MIN_SEMESTER = 1;
export const MAX_SEMESTER = 8;
export const DEFAULT_SEMESTER = 5;

export const DEFAULT_ACADEMIC_YEAR = '2025-26';

/**
 * The four real VIT Pune TY Computer Engineering Module V courses, in the
 * ascending-code order the API contract and the worked example both use.
 * The entry form pre-fills these rows so a demo is one paste of marks.
 */
export const DEFAULT_SUBJECTS = Object.freeze([
  Object.freeze({ code: 'CS3051', name: 'Operating System', credits: 4 }),
  Object.freeze({ code: 'CS3052', name: 'Computer Networks', credits: 4 }),
  Object.freeze({ code: 'CS3205', name: 'Design and Analysis of Algorithms', credits: 4 }),
  Object.freeze({ code: 'CS3215', name: 'Web Technology', credits: 4 }),
]);

/* ------------------------------------------------------------------ *
 * Register (GET /api/results) query vocabulary
 * ------------------------------------------------------------------ */

export const RESULT_STATUSES = Object.freeze(['PASS', 'ATKT', 'FAIL']);

export const STATUS_FILTER_OPTIONS = Object.freeze([
  Object.freeze({ value: '', label: 'All results' }),
  Object.freeze({ value: 'PASS', label: 'Pass' }),
  Object.freeze({ value: 'ATKT', label: 'ATKT' }),
  Object.freeze({ value: 'FAIL', label: 'Fail' }),
]);

/** Mirrors the server's sort allow-list exactly; anything else is a 400. */
export const SORT_OPTIONS = Object.freeze([
  Object.freeze({ value: 'createdAt', label: 'Date added' }),
  Object.freeze({ value: 'studentName', label: 'Student name' }),
  Object.freeze({ value: 'prn', label: 'PRN' }),
  Object.freeze({ value: 'sgpa', label: 'SGPA' }),
  Object.freeze({ value: 'percentage', label: 'Percentage' }),
  Object.freeze({ value: 'totalMarksObtained', label: 'Total marks' }),
]);

export const SORT_FIELDS = Object.freeze(SORT_OPTIONS.map((option) => option.value));
export const DEFAULT_SORT = 'createdAt';

export const ORDER_OPTIONS = Object.freeze([
  Object.freeze({ value: 'asc', label: 'Ascending' }),
  Object.freeze({ value: 'desc', label: 'Descending' }),
]);

export const ORDERS = Object.freeze(['asc', 'desc']);
export const DEFAULT_ORDER = 'desc';

export const PAGE_SIZE = 10;
export const PAGE_SIZE_OPTIONS = Object.freeze([10, 25, 50]);
export const MIN_PAGE_SIZE = 1;
export const MAX_PAGE_SIZE = 100;

/** The server trims and caps `q` at 60 characters, so the input does too. */
export const SEARCH_MAX_LENGTH = 60;
export const SEARCH_DEBOUNCE_MS = 300;
/** The live preview is announced only once typing settles. */
export const ANNOUNCE_DEBOUNCE_MS = 700;
export const RECENT_RESULTS_COUNT = 5;

/* ------------------------------------------------------------------ *
 * Chrome
 * ------------------------------------------------------------------ */

export const NAV_ITEMS = Object.freeze([
  Object.freeze({ to: '/', label: 'Dashboard', end: true }),
  Object.freeze({ to: '/results', label: 'Results', end: false }),
  Object.freeze({ to: '/results/new', label: 'Enter Result', end: false }),
]);

export const THEMES = Object.freeze(['light', 'dark', 'system']);
export const DEFAULT_THEME = 'system';

/** The only browser-persisted state in the application. */
export const THEME_STORAGE_KEY = 'vit-results-theme';

export const STORAGE_KEYS = Object.freeze({
  theme: THEME_STORAGE_KEY,
});
