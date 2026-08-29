/**
 * The client half of the validation contract.
 *
 * Every message string and every pattern is copied character for character
 * from the backend's Bean Validation annotations, so a rejection caught in
 * the browser and the same rejection caught by Spring read identically. If a
 * message here ever drifts from the server's, the form starts telling the
 * user two different stories about one field.
 *
 * Errors are keyed by FORM path ('subjects.0.mse'), which is the key space
 * the form, fieldId() and ErrorSummary all use. Server keys arrive bracketed
 * ('subjects[0].mseMarks') and are translated by format.serverKeyToFormPath
 * before being merged in.
 */

import { MAX_SEMESTER, MIN_SEMESTER } from './constants.js';
import {
  ESE_MAX,
  MAX_CREDITS,
  MIN_CREDITS,
  MSE_MAX,
  SUBJECT_COUNT,
  parseInteger,
} from './grading.js';

export const MESSAGES = Object.freeze({
  prnRequired: 'PRN is required.',
  prnPattern:
    'PRN must follow the VIT Pune format 122B1F0034 - three digits, a letter, a digit, a letter, then four digits.',
  studentNameRequired: 'Student name is required.',
  studentNameSize: 'Student name must be between 3 and 60 characters.',
  studentNamePattern:
    'Student name may contain only letters, spaces, apostrophes, hyphens and full stops.',
  programmeRequired: 'Programme is required.',
  programmeSize: 'Programme must be between 2 and 80 characters.',
  semesterRequired: 'Semester is required.',
  semesterRange: 'Semester must be between 1 and 8.',
  academicYearPattern: 'Academic year must be in the format 2025-26.',
  subjectsRequired: 'Subject list is required.',
  subjectsSize: 'Exactly four subjects are required.',
  subjectCodesUnique: 'Subject codes must be unique.',
  subjectCodeRequired: 'Subject code is required.',
  subjectCodePattern:
    'Subject code must be 2 to 4 letters followed by 3 or 4 digits, for example CS3215.',
  subjectNameRequired: 'Subject name is required.',
  subjectNameSize: 'Subject name must be between 3 and 60 characters.',
  creditsRange: 'Credits must be between 1 and 6.',
  mseRequired: 'MSE marks are required.',
  mseRange: 'MSE marks must be between 0 and 30.',
  eseRequired: 'ESE marks are required.',
  eseRange: 'ESE marks must be between 0 and 70.',
});

/** The service's uniqueness message, which the server echoes into fieldErrors. */
export const duplicatePrnMessage = (prn) => `A result already exists for PRN ${prn}.`;

