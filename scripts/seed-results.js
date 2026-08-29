#!/usr/bin/env node
/**
 * Seeds the VIT Semester Result Portal with eight demonstration grade sheets.
 *
 * The script talks to the running Spring Boot application over HTTP rather than
 * writing to MongoDB directly. That is deliberate: every seeded document then
 * passes through the same Bean Validation constraints, the same normalisation in
 * ResultService and the same GradeCalculator that a hand-typed record does, so
 * the seeded totals, grades, SGPA and result status are the application's own
 * output and not a second, hand-maintained copy of the grading rules. A record
 * that the seed script can create is a record the form can create.
 *
 * Usage (PowerShell, from the WT5 directory):
 *
 *   node scripts\seed-results.js
 *   node scripts\seed-results.js --base-url http://127.0.0.1:8080/api
 *
 * Requires Node 18 or newer for the global fetch and AbortSignal.timeout; this
 * machine runs Node 24.11. No dependencies, no package.json, no install step.
 *
 * Exit codes: 0 when every record is on record (created now or already present
 * from an earlier run), 1 when any record was genuinely rejected or the backend
 * could not be reached.
 */

'use strict';

const DEFAULT_BASE_URL = 'http://localhost:8080/api';
const REQUEST_TIMEOUT_MS = 10_000;

/**
 * The four VIT Pune TY Computer Engineering Module V courses, in ascending code
 * order. Credits are sent explicitly even though the server defaults a null to 4,
 * because the seeded documents are read back in screenshots and an implicit value
 * is one more thing to explain.
 */
const SUBJECTS = [
  { code: 'CS3051', name: 'Operating System', credits: 4 },
  { code: 'CS3052', name: 'Computer Networks', credits: 4 },
  { code: 'CS3205', name: 'Design and Analysis of Algorithms', credits: 4 },
  { code: 'CS3215', name: 'Web Technology', credits: 4 },
];

const PROGRAMME = 'B.Tech. (Computer Engineering)';
const SEMESTER = 5;
const ACADEMIC_YEAR = '2025-26';

/**
 * Eight students whose marks between them touch all eight grade bands and produce
 * six PASS, one ATKT and one FAIL, so the dashboard's distribution bars, pass
 * percentage, topper callout and status filter all have something real to show.
 *
 * `marks` is [mse, ese] per subject, in the SUBJECTS order above. The expected
 * SGPA in the trailing comment is the arithmetic this seed is chosen to produce;
 * the server recomputes it and the script prints what the server returned, so a
 * mismatch is visible rather than assumed.
 */
const STUDENTS = [
  {
    // The canonical worked example from the build specification. Every number in
    // the documentation traces back to this record.
    prn: '122B1F0034',
    studentName: 'Ayush Sanjay Walunj',
    marks: [[22, 55], [28, 66], [19, 48], [26, 61]], // 325/400, 81.25%, SGPA 8.50, PASS
  },
  {
    // Topper: highest SGPA in the set, and the record the dashboard callout names.
    prn: '122B1F0011',
    studentName: 'Ananya Ramesh Iyer',
    marks: [[28, 68], [27, 62], [29, 67], [30, 66]], // 377/400, 94.25%, SGPA 9.75, PASS
  },
  {
    prn: '122B1F0023',
    studentName: 'Meera Sudhir Kulkarni',
    marks: [[26, 62], [24, 57], [27, 64], [23, 56]], // 339/400, 84.75%, SGPA 9.00, PASS
  },
  {
    prn: '122B1F0007',
    studentName: 'Rohan Prakash Deshmukh',
    marks: [[20, 48], [18, 44], [22, 52], [24, 58]], // 286/400, 71.50%, SGPA 7.50, PASS
  },
  {
    prn: '122B1F0045',
    studentName: 'Sarthak Ganesh Bhosale',
    marks: [[19, 47], [21, 49], [16, 44], [20, 49]], // 265/400, 66.25%, SGPA 7.00, PASS
  },
  {
    // Carries the CD and DD bands, which no other passing record reaches.
    prn: '122B1F0052',
    studentName: 'Sneha Vilas Kulkarni',
    marks: [[15, 40], [14, 31], [19, 44], [17, 41]], // 221/400, 55.25%, SGPA 5.00, PASS
  },
  {
    // One FF (Operating System, 35/100) - the ATKT case.
    prn: '122B1F0068',
    studentName: 'Aditya Nandkumar Pawar',
    marks: [[11, 24], [16, 38], [21, 50], [18, 46]], // 224/400, 56.00%, SGPA 4.75, ATKT
  },
  {
    // Three FF grades - the FAIL case, and the lowest SGPA in the set.
    prn: '122B1F0079',
    studentName: 'Kunal Mahesh Jadhav',
    marks: [[9, 18], [12, 22], [14, 30], [10, 25]], // 140/400, 35.00%, SGPA 1.00, FAIL
  },
];

/* ------------------------------------------------------------------------ *
 * Argument handling
 * ------------------------------------------------------------------------ */

function parseArgs(argv) {
  const options = { baseUrl: DEFAULT_BASE_URL, help: false };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--base-url') {
      const value = argv[i + 1];
      if (!value) {
        throw new Error('--base-url needs a value, for example http://localhost:8080/api');
      }
      options.baseUrl = value;
      i += 1;
    } else if (arg.startsWith('--base-url=')) {
      options.baseUrl = arg.slice('--base-url='.length);
    } else {
      throw new Error(`Unrecognised argument '${arg}'. Try --help.`);
    }
  }

  options.baseUrl = options.baseUrl.replace(/\/+$/, '');
  return options;
}

