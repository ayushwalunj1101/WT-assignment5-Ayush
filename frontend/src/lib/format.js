/**
 * Presentation helpers: form-path plumbing, request/response translation and
 * the en-IN number and date formatters.
 *
 * The two-decimal rule is not cosmetic. The API sends `"sgpa": 8.5` because
 * JSON has no trailing zeros; a document that claims to be a grade sheet must
 * still print `8.50`, so every SGPA and percentage goes through here.
 */

import {
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_PROGRAMME,
  DEFAULT_SEMESTER,
  DEFAULT_SUBJECTS,
} from './constants.js';
import { DEFAULT_CREDITS, ESE_MAX, MSE_MAX, parseInteger } from './grading.js';

/** Printed wherever a value is genuinely absent, never in place of a zero. */
export const EM_DASH = '—';

/* ------------------------------------------------------------------ *
 * Strings
 * ------------------------------------------------------------------ */

export function collapseWhitespace(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function plural(count, one, many) {
  return count === 1 ? one : many;
}

const ROMAN_NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function toRoman(value) {
  const n = parseInteger(value);
  return n !== null && n > 0 && n < ROMAN_NUMERALS.length ? ROMAN_NUMERALS[n] : String(value ?? '');
}

/** 5 -> 'Semester V' */
export function formatSemesterShort(value) {
  const roman = toRoman(value);
  return roman ? `Semester ${roman}` : EM_DASH;
}

/** 5 -> 'Semester V (Module V)', the wording the grade card carries. */
export function formatSemester(value) {
  const roman = toRoman(value);
  return roman ? `Semester ${roman} (Module ${roman})` : EM_DASH;
}

/** '122B1F0034' + 5 -> '122B1F0034_Semester-5_GradeSheet' (the Save-as-PDF name). */
export function gradeSheetFilename(prn, semester) {
  const safePrn = String(prn ?? 'result').replace(/[^A-Za-z0-9]+/g, '') || 'result';
  const safeSemester = parseInteger(semester) ?? '';
  return `${safePrn}_Semester-${safeSemester}_GradeSheet`;
}

/* ------------------------------------------------------------------ *
 * Field paths
 * ------------------------------------------------------------------ */

/**
 * Deterministic input ids, so ErrorSummary can link to a field that has not
 * registered itself: fieldId('subjects.0.mse') -> 'f-subjects-0-mse'.
 * Bracketed server keys are accepted too and normalise to the same id.
 */
export function fieldId(path) {
  const slug = String(path ?? '')
    .replace(/\[(\d+)\]/g, '.$1')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `f-${slug}`;
}

const SERVER_LEAF_TO_FORM_LEAF = { mseMarks: 'mse', eseMarks: 'ese' };
const FORM_LEAF_TO_SERVER_LEAF = { mse: 'mseMarks', ese: 'eseMarks' };

/** 'subjects[0].mseMarks' -> 'subjects.0.mse' */
export function serverKeyToFormPath(key) {
  const path = String(key ?? '').replace(/\[(\d+)\]/g, '.$1');
  const cut = path.lastIndexOf('.');
  if (cut === -1) return path;
  const leaf = path.slice(cut + 1);
  const mapped = SERVER_LEAF_TO_FORM_LEAF[leaf];
  return mapped ? `${path.slice(0, cut + 1)}${mapped}` : path;
}

/** 'subjects.0.mse' -> 'subjects[0].mseMarks' */
export function formPathToServerKey(path) {
  const bracketed = String(path ?? '').replace(/\.(\d+)(?=\.|$)/g, '[$1]');
  const cut = bracketed.lastIndexOf('.');
  if (cut === -1) return bracketed;
  const leaf = bracketed.slice(cut + 1);
  const mapped = FORM_LEAF_TO_SERVER_LEAF[leaf];
  return mapped ? `${bracketed.slice(0, cut + 1)}${mapped}` : bracketed;
}

const TOP_LEVEL_LABELS = {
  prn: 'PRN',
  studentName: 'Student name',
  programme: 'Programme',
  semester: 'Semester',
  academicYear: 'Academic year',
  subjects: 'Subjects',
};

const SUBJECT_LEAF_LABELS = {
  code: 'code',
  name: 'title',
  credits: 'credits',
  mse: `MSE (${MSE_MAX})`,
  ese: `ESE (${ESE_MAX})`,
};

/** Human text for an error-summary link. Accepts form paths or server keys. */
export function fieldLabel(path) {
  const formPath = serverKeyToFormPath(path);
  if (TOP_LEVEL_LABELS[formPath]) return TOP_LEVEL_LABELS[formPath];
  const match = /^subjects\.(\d+)\.(\w+)$/.exec(formPath);
  if (match) {
    const position = Number.parseInt(match[1], 10) + 1;
    const leaf = SUBJECT_LEAF_LABELS[match[2]] ?? match[2];
    return `Subject ${position} ${leaf}`;
  }
  return formPath;
}

/* ------------------------------------------------------------------ *
 * Form values <-> API payloads
 * ------------------------------------------------------------------ */

/**
 * Form values to a POST/PUT body: marks become integers (or null, so the
 * server's "are required" message fires rather than a fabricated zero),
 * strings are normalised the way the service normalises them, and a blank
 * academic year is dropped instead of being sent as ''.
 */
export function toPayload(values) {
  const source = values ?? {};
  const subjects = Array.isArray(source.subjects) ? source.subjects : [];

  const payload = {
    prn: String(source.prn ?? '').trim().toUpperCase(),
    studentName: collapseWhitespace(source.studentName),
    programme: collapseWhitespace(source.programme),
    semester: parseInteger(source.semester),
    subjects: subjects.map((subject) => ({
      code: String(subject?.code ?? '').trim().toUpperCase(),
      name: collapseWhitespace(subject?.name),
      credits: parseInteger(subject?.credits),
      mseMarks: parseInteger(subject?.mse),
      eseMarks: parseInteger(subject?.ese),
    })),
  };

  const academicYear = String(source.academicYear ?? '').trim();
  if (academicYear) payload.academicYear = academicYear;
  return payload;
}

/** A saved result back into form values, with every mark held as a string. */
export function fromResult(result) {
  const source = result ?? {};
  const subjects = Array.isArray(source.subjects) ? source.subjects : [];
  return {
    prn: source.prn ?? '',
    studentName: source.studentName ?? '',
    programme: source.programme ?? DEFAULT_PROGRAMME,
    semester: source.semester === null || source.semester === undefined
      ? String(DEFAULT_SEMESTER)
      : String(source.semester),
    academicYear: source.academicYear ?? '',
    subjects: subjects.map((subject) => ({
      code: subject?.code ?? '',
      name: subject?.name ?? '',
      credits: subject?.credits === null || subject?.credits === undefined
        ? String(DEFAULT_CREDITS)
        : String(subject.credits),
      mse: subject?.mseMarks === null || subject?.mseMarks === undefined
        ? ''
        : String(subject.mseMarks),
      ese: subject?.eseMarks === null || subject?.eseMarks === undefined
        ? ''
        : String(subject.eseMarks),
    })),
  };
}

/** The create form's starting point: the four real courses, marks empty. */
export function emptyFormValues() {
  return {
    prn: '',
    studentName: '',
    programme: DEFAULT_PROGRAMME,
    semester: String(DEFAULT_SEMESTER),
    academicYear: DEFAULT_ACADEMIC_YEAR,
    subjects: DEFAULT_SUBJECTS.map((subject) => ({
      code: subject.code,
      name: subject.name,
      credits: String(subject.credits),
      mse: '',
      ese: '',
    })),
  };
}

/* ------------------------------------------------------------------ *
 * Numbers
 * ------------------------------------------------------------------ */

function asNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

const integerFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function formatInteger(value, fallback = EM_DASH) {
  const n = asNumber(value);
  return n === null ? fallback : integerFormatter.format(Math.round(n));
}

/** Two decimals, always: 8.5 -> '8.50'. */
export function formatDecimal(value, fallback = EM_DASH) {
  const n = asNumber(value);
  return n === null ? fallback : n.toFixed(2);
}

export function formatSgpa(value, fallback = EM_DASH) {
  return formatDecimal(value, fallback);
}

export function formatPercentage(value, fallback = EM_DASH) {
  const n = asNumber(value);
  return n === null ? fallback : `${n.toFixed(2)}%`;
}

/** 325, 400 -> '325 / 400' */
export function formatMarks(obtained, max, fallback = EM_DASH) {
  const scored = asNumber(obtained);
  const total = asNumber(max);
  if (scored === null || total === null) return fallback;
  return `${formatInteger(scored)} / ${formatInteger(total)}`;
}

/* ------------------------------------------------------------------ *
 * Dates
 * ------------------------------------------------------------------ */

/** The institute is in Maharashtra; every stamp on the document reads IST. */
const TIME_ZONE = 'Asia/Kolkata';

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: TIME_ZONE,
});

const timeFormatter = new Intl.DateTimeFormat('en-IN', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  hourCycle: 'h23',
  timeZone: TIME_ZONE,
});

function toDate(value) {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** ISO-8601 UTC in, '29 Aug 2026' out. */
export function formatDate(value, fallback = EM_DASH) {
  const date = toDate(value);
  return date ? dateFormatter.format(date) : fallback;
}

/** '14:32' in IST. */
export function formatTime(value, fallback = EM_DASH) {
  const date = toDate(value);
  return date ? timeFormatter.format(date) : fallback;
}

/** '29 Aug 2026, 14:32' - assembled by hand so the separator never drifts. */
export function formatDateTime(value, fallback = EM_DASH) {
  const date = toDate(value);
  return date ? `${dateFormatter.format(date)}, ${timeFormatter.format(date)}` : fallback;
}

/** The grade-card footer stamp: 'Generated on 29 Aug 2026, 14:32 IST'. */
export function formatGeneratedStamp(value = new Date()) {
  const date = toDate(value);
  return date ? `Generated on ${dateFormatter.format(date)}, ${timeFormatter.format(date)} IST` : '';
}