export const PRN_PATTERN = /^[0-9]{3}[A-Za-z][0-9][A-Za-z][0-9]{4}$/;
export const STUDENT_NAME_PATTERN = /^[A-Za-z][A-Za-z .'-]*$/;
export const ACADEMIC_YEAR_PATTERN = /^$|^[0-9]{4}-[0-9]{2}$/;
export const SUBJECT_CODE_PATTERN = /^[A-Za-z]{2,4}[0-9]{3,4}$/;

export const STUDENT_NAME_MIN = 3;
export const STUDENT_NAME_MAX = 60;
export const PROGRAMME_MIN = 2;
export const PROGRAMME_MAX = 80;
export const SUBJECT_NAME_MIN = 3;
export const SUBJECT_NAME_MAX = 60;

/**
 * Validators run against the value that toPayload() will actually send, not
 * the raw keystrokes: the payload is trimmed and whitespace-collapsed, so
 * validating the raw string would reject text the server would accept.
 */
const text = (value) => String(value ?? '').trim();
const collapsed = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');

/* ------------------------------------------------------------------ *
 * Field validators - each returns a message string or null
 * ------------------------------------------------------------------ */

export function validatePrn(raw) {
  const value = text(raw).toUpperCase();
  if (!value) return MESSAGES.prnRequired;
  return PRN_PATTERN.test(value) ? null : MESSAGES.prnPattern;
}

export function validateStudentName(raw) {
  const value = collapsed(raw);
  if (!value) return MESSAGES.studentNameRequired;
  if (value.length < STUDENT_NAME_MIN || value.length > STUDENT_NAME_MAX) {
    return MESSAGES.studentNameSize;
  }
  return STUDENT_NAME_PATTERN.test(value) ? null : MESSAGES.studentNamePattern;
}

export function validateProgramme(raw) {
  const value = collapsed(raw);
  if (!value) return MESSAGES.programmeRequired;
  if (value.length < PROGRAMME_MIN || value.length > PROGRAMME_MAX) {
    return MESSAGES.programmeSize;
  }
  return null;
}

export function validateSemester(raw) {
  const value = text(raw);
  if (!value) return MESSAGES.semesterRequired;
  const semester = parseInteger(value);
  if (semester === null || semester < MIN_SEMESTER || semester > MAX_SEMESTER) {
    return MESSAGES.semesterRange;
  }
  return null;
}

/** Optional field: blank is valid and is dropped from the payload entirely. */
export function validateAcademicYear(raw) {
  const value = text(raw);
  if (!value) return null;
  return ACADEMIC_YEAR_PATTERN.test(value) ? null : MESSAGES.academicYearPattern;
}

export function validateSubjectCode(raw) {
  const value = text(raw).toUpperCase();
  if (!value) return MESSAGES.subjectCodeRequired;
  return SUBJECT_CODE_PATTERN.test(value) ? null : MESSAGES.subjectCodePattern;
}

export function validateSubjectName(raw) {
  const value = collapsed(raw);
  if (!value) return MESSAGES.subjectNameRequired;
  if (value.length < SUBJECT_NAME_MIN || value.length > SUBJECT_NAME_MAX) {
    return MESSAGES.subjectNameSize;
  }
  return null;
}

/** Optional: an empty box means "use the default 4", which the server applies. */
export function validateCredits(raw) {
  const value = text(raw);
  if (!value) return null;
  const credits = parseInteger(value);
  if (credits === null || credits < MIN_CREDITS || credits > MAX_CREDITS) {
    return MESSAGES.creditsRange;
  }
  return null;
}

/**
 * A non-empty box that is not a whole number gets the range message rather
 * than the "are required" one: the field is visibly filled in, so telling the
 * user it is empty would be nonsense.
 */
export function validateMse(raw) {
  const value = text(raw);
  if (!value) return MESSAGES.mseRequired;
  const marks = parseInteger(value);
  if (marks === null || marks < 0 || marks > MSE_MAX) return MESSAGES.mseRange;
  return null;
}

export function validateEse(raw) {
  const value = text(raw);
  if (!value) return MESSAGES.eseRequired;
  const marks = parseInteger(value);
  if (marks === null || marks < 0 || marks > ESE_MAX) return MESSAGES.eseRange;
  return null;
}

/* ------------------------------------------------------------------ *
 * Whole-form validation
 * ------------------------------------------------------------------ */

function put(errors, path, message) {
  if (message) errors[path] = message;
}

/**
 * Returns a { formPath: message } map, empty when the form is submittable.
 */
export function validateResultForm(values) {
  const errors = {};
  const source = values ?? {};

  put(errors, 'prn', validatePrn(source.prn));
  put(errors, 'studentName', validateStudentName(source.studentName));
  put(errors, 'programme', validateProgramme(source.programme));
  put(errors, 'semester', validateSemester(source.semester));
  put(errors, 'academicYear', validateAcademicYear(source.academicYear));

  if (!Array.isArray(source.subjects)) {
    errors.subjects = MESSAGES.subjectsRequired;
    return errors;
  }
  if (source.subjects.length !== SUBJECT_COUNT) {
    errors.subjects = MESSAGES.subjectsSize;
  }

  const seenCodes = new Set();
  source.subjects.forEach((subject, index) => {
    const prefix = `subjects.${index}.`;
    put(errors, `${prefix}code`, validateSubjectCode(subject?.code));
    put(errors, `${prefix}name`, validateSubjectName(subject?.name));
    put(errors, `${prefix}credits`, validateCredits(subject?.credits));
    put(errors, `${prefix}mse`, validateMse(subject?.mse));
    put(errors, `${prefix}ese`, validateEse(subject?.ese));

    // The server reports this against 'subjects'; the client pins it to the
    // repeated row so the error summary can link to a real input.
    const code = text(subject?.code).toUpperCase();
    if (code && !errors[`${prefix}code`]) {
      if (seenCodes.has(code)) errors[`${prefix}code`] = MESSAGES.subjectCodesUnique;
      else seenCodes.add(code);
    }
  });

  return errors;
}

export const validateForm = validateResultForm;

/** One field's message, resolved against the whole form so duplicates are caught. */
export function validateField(path, values) {
  return validateResultForm(values)[path] ?? null;
}

export function errorCount(errors) {
  return errors ? Object.keys(errors).length : 0;
}

export function hasErrors(errors) {
  return errorCount(errors) > 0;
}

/** The canonical DOM order of every field a form can report an error on. */
export function fieldOrder(subjectCount = SUBJECT_COUNT) {
  const paths = ['prn', 'studentName', 'programme', 'semester', 'academicYear', 'subjects'];
  for (let index = 0; index < subjectCount; index += 1) {
    paths.push(
      `subjects.${index}.code`,
      `subjects.${index}.name`,
      `subjects.${index}.credits`,
      `subjects.${index}.mse`,
      `subjects.${index}.ese`,
    );
  }
  return paths;
}

/**
 * Error entries in DOM order, so the summary list matches the page and the
 * first link lands on the first offending input. Unknown keys sort last.
 */
export function orderedErrorEntries(errors, subjectCount = SUBJECT_COUNT) {
  if (!errors) return [];
  const order = fieldOrder(subjectCount);
  return Object.entries(errors)
    .filter(([, message]) => Boolean(message))
    .sort(([a], [b]) => {
      const rankA = order.indexOf(a);
      const rankB = order.indexOf(b);
      if (rankA === rankB) return a.localeCompare(b);
      if (rankA === -1) return 1;
      if (rankB === -1) return -1;
      return rankA - rankB;
    });
}