const USAGE = `
Seeds eight demonstration grade sheets into the VIT result portal.

  node scripts/seed-results.js [--base-url <url>]

  --base-url <url>   API root of the running backend.
                     Default: ${DEFAULT_BASE_URL}
  -h, --help         Show this message.

The Spring Boot application must already be running. Records whose PRN is
already on record are reported as duplicates and are not an error.
`.trim();

/* ------------------------------------------------------------------------ *
 * Payload construction
 * ------------------------------------------------------------------------ */

/** Builds the POST /api/results body. Raw inputs only - no computed values. */
function toPayload(student) {
  return {
    prn: student.prn,
    studentName: student.studentName,
    programme: PROGRAMME,
    semester: SEMESTER,
    academicYear: ACADEMIC_YEAR,
    subjects: SUBJECTS.map((subject, index) => {
      const [mseMarks, eseMarks] = student.marks[index];
      return {
        code: subject.code,
        name: subject.name,
        credits: subject.credits,
        mseMarks,
        eseMarks,
      };
    }),
  };
}

/* ------------------------------------------------------------------------ *
 * HTTP
 * ------------------------------------------------------------------------ */

/**
 * POSTs one record and classifies the answer into exactly three outcomes:
 * 'created', 'duplicate' (a 409, tolerated so the script is re-runnable) and
 * 'failed'. Network and timeout problems are turned into a 'failed' outcome
 * carrying a sentence that names port 8080, because a stopped backend is the
 * overwhelmingly likely cause.
 */
async function postResult(baseUrl, student) {
  const url = `${baseUrl}/results`;

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(toPayload(student)),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (cause) {
    // AbortSignal.timeout rejects with a TimeoutError DOMException; anything else here is a
    // connection problem, which on this project means the backend is not running.
    const timedOut = Boolean(cause) && cause.name === 'TimeoutError';
    return {
      outcome: 'failed',
      detail: timedOut
        ? `no response within ${REQUEST_TIMEOUT_MS / 1000}s from ${url}`
        : `cannot reach ${url} (${cause && cause.message ? cause.message : cause})`,
    };
  }

  // The error envelope is JSON, but a proxy or a container 502 may not be, so the
  // body is read defensively rather than assumed parseable.
  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (response.status === 201) {
    return { outcome: 'created', body };
  }

  if (response.status === 409) {
    return { outcome: 'duplicate', body };
  }

  return { outcome: 'failed', detail: describeError(response, body) };
}

/** Renders one line of diagnostic from the API's error envelope. */
function describeError(response, body) {
  if (!body || typeof body !== 'object') {
    return `HTTP ${response.status} ${response.statusText}`;
  }

  const code = typeof body.error === 'string' ? body.error : `HTTP ${response.status}`;
  const message = typeof body.message === 'string' ? body.message : response.statusText;
  const fieldErrors = Array.isArray(body.fieldErrors) ? body.fieldErrors : [];

  if (fieldErrors.length === 0) {
    return `${code} - ${message}`;
  }

  const fields = fieldErrors
    .map((fieldError) => `${fieldError.field}: ${fieldError.message}`)
    .join('; ');
  return `${code} - ${message} [${fields}]`;
}

/* ------------------------------------------------------------------------ *
 * Reporting
 * ------------------------------------------------------------------------ */

const PRN_COLUMN = 12;
const NAME_COLUMN = 24;

function pad(value, width) {
  const text = String(value);
  return text.length >= width ? text : text + ' '.repeat(width - text.length);
}

/** `8.5` from JSON has to read as `8.50` on a page pretending to be official. */
function sgpa(value) {
  return typeof value === 'number' ? value.toFixed(2) : '----';
}

function summarise(result) {
  if (!result) {
    return '';
  }
  return `${pad(`${result.totalMarksObtained}/${result.maxMarks}`, 8)} `
    + `${pad(`${Number(result.percentage).toFixed(2)}%`, 8)} `
    + `SGPA ${pad(sgpa(result.sgpa), 5)} ${result.resultStatus}`;
}

/* ------------------------------------------------------------------------ *
 * Entry point
 * ------------------------------------------------------------------------ */

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    console.error('');
    console.error(USAGE);
    return 1;
  }

  if (options.help) {
    console.log(USAGE);
    return 0;
  }

  console.log(`Seeding ${STUDENTS.length} results into ${options.baseUrl}/results`);
  console.log('');

  let created = 0;
  let duplicates = 0;
  let failures = 0;

  // Sequential on purpose. Eight requests are not worth parallelising, and the
  // printed order then matches the order declared above, which is the order the
  // README's expected-values table lists.
  for (const student of STUDENTS) {
    const { outcome, body, detail } = await postResult(options.baseUrl, student);
    const prefix = `${pad(student.prn, PRN_COLUMN)}${pad(student.studentName, NAME_COLUMN)}`;

    if (outcome === 'created') {
      created += 1;
      console.log(`${prefix}created   ${summarise(body)}`);
    } else if (outcome === 'duplicate') {
      duplicates += 1;
      console.log(`${prefix}exists    already on record, left unchanged`);
    } else {
      failures += 1;
      console.log(`${prefix}FAILED    ${detail}`);
    }
  }

  console.log('');
  console.log(`${created} created, ${duplicates} already present, ${failures} failed.`);

  if (failures > 0) {
    console.log('');
    console.log('If every record failed to reach the server, start the backend first:');
    console.log('  cd backend; .\\mvnw.cmd spring-boot:run');
    console.log('To reseed from empty, drop the collection:');
    console.log('  mongosh --eval "db.getSiblingDB(\'vit_results\').results.drop()"');
    return 1;
  }

  return 0;
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error(`Unexpected failure: ${error && error.stack ? error.stack : error}`);
    process.exitCode = 1;
  });
