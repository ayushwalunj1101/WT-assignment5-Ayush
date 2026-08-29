# VIT Semester Result Portal

A Spring Boot + MongoDB + React application that takes a student's MSE and ESE marks for
four subjects and produces one thing: **a printable semester grade sheet**. Everything else
in the project — the register, the search, the dashboard statistics — exists to get you to
that sheet or to summarise a set of them.

Marks go in through a validated form. The server computes the subject total, the letter
grade, the grade points, the SGPA, the percentage and the overall PASS / ATKT / FAIL status,
persists all of it, and returns the document. `/results/:id` renders that document as an A4
statement of marks that prints to a single page with `Ctrl+P`.

The client never decides what a grade is. It mirrors the grading table for a live preview
while you type, labelled *provisional*, and the saved card renders server values only.

Assignment WT5, T.Y. B.Tech. (Computer Engineering).

---

## Table of contents

1. [Toolchain](#1-toolchain-as-verified-on-this-machine)
2. [Running it](#2-running-it)
3. [Grading rules](#3-grading-rules)
4. [REST API](#4-rest-api)
5. [Project structure](#5-project-structure)
6. [Design notes](#6-design-notes)
7. [Verified behaviour](#7-verified-behaviour)
8. [Screenshots](#8-screenshots)

---

## 1. Toolchain, as verified on this machine

| Component | Version | Location / notes |
|---|---|---|
| JDK | 21.0.12 (Microsoft Build of OpenJDK) | `C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot` |
| Maven | 3.9.9 | `C:\Users\Ayush\tools\apache-maven-3.9.9` — not required, see below |
| Spring Boot | 3.3.5 | declared in `backend/pom.xml`, parent already in the local `~/.m2` cache |
| MongoDB Community Server | 8.3 | Windows service **`MongoDB`**, automatic start, `127.0.0.1:27017` |
| mongosh | 2.9 | shell only; the application uses the Java driver |
| Node.js | 24.11 | `node --version` |
| npm | 11.6 | `frontend/node_modules` is already installed |
| React | 18.3.1 | plain JavaScript, no TypeScript |
| Vite | 5.4.x | dev server on 5173, `/api` proxied to `127.0.0.1:8080` |

### JAVA_HOME is the first thing that will bite you

The Maven wrapper is committed (`backend/mvnw.cmd`, `backend/.mvn/wrapper/maven-wrapper.properties`
with `distributionType=only-script`), so **`.\mvnw.cmd` works without Maven on `PATH`** — it
downloads and runs Maven 3.9.9 itself. What it cannot do is find a JDK for you. If `JAVA_HOME`
is unset the wrapper stops with:

```
Error: JAVA_HOME not found in your environment.
```

and prints nothing else. Set it once, permanently, at user scope — no administrator rights
needed:

```powershell
[Environment]::SetEnvironmentVariable('JAVA_HOME', 'C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot', 'User')
```

and for the shell you are already in:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot'
$env:Path      = "$env:JAVA_HOME\bin;$env:Path"
java -version    # should print 21.0.12
```

No external services, no API keys, no `.env` file. `apiClient.js` hardcodes `BASE_URL = '/api'`,
which is same-origin in development through the Vite proxy and same-origin in a production build.

---

## 2. Running it

Three terminals, or two if MongoDB is already up as a service.

### 2.1 MongoDB

Installed as an auto-start Windows service, so it is usually running before you log in.
Confirm it:

```powershell
Get-Service MongoDB
# Status   Name        DisplayName
# ------   ----        -----------
# Running  MongoDB     MongoDB Server (MongoDB)
```

If it is stopped:

```powershell
Start-Service MongoDB          # add 'Start-Process powershell -Verb RunAs' if it needs elevation
```

Confirm it is actually answering on the port:

```powershell
mongosh --quiet --eval "db.runCommand({ ping: 1 })"
# { ok: 1 }
```

The database `vit_results` and the collection `results` are created on first write. There is
no migration step.

### 2.2 Backend — port 8080

```powershell
$env:JAVA_HOME = 'C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot'
cd E:\TY\WT\WT5\backend
.\mvnw.cmd spring-boot:run
```

Wait for `Started ResultPortalApplication in ... seconds` and the line from `MongoConfig`'s
index runner naming `uk_prn`. Then:

```powershell
curl.exe http://localhost:8080/api/meta/grade-scale
```

should return the eight grade bands. To build a jar instead:

```powershell
.\mvnw.cmd clean package        # -> backend\target\result-portal-1.0.0.jar
java -jar target\result-portal-1.0.0.jar
```

`clean package` runs the tests. They do **not** need a live MongoDB:
`ResultPortalApplicationTests` runs under `@ActiveProfiles("test")`, which switches
`auto-index-creation` off and excludes the index-ensuring `ApplicationRunner` via
`@Profile("!test")`; the Mongo client connects lazily, so nothing touches the network.

### 2.3 Frontend — port 5173

```powershell
cd E:\TY\WT\WT5\frontend
npm run dev
```

`node_modules` is already installed; run `npm install` only if the folder is missing. Vite is
configured with `strictPort: true` and `open: true`, so it opens the browser at
<http://localhost:5173> or fails loudly rather than silently moving to 5174.

If the backend is down, the terminal prints

```
[vite-proxy] Backend unreachable at http://127.0.0.1:8080. Is the Spring Boot application running on port 8080?  (ECONNREFUSED)
```

instead of a raw proxy stack trace. The proxy targets the literal `127.0.0.1` and not
`localhost`, because on Windows Node resolves `localhost` to `::1` first and an IPv4-only
Spring Boot bind then produces `ECONNREFUSED` while the backend is demonstrably running.

### 2.4 Seed data

With the backend running:

```powershell
cd E:\TY\WT\WT5
node scripts\seed-results.js
```

`scripts/seed-results.js` is a dependency-free Node script (global `fetch`, Node 18+). It
POSTs eight student records to `http://localhost:8080/api/results` and prints one line each:

```
122B1F0034  Ayush Sanjay Walunj     created   325/400  81.25%   SGPA 8.50  PASS
122B1F0011  Ananya Ramesh Iyer      created   377/400  94.25%   SGPA 9.75  PASS
...
8 created, 0 already present, 0 failed.
```

It seeds through the API rather than writing to Mongo directly, so every seeded document goes
through the same validation, normalisation and `GradeCalculator` that a hand-typed record does.
Re-running it is safe: an existing PRN comes back as `409 DUPLICATE_PRN`, which the script
reports as `exists` and does not count as a failure. The exit code is non-zero only when a
record was genuinely rejected or the backend could not be reached.

Point it elsewhere with `--base-url`:

```powershell
node scripts\seed-results.js --base-url http://127.0.0.1:8080/api
```

The eight records touch all eight grade bands and produce six `PASS`, one `ATKT` and one
`FAIL`, so the dashboard's distribution bars, pass percentage, topper callout and status
filter all have something real to show.

### 2.5 Resetting the data

A duplicate `prn` already in the collection makes the unique index un-buildable and the
**application will not start at all**. During development, drop and reseed:

```powershell
mongosh --eval "db.getSiblingDB('vit_results').results.drop()"
node scripts\seed-results.js
```

To look at what is stored:

```powershell
mongosh vit_results --eval "db.results.find({ prn: '122B1F0034' }).pretty()"
mongosh vit_results --eval "db.results.getIndexes()"
```

---

## 3. Grading rules

The institute is **VIT Pune** (Vishwakarma Institute of Technology, Pune - 411037), not VIT
Vellore. `MSE` / `ESE` is Pune terminology — Vellore uses CAT / FAT — and the four course
codes below are real VIT Pune TY Computer Engineering codes.

### 3.1 The grade table

Evaluated top-down; the first band whose lower bound the total reaches wins.

| Total (out of 100) | Grade | Grade point | Description |
|---|---|---|---|
| 90 – 100 | `AA` | 10 | Outstanding |
| 80 – 89 | `AB` | 9 | Excellent |
| 70 – 79 | `BB` | 8 | Very Good |
| 65 – 69 | `BC` | 7 | Good |
| 60 – 64 | `CC` | 6 | Above Average |
| 50 – 59 | `CD` | 5 | Average |
| 40 – 49 | `DD` | 4 | Pass |
| 0 – 39 | `FF` | 0 | Fail |

> **Absolute grading table adopted for this application. VIT Pune publishes the grade points
> and the 40% pass floor; it does not publish marks-to-grade band boundaries.**

That sentence is not decoration. It is carried verbatim in three places — this README, the
`note` field of `GET /api/meta/grade-scale`, and the footer of every printed grade card — so
nobody mistakes an adopted band boundary for an institutional one. The grade points
(AA=10 … FF=0) and the 40% pass floor **are** sourced, from VIT Pune's
`SGPA_CGPA_Calculation.pdf`. The boundaries between them are this application's choice.

### 3.2 The four subjects

| # | Code | Subject | Credits |
|---|---|---|---|
| 1 | `CS3051` | Operating System | 4 |
| 2 | `CS3052` | Computer Networks | 4 |
| 3 | `CS3205` | Design and Analysis of Algorithms | 4 |
| 4 | `CS3215` | Web Technology | 4 |

Exactly four subjects — `@Size(min = 4, max = 4)`, no more, no fewer. Semester total is
**16 credits**. `credits` is a stored, editable per-subject `Integer` validated 1…6, defaulting
to 4 when omitted. The entry form pre-fills these four rows from
`frontend/src/lib/constants.js → DEFAULT_SUBJECTS`, so a demo is one paste of marks.

### 3.3 Marks: MSE (30) + ESE (70) = 100

**MSE is entered out of 30. ESE is entered out of 70. The subject total is their sum, an
integer in 0…100. There is no multiplier, no scaling constant and no floating-point value
anywhere in the grading path.**

| Component | Field | Type | Range | Weight |
|---|---|---|---|---|
| Mid Semester Exam | `mseMarks` | `Integer` | 0…30 | 30% |
| End Semester Exam | `eseMarks` | `Integer` | 0…70 | 70% |
| Subject total | `totalMarks` | `Integer` | 0…100 | 100% |

The alternative — both components out of 100 with a `0.3 / 0.7` multiplier — was rejected.
Weighting at entry keeps every band boundary exact, makes every printed number a number a
human actually typed, and catches a clerk typing `85` in the MSE box immediately instead of
recording it as a 25.5% contribution. Column headers read exactly `MSE (30)`, `ESE (70)`,
`Total (100)`, and no weighted sub-value is ever printed under a mark: the raw mark **is** the
contribution.

Every numeric field is a boxed `Integer`, never a primitive `int`. A primitive defaults to `0`,
which means `@NotNull` can never fire and a missing `mseMarks` silently fabricates a zero for a
paper the student never sat.

### 3.4 Passing rule and result status

```
passed(subject)  ==  totalMarks >= 40  ==  grade != FF
```

40 out of 100 in the combined total. There is no separate ESE head-minimum, and there is no
configuration flag for one — an unused flag is a feature nobody can demonstrate.

| Subjects with grade `FF` | `resultStatus` |
|---|---|
| 0 | `PASS` |
| 1 or 2 | `ATKT` |
| 3 or 4 | `FAIL` |

`ATKT` — *Allowed To Keep Term* — is the standard Maharashtra outcome for a student carrying
one or two backlogs. The overall status is three-valued; the per-subject `status` stays
two-valued `PASS | FAIL`. SGPA is computed and printed in all three cases: an `FF` contributes
0 grade points but its 4 credits stay in the denominator.

### 3.5 SGPA and percentage

```
gradePointsEarned(subject) = credits × gradePoint
totalGradePoints           = Σ gradePointsEarned         (Integer)
totalCredits               = Σ credits                    (Integer, 16)
totalMarksObtained         = Σ totalMarks                 (Integer, 0…400)
maxMarks                   = 400                          (constant)

SGPA       = BigDecimal(totalGradePoints) / BigDecimal(totalCredits)
             .setScale(2, RoundingMode.HALF_UP)            → Double, 2 dp
percentage = BigDecimal(totalMarksObtained) × 100 / BigDecimal(400)
             .setScale(2, RoundingMode.HALF_UP)            → Double, 2 dp
```

`BigDecimal`, not `double`. `8.530000000000001` on a page pretending to be an official document
is the single most damaging bug available in this project. The frontend prints `toFixed(2)`, so
`8.5` from JSON always displays as `8.50`.

`GradeCalculator` is the **only** class in the backend permitted to do arithmetic.
`StatisticsService` reads stored fields and never calls it.

CGPA is out of scope: one semester, one SGPA, no `previousCredits` fields, no CGPA on the card.

The weighted formula is implemented even though four equal 4-credit subjects make it degenerate
to the mean of the grade points. It is the general form, and it is what the marks are for.

### 3.6 Canonical worked example

Student `122B1F0034`, Ayush Sanjay Walunj, Semester 5, AY 2025-26. Every number in the demo,
the seed data and the tests traces back to this table.

| Code | Subject | Cr | MSE/30 | ESE/70 | Total/100 | Grade | GP | Cr×GP |
|---|---|---:|---:|---:|---:|:---:|---:|---:|
| CS3051 | Operating System | 4 | 22 | 55 | 77 | BB | 8 | 32 |
| CS3052 | Computer Networks | 4 | 28 | 66 | 94 | AA | 10 | 40 |
| CS3205 | Design and Analysis of Algorithms | 4 | 19 | 48 | 67 | BC | 7 | 28 |
| CS3215 | Web Technology | 4 | 26 | 61 | 87 | AB | 9 | 36 |
| | **Aggregate** | **16** | | | **325 / 400** | | | **136** |

```
percentage = 325 × 100 / 400 = 81.25
SGPA       = 136 / 16        = 8.50
subjectsPassed = 4 · subjectsFailed = 0 · resultStatus = PASS
```

`GradeCalculatorTest` asserts exactly these numbers, plus every band boundary pair
(39/40, 49/50, 59/60, 64/65, 69/70, 79/80, 89/90, 100) and the ATKT and FAIL thresholds at
1, 2 and 3 `FF` grades.

---

## 4. REST API

Base URL `http://localhost:8080/api`. All bodies `application/json; charset=UTF-8`. All
timestamps ISO-8601 UTC with a trailing `Z`.

| # | Method | Path | Success | Purpose |
|---|---|---|---|---|
| 1 | `POST` | `/api/results` | 201 | Create one grade sheet. Returns the full computed document and a `Location` header. |
| 2 | `GET` | `/api/results` | 200 | The register: paged, searchable, sortable summary rows (no `subjects` array). |
| 3 | `GET` | `/api/results/{id}` | 200 | One full grade sheet by Mongo id. |
| 4 | `GET` | `/api/results/prn/{prn}` | 200 | One full grade sheet by PRN. Trimmed and upper-cased server-side. |
| 5 | `GET` | `/api/results/prn/{prn}/exists` | 200 | The entry form's duplicate check. Always 200 — "no" is an answer, not an error. |
| 6 | `PUT` | `/api/results/{id}` | 200 | Full replace. Everything recomputed, `createdAt` preserved. |
| 7 | `DELETE` | `/api/results/{id}` | 204 | Empty body. A missing id is a 404, never a silent success. |
| 8 | `GET` | `/api/results/statistics` | 200 | Dashboard aggregates over the whole collection. |
| 9 | `GET` | `/api/meta/grade-scale` | 200 | The grade table, limits and disclaimer, built from the `Grade` enum. |

Resources are addressed by the Mongo `id`, not by PRN, because a PRN is correctable and must
not be a URL key. The JSON field is `prn` everywhere — never `regNo`, never `grNo`.

### 4.1 `POST /api/results`

Request — raw inputs only. `totalMarks`, `grade`, `sgpa` and friends are not declared on the
request record, so a client cannot inject a computed value; unknown keys are ignored rather
than rejected.

```json
{
  "prn": "122B1F0034",
  "studentName": "Ayush Sanjay Walunj",
  "programme": "B.Tech. (Computer Engineering)",
  "semester": 5,
  "academicYear": "2025-26",
  "subjects": [
    { "code": "CS3051", "name": "Operating System",                  "credits": 4, "mseMarks": 22, "eseMarks": 55 },
    { "code": "CS3052", "name": "Computer Networks",                 "credits": 4, "mseMarks": 28, "eseMarks": 66 },
    { "code": "CS3205", "name": "Design and Analysis of Algorithms", "credits": 4, "mseMarks": 19, "eseMarks": 48 },
    { "code": "CS3215", "name": "Web Technology",                    "credits": 4, "mseMarks": 26, "eseMarks": 61 }
  ]
}
```

`201 Created`, `Location: /api/results/66d0f1a2c4b1e83f7a9c1d2e`:

```json
{
  "id": "66d0f1a2c4b1e83f7a9c1d2e",
  "prn": "122B1F0034",
  "studentName": "Ayush Sanjay Walunj",
  "programme": "B.Tech. (Computer Engineering)",
  "semester": 5,
  "academicYear": "2025-26",
  "subjects": [
    { "code": "CS3051", "name": "Operating System",                  "credits": 4, "mseMarks": 22, "eseMarks": 55, "totalMarks": 77, "grade": "BB", "gradePoint": 8,  "gradePointsEarned": 32, "status": "PASS" },
    { "code": "CS3052", "name": "Computer Networks",                 "credits": 4, "mseMarks": 28, "eseMarks": 66, "totalMarks": 94, "grade": "AA", "gradePoint": 10, "gradePointsEarned": 40, "status": "PASS" },
    { "code": "CS3205", "name": "Design and Analysis of Algorithms", "credits": 4, "mseMarks": 19, "eseMarks": 48, "totalMarks": 67, "grade": "BC", "gradePoint": 7,  "gradePointsEarned": 28, "status": "PASS" },
    { "code": "CS3215", "name": "Web Technology",                    "credits": 4, "mseMarks": 26, "eseMarks": 61, "totalMarks": 87, "grade": "AB", "gradePoint": 9,  "gradePointsEarned": 36, "status": "PASS" }
  ],
  "totalMarksObtained": 325,
  "maxMarks": 400,
  "percentage": 81.25,
  "totalCredits": 16,
  "totalGradePoints": 136,
  "sgpa": 8.5,
  "resultStatus": "PASS",
  "subjectsPassed": 4,
  "subjectsFailed": 0,
  "gradingScheme": "VIT-PUNE-10-POINT",
  "createdAt": "2026-08-29T09:14:22.481Z",
  "updatedAt": "2026-08-29T09:14:22.481Z"
}
```

PowerShell, without leaving the shell to build a file. `Invoke-RestMethod` is used rather than
`curl.exe` here because escaping a JSON body inline for `curl.exe` on Windows is a fight nobody
needs:

```powershell
$body = @{
  prn = '122B1F0034'; studentName = 'Ayush Sanjay Walunj'
  programme = 'B.Tech. (Computer Engineering)'; semester = 5; academicYear = '2025-26'
  subjects = @(
    @{ code = 'CS3051'; name = 'Operating System';                  credits = 4; mseMarks = 22; eseMarks = 55 },
    @{ code = 'CS3052'; name = 'Computer Networks';                 credits = 4; mseMarks = 28; eseMarks = 66 },
    @{ code = 'CS3205'; name = 'Design and Analysis of Algorithms'; credits = 4; mseMarks = 19; eseMarks = 48 },
    @{ code = 'CS3215'; name = 'Web Technology';                    credits = 4; mseMarks = 26; eseMarks = 61 }
  )
} | ConvertTo-Json -Depth 5

Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/results `
  -ContentType 'application/json' -Body $body
```

Or just run `node scripts\seed-results.js`, which posts this exact record first.

Errors: `400 VALIDATION_FAILED`, `400 MALFORMED_REQUEST`, `409 DUPLICATE_PRN`,
`500 INTERNAL_ERROR`. The 409 echoes the clash into `fieldErrors` on purpose, so the form
highlights the PRN input through the same code path it uses for a 400:

```json
{
  "timestamp": "2026-08-29T09:16:04.112Z",
  "status": 409,
  "error": "DUPLICATE_PRN",
  "message": "A result already exists for PRN 122B1F0034.",
  "path": "/api/results",
  "fieldErrors": [
    { "field": "prn", "message": "A result already exists for PRN 122B1F0034.", "rejectedValue": "122B1F0034" }
  ]
}
```

### 4.2 `GET /api/results/statistics`

No parameters. Aggregates the whole collection from **stored** fields only — it never
recomputes a grade.

```powershell
curl.exe http://localhost:8080/api/results/statistics
```

With the eight seeded records:

```json
{
  "totalStudents": 8,
  "passCount": 6,
  "atktCount": 1,
  "failCount": 1,
  "passPercentage": 75.0,
  "classAverageMarks": 272.13,
  "classAveragePercentage": 68.03,
  "classAverageSgpa": 6.56,
  "highestSgpa": 9.75,
  "lowestSgpa": 1.0,
  "topper": {
    "id": "66d0f1a2c4b1e83f7a9c1d2f",
    "prn": "122B1F0011",
    "studentName": "Ananya Ramesh Iyer",
    "sgpa": 9.75,
    "percentage": 94.25,
    "totalMarksObtained": 377
  },
  "gradeDistribution": [
    { "grade": "AA", "gradePoint": 10, "count": 5 },
    { "grade": "AB", "gradePoint": 9,  "count": 5 },
    { "grade": "BB", "gradePoint": 8,  "count": 5 },
    { "grade": "BC", "gradePoint": 7,  "count": 4 },
    { "grade": "CC", "gradePoint": 6,  "count": 4 },
    { "grade": "CD", "gradePoint": 5,  "count": 3 },
    { "grade": "DD", "gradePoint": 4,  "count": 2 },
    { "grade": "FF", "gradePoint": 0,  "count": 4 }
  ],
  "subjectAverages": [
    { "code": "CS3051", "name": "Operating System",                  "studentCount": 8, "averageMse": 18.75, "averageEse": 45.25, "averageTotal": 64.0,  "passCount": 7, "failCount": 1 },
    { "code": "CS3052", "name": "Computer Networks",                 "studentCount": 8, "averageMse": 20.0,  "averageEse": 46.13, "averageTotal": 66.13, "passCount": 7, "failCount": 1 },
    { "code": "CS3205", "name": "Design and Analysis of Algorithms", "studentCount": 8, "averageMse": 20.88, "averageEse": 49.88, "averageTotal": 70.75, "passCount": 8, "failCount": 0 },
    { "code": "CS3215", "name": "Web Technology",                    "studentCount": 8, "averageMse": 21.0,  "averageEse": 50.25, "averageTotal": 71.25, "passCount": 7, "failCount": 1 }
  ],
  "generatedAt": "2026-08-29T09:30:00.000Z"
}
```

Contract points worth stating:

- `gradeDistribution` counts **subject-level** grades, so the counts sum to `4 × totalStudents`
  (32 here). It always carries all **eight** entries in the fixed order `AA … FF`, zero counts
  included, so the dashboard's bar chart axis never shifts as data changes.
- `subjectAverages` groups by `code` ascending. All averages are `BigDecimal` HALF_UP at 2 dp.
- `topper` is the highest `sgpa`, tie-broken by higher `totalMarksObtained` and then
  lexicographic `prn`. It is `null` when the collection is empty.
- An **empty collection still returns 200** — every number `0`, `topper: null`, the eight
  zero-count grade rows, `subjectAverages: []`. This is why
  `spring.jackson.default-property-inclusion` is `always` and not `non_null`: `topper: null`
  and `rejectedValue: null` are contractual, and stripping them would break the client.

### 4.3 `GET /api/results` — query parameters

| Param | Type | Default | Rules |
|---|---|---|---|
| `q` | string | — | trimmed, capped at 60 chars, case-insensitive *contains* against `prn` **or** `studentName`; regex-escaped with `Pattern.quote`; blank treated as absent |
| `status` | string | — | `PASS` \| `ATKT` \| `FAIL`, case-insensitive |
| `sort` | string | `createdAt` | one of `createdAt`, `studentName`, `prn`, `sgpa`, `percentage`, `totalMarksObtained` |
| `order` | string | `desc` | `asc` \| `desc` |
| `page` | int | `0` | ≥ 0 |
| `size` | int | `10` | 1…100 |

The sort value is checked against an allow-list in `ResultService`; a raw parameter never
reaches `Sort.by`. An empty result set is a `200` with `"content": []`, never a 404.

```powershell
curl.exe "http://localhost:8080/api/results?sort=sgpa&order=desc&size=5"
curl.exe "http://localhost:8080/api/results?q=kulkarni&status=PASS"
```

### 4.4 Validation messages

Client and server carry **identical** message text — `frontend/src/lib/validation.js` copies
each string verbatim from the backend constraint — so a rejection reads the same whether it was
caught before or after the request.

| Field | Constraint | Message |
|---|---|---|
| `prn` | `@NotBlank` | `PRN is required.` |
| `prn` | `^[0-9]{3}[A-Za-z][0-9][A-Za-z][0-9]{4}$` | `PRN must follow the VIT Pune format 122B1F0034 - three digits, a letter, a digit, a letter, then four digits.` |
| `prn` | uniqueness | `A result already exists for PRN {prn}.` |
| `studentName` | `@NotBlank` / `@Size(3,60)` | `Student name is required.` / `Student name must be between 3 and 60 characters.` |
| `studentName` | `^[A-Za-z][A-Za-z .'-]*$` | `Student name may contain only letters, spaces, apostrophes, hyphens and full stops.` |
| `programme` | `@NotBlank` / `@Size(2,80)` | `Programme is required.` / `Programme must be between 2 and 80 characters.` |
| `semester` | `@NotNull` / `@Min(1) @Max(8)` | `Semester is required.` / `Semester must be between 1 and 8.` |
| `academicYear` | optional, `^$\|^[0-9]{4}-[0-9]{2}$` | `Academic year must be in the format 2025-26.` |
| `subjects` | `@NotNull` / `@Size(4,4)` | `Subject list is required.` / `Exactly four subjects are required.` |
| `subjects` | distinct codes | `Subject codes must be unique.` |
| `subjects[i].code` | `^[A-Za-z]{2,4}[0-9]{3,4}$` | `Subject code must be 2 to 4 letters followed by 3 or 4 digits, for example CS3215.` |
| `subjects[i].name` | `@NotBlank` / `@Size(3,60)` | `Subject name is required.` / `Subject name must be between 3 and 60 characters.` |
| `subjects[i].credits` | optional (null → 4), `@Min(1) @Max(6)` | `Credits must be between 1 and 6.` |
| `subjects[i].mseMarks` | `@NotNull` / `@Min(0) @Max(30)` | `MSE marks are required.` / `MSE marks must be between 0 and 30.` |
| `subjects[i].eseMarks` | `@NotNull` / `@Min(0) @Max(70)` | `ESE marks are required.` / `ESE marks must be between 0 and 70.` |

Before persisting, `ResultService` trims every string, upper-cases `prn` and every subject
`code`, collapses internal whitespace runs in `studentName` / `programme` / subject names,
turns an empty `academicYear` into `null`, and defaults null `credits` to `4`.

### 4.5 The error envelope

One shape for every failure. The array key is `fieldErrors`, it is **always present** (`[]`
when nothing is field-specific), it is sorted by `field` ascending, and `error` is a machine
code in `SCREAMING_SNAKE_CASE` rather than a human phrase.

```json
{
  "timestamp": "2026-08-29T09:14:22.481Z",
  "status": 400,
  "error": "VALIDATION_FAILED",
  "message": "Request validation failed. Please correct the highlighted fields.",
  "path": "/api/results",
  "fieldErrors": [
    { "field": "prn", "message": "PRN must follow the VIT Pune format 122B1F0034 - three digits, a letter, a digit, a letter, then four digits.", "rejectedValue": "122b1f" },
    { "field": "subjects[1].mseMarks", "message": "MSE marks must be between 0 and 30.", "rejectedValue": 45 },
    { "field": "subjects[3].eseMarks", "message": "ESE marks are required.", "rejectedValue": null }
  ]
}
```

Nested paths reach the client as `subjects[0].mseMarks`, and the form keys its inputs by
exactly that string.

| HTTP | `error` | Raised by | `message` |
|---|---|---|---|
| 400 | `VALIDATION_FAILED` | `MethodArgumentNotValidException`, service field rules | `Request validation failed. Please correct the highlighted fields.` |
| 400 | `MALFORMED_REQUEST` | `HttpMessageNotReadableException` | `The request body could not be read. Please send valid JSON.` |
| 400 | `INVALID_PARAMETER` | `HandlerMethodValidationException`, `ConstraintViolationException`, `MethodArgumentTypeMismatchException` | per-parameter, e.g. `Page size must be between 1 and 100.` |
| 404 | `RESULT_NOT_FOUND` | `ResourceNotFoundException` | `No result found with id {id}.` / `No result found for PRN {prn}.` |
| 404 | `RESULT_NOT_FOUND` | `NoResourceFoundException` | `No endpoint exists at this path.` |
| 405 | `METHOD_NOT_ALLOWED` | `HttpRequestMethodNotSupportedException` | `HTTP method {m} is not supported for this endpoint.` |
| 409 | `DUPLICATE_PRN` | `DuplicatePrnException`, `DuplicateKeyException` | `A result already exists for PRN {prn}.` |
| 500 | `INTERNAL_ERROR` | any other `Exception` | `An unexpected error occurred. Please try again.` |

A stack trace or exception class name never reaches `message`; the throwable is logged
server-side at `ERROR` with the request path.

Two Spring-version details are handled deliberately. `NoResourceFoundException` is mapped
**before** the catch-all `Exception` handler, so a frontend typo produces a 404 rather than
sending someone debugging into the wrong layer. And Spring Framework 6.1 changed controller
*parameter* validation to raise `HandlerMethodValidationException` instead of
`ConstraintViolationException` — both are handled, both map to `INVALID_PARAMETER`.

---

## 5. Project structure

```
WT5/
├── README.md                             this file
├── .gitignore                            one file at the root: target/, node_modules/, dist/, IDE, logs
├── scripts/
│   └── seed-results.js                   Node script: POSTs 8 demo records through the API
├── screenshots/                          demo captures referenced in section 8
│
├── backend/                              Spring Boot 3.3.5, Java 21, com.vit:result-portal:1.0.0
│   ├── pom.xml                           starters: web, data-mongodb, validation, test
│   ├── mvnw / mvnw.cmd / .mvn/wrapper/   Maven wrapper 3.3.4, only-script, Maven 3.9.9
│   └── src/
│       ├── main/java/com/vit/results/
│       │   ├── ResultPortalApplication.java      @SpringBootApplication entry point
│       │   ├── config/
│       │   │   ├── WebConfig.java                CORS on /api/**; names PUT and DELETE explicitly
│       │   │   └── MongoConfig.java              @EnableMongoAuditing + the uk_prn index runner
│       │   ├── controller/
│       │   │   ├── ResultController.java         endpoints 1-8; thin, no arithmetic
│       │   │   └── MetaController.java           /meta/grade-scale, built from the Grade enum
│       │   ├── domain/
│       │   │   ├── StudentResult.java            @Document(collection = "results") root aggregate
│       │   │   ├── SubjectResult.java            embedded sub-document, one per subject
│       │   │   ├── Grade.java                    AA..FF with bands, points, fromTotal(), isFail()
│       │   │   ├── SubjectStatus.java            PASS | FAIL
│       │   │   └── ResultStatus.java             PASS | ATKT | FAIL
│       │   ├── dto/                              15 records: requests, responses, error envelope
│       │   ├── exception/
│       │   │   ├── ResourceNotFoundException.java
│       │   │   ├── DuplicatePrnException.java
│       │   │   └── GlobalExceptionHandler.java   every failure -> the one ApiError shape
│       │   ├── mapper/
│       │   │   └── ResultMapper.java             DTO <-> document; no business logic
│       │   ├── repository/
│       │   │   ├── ResultRepository.java         MongoRepository + findByPrn / existsByPrn
│       │   │   ├── ResultSearchRepository.java   custom fragment: search(q, status, pageable)
│       │   │   └── ResultSearchRepositoryImpl.java  MongoTemplate; Pattern.quote-escaped regex
│       │   └── service/
│       │       ├── GradeCalculator.java          THE ONLY CLASS THAT DOES ARITHMETIC
│       │       ├── ResultService.java            normalise, validate, persist, map; sort allow-list
│       │       └── StatisticsService.java        aggregates stored fields; never recomputes
│       ├── main/resources/application.properties  port, Mongo URI + database, Jackson, CORS origins
│       └── test/
│           ├── java/com/vit/results/ResultPortalApplicationTests.java   context load, no mongod
│           ├── java/com/vit/results/service/GradeCalculatorTest.java    bands, example, ATKT/FAIL
│           └── resources/application-test.properties                    disables index creation
│
└── frontend/                             React 18.3.1 + Vite 5, plain JS, plain CSS
    ├── package.json                      react, react-dom, react-router-dom ^6.28.0
    ├── vite.config.js                    5173 strictPort; /api -> 127.0.0.1:8080, no rewrite;
    │                                     on ECONNREFUSED answers 503 BACKEND_UNREACHABLE
    ├── index.html                        shell; Google Fonts; pre-hydration theme stamp
    ├── public/favicon.svg                accent square with a serif V; also the letterhead glyph
    └── src/
        ├── main.jsx                      createRoot + RouterProvider; imports 8 stylesheets in order
        ├── router.jsx                    createBrowserRouter; the only place routes are declared
        ├── pages/
        │   ├── DashboardPage.jsx         4 stat cards, distribution bars, topper, recent 5
        │   ├── ResultsListPage.jsx       the register; q/status/sort/order/page all live in the URL
        │   ├── NewResultPage.jsx         MarksEntryForm mode="create", pre-filled subjects
        │   ├── EditResultPage.jsx        MarksEntryForm mode="edit", PUT on submit
        │   ├── GradeCardPage.jsx         the grade sheet; ?print=1 auto-opens the print dialog
        │   ├── NotFoundPage.jsx          404
        │   └── RouteErrorPage.jsx        errorElement, so a render crash never white-screens a demo
        ├── components/
        │   ├── layout/                   AppLayout, SiteHeader, SiteFooter, SkipLink,
        │   │                             RouteFocus, ThemeToggle
        │   ├── common/                   Field, Callout, ErrorSummary, AsyncBoundary,
        │   │                             LoadingBlock, EmptyState, StatusBadge, StatCard, PageHeader
        │   ├── form/                     MarksEntryForm, StudentFields, SubjectMarksRow, LiveSummary
        │   └── results/                  GradeCard, GradeCardToolbar, GradeLegend,
        │                                 GradeDistributionBars, ResultsTable, ResultsSearch
        ├── hooks/                        useApiResource + 5 bound fetch hooks, useSaveResult,
        │                                 useResultForm, useDebouncedValue, useDocumentTitle,
        │                                 usePrint, useTheme
        ├── lib/
        │   ├── apiClient.js              the only file that parses the error envelope
        │   ├── ApiError.js               status, kind, code, fieldErrors + isValidation/isNotFound/...
        │   ├── grading.js                mirror of GradeCalculator, for the live preview only
        │   ├── validation.js             field validators; message text copied verbatim
        │   ├── format.js                 field ids, payload conversion, en-IN date + number
        │   └── constants.js              institute strings, subjects, programmes, nav, page size
        └── styles/                       tokens, base, layout, components, forms,
                                          table, gradecard, print - imported in that order
```

### Data model

Database `vit_results`, collection `results` (declared explicitly — the decapitalised
class-name default `studentResult` would be wrong). One document per student per semester:

```js
{
  _id, prn, studentName, programme, semester, academicYear,
  subjects: [ { code, name, credits, mseMarks, eseMarks,
                totalMarks, grade, gradePoint, gradePointsEarned, status } ],   // exactly 4
  totalMarksObtained, maxMarks, percentage,
  totalCredits, totalGradePoints, sgpa,
  resultStatus, subjectsPassed, subjectsFailed,
  gradingScheme, createdAt, updatedAt
}
```

Indexes:

```js
db.results.createIndex({ prn: 1 },                    { unique: true, name: "uk_prn" })
db.results.createIndex({ studentName: 1 },            { name: "ix_student_name" })
db.results.createIndex({ sgpa: -1 },                  { name: "ix_sgpa_desc" })
db.results.createIndex({ resultStatus: 1, sgpa: -1 }, { name: "ix_status_sgpa" })
db.results.createIndex({ createdAt: -1 },             { name: "ix_created_desc" })
```

**Every computed value is persisted, and every computed value is recomputed from `mseMarks`,
`eseMarks` and `credits` on every POST and every PUT, immediately before `save()`.** The
alternative — deriving on read via entity getters Spring Data does not map — was rejected for
three reasons: `Pageable` sorting on `sgpa` and `percentage` is impossible against fields that
do not exist in Mongo, and the register's rank-list sort is a core screen; `/statistics` would
otherwise have to load and recompute the entire collection on every dashboard hit; and
`gradingScheme` is stored beside the derived values so a card is a record of the moment it was
issued. Staleness is impossible by construction, because inputs and outputs are only ever
written in the same `save()`.

The unique index on `prn` is the last line of defence, not the first: `ResultService` does an
explicit `existsByPrn` check so the user gets a clean 409 with a field error rather than a
translated driver exception. `DuplicateKeyException` is nonetheless handled and mapped to the
same 409 envelope.

### State management on the client

Local state plus custom hooks. **No Context, no Redux, no React Query.** There is no shared
mutable client state: every screen reads exactly one server resource and owns it for its mount,
and the server is authoritative about the totals, grades and SGPA, so a client cache would be
actively wrong to trust after a save. The one piece of cross-screen data is a one-shot flash
message, which React Router already carries in `navigate(..., { state: { flash } })`. Theme is
the single persisted preference, in `localStorage['vit-results-theme']`.

Every page sees the same `{ status, data, error, isLoading, reload }` shape from
`useApiResource`, so swapping in TanStack Query later would be a mechanical change inside two
hooks.

---

## 6. Design notes

The interface is trying to look like **a university grade sheet, not a SaaS dashboard**. The
artefact the application produces is a document a student would print, staple and hand to
someone, and the screen version should be recognisably the same object. Concretely, that meant
one reference — a real statement of marks — and one visual influence, the Swiss annual report:
paper-toned neutrals, hairline rules instead of shadows, a serif for the institutional
register, and monospace for every digit that renders.

**Colour carries meaning exactly twice.** Once as the ink-blue accent (`#1F3A5F`) for the
primary action and the active nav link, and once as the muted pass / ATKT / fail semantics —
one badge per subject row, one for the overall result. `ATKT` takes the warn tokens, which
otherwise have no job. Grades `AA` through `DD` are plain monospace 600 in body text; only `FF`
is badged. **Grades are typography, not paint.** There is no per-grade hue, no tinted row, no
progress bar or donut or gauge for marks — a scoreboard of coloured pills reads as a game, and
a transcript is not a game.

**Every digit is `IBM Plex Mono` with `tabular-nums`.** Marks in a column have to line up as
numerals, which proportional figures will not do. The type scale is base-16 at a 1.200 ratio;
inputs are 16px so iOS never zooms on focus.

**Hierarchy on the grade card is built from three families, two heavy rules and one accent
square, and nothing else.** Heavy rule under the masthead, the institute name at 35px serif, a
hairline, the particulars at 16px with monospace values, the four-row marks table at 14px, a
second heavy rule, and then the SGPA at 42px monospace — the largest number on the page and the
only 42px type in the entire application. Radii top out at 6px. If a shadow was being
considered, a 1px border was used instead.

**Nothing that matters scrolls sideways or hides.** The four-subject marks table is the primary
content, so below 600px it becomes four stacked record cards with `data-label` prefixes — every
subject still shows MSE, ESE, total, grade and result with zero interaction. It is never wrapped
in an overflow container and never truncates a column. The register table is administrative, a
different kind of thing, so below 640px it hides programme, semester and last-updated (all of
which the grade card shows in full) and keeps PRN, student, SGPA and result. Its scroll wrapper
carries `role="region" tabIndex={0}` unconditionally: a redundant tab stop on a wide screen is
not a WCAG failure, an unreachable scroll container is.

**Printing uses the real DOM.** `/results/:id` already contains exactly what should be on paper,
so printing is `@media print` plus `usePrint`, which retitles the document to
`122B1F0034_Semester-5_GradeSheet` so "Save as PDF" defaults to a sensible filename. No
`react-to-print`, no hidden iframe. The print stylesheet forces the light palette regardless of
the chosen theme, suppresses all chrome, converts sizes to points, and — load-bearing — contains
a `display: revert` block that undoes the mobile stacked-card transform, so a narrow print
viewport cannot emit a two-page card layout with no table header onto A4.

**Accessibility was designed in, not retrofitted.** One `<h1>` per page and no skipped heading
levels. Every control has a real `<label for>` from the `Field` render-prop; there is no
placeholder-as-label anywhere. Each subject is a `<fieldset><legend>` so "MSE (30)" is announced
with its group. Errors set `aria-invalid` and `aria-describedby`, and carry a `▲` glyph and bold
weight, so no message depends on colour alone. Field ids are deterministic (`f-subjects-0-mse`),
not `useId`, so `ErrorSummary` can link to a field without it registering itself. A failed
submit moves focus to the error summary; `RouteFocus` focuses `#main` and announces the title on
SPA navigation; the live preview announces a 700ms-debounced summary rather than shouting every
keystroke. `prefers-reduced-motion` collapses every transition and swaps the loading shimmer for
a static placeholder with visible "Loading…" text. Numbers never animate.

**Marks live in form state as strings**, and the inputs are `type="text" inputMode="numeric"`
rather than `type="number"`. Number inputs discard invalid characters with no message, change
value on a scroll wheel, and fight cross-browser spinner styling. Keeping strings also means an
empty box stays empty — `''` never silently becomes `0`, and `NaN` never reaches an input's
`value`.

The one external dependency in the whole frontend is Google Fonts. Every font token declares a
full fallback stack ending in `serif` / `sans-serif` / `monospace`, and no layout depends on the
webfont's metrics — on a lab machine with no internet the page degrades to Georgia + Segoe UI +
Consolas and still reads as a grade sheet.

---

## 7. Verified behaviour

The checks below were run against the application on 29 August 2026 - Spring Boot on port 8080
against the MongoDB 8.3 service, Vite on 5173, Chromium via Playwright for the browser cases.
The "Expected" column comes from the specification and the arithmetic in section 3; "Observed"
records what actually happened.

### 7.1 Grading arithmetic (`GradeCalculatorTest`, plain JUnit 5, no Spring context)

`.\mvnw.cmd test` -> **`Tests run: 44, Failures: 0, Errors: 0, Skipped: 0`** (43 in
`GradeCalculatorTest`, 1 context load in `ResultPortalApplicationTests`), `BUILD SUCCESS`.

| # | Case | Expected | Observed |
|---|---|---|---|
| 1 | Band boundary 39 / 40 | `FF` (0) / `DD` (4) | **as expected** |
| 2 | Band boundary 49 / 50 | `DD` (4) / `CD` (5) | **as expected** |
| 3 | Band boundary 59 / 60 | `CD` (5) / `CC` (6) | **as expected** |
| 4 | Band boundary 64 / 65 | `CC` (6) / `BC` (7) | **as expected** |
| 5 | Band boundary 69 / 70 | `BC` (7) / `BB` (8) | **as expected** |
| 6 | Band boundary 79 / 80 | `BB` (8) / `AB` (9) | **as expected** |
| 7 | Band boundary 89 / 90 | `AB` (9) / `AA` (10) | **as expected** |
| 8 | Maximum total 100 | `AA`, 10 points | **as expected** |
| 9 | Canonical example `122B1F0034` | 325 / 400, 81.25%, 136 points, SGPA 8.50, `PASS` | **as expected** |
| 10 | One `FF` | `resultStatus = ATKT`, SGPA still computed | **as expected** |
| 11 | Two `FF` | `resultStatus = ATKT` | **as expected** |
| 12 | Three `FF` | `resultStatus = FAIL` | **as expected** |
| 13 | SGPA never renders as a float artefact | `8.50`, never `8.530000000000001` | **as expected** |

### 7.2 Seeded records (`node scripts\seed-results.js`)

| PRN | Student | Total | Percentage | SGPA | Status | Observed |
|---|---|---:|---:|---:|:---:|---|
| `122B1F0034` | Ayush Sanjay Walunj | 325 | 81.25 | 8.50 | PASS | **as expected** |
| `122B1F0011` | Ananya Ramesh Iyer | 377 | 94.25 | 9.75 | PASS | **as expected** |
| `122B1F0023` | Meera Sudhir Kulkarni | 339 | 84.75 | 9.00 | PASS | **as expected** |
| `122B1F0007` | Rohan Prakash Deshmukh | 286 | 71.50 | 7.50 | PASS | **as expected** |
| `122B1F0045` | Sarthak Ganesh Bhosale | 265 | 66.25 | 7.00 | PASS | **as expected** |
| `122B1F0052` | Sneha Vilas Kulkarni | 221 | 55.25 | 5.00 | PASS | **as expected** |
| `122B1F0068` | Aditya Nandkumar Pawar | 224 | 56.00 | 4.75 | **ATKT** (1 × FF) | **as expected** |
| `122B1F0079` | Kunal Mahesh Jadhav | 140 | 35.00 | 1.00 | **FAIL** (3 × FF) | **as expected** |

Between them these eight records place at least two subjects in every one of the eight bands
(`AA` 5, `AB` 5, `BB` 5, `BC` 4, `CC` 4, `CD` 3, `DD` 2, `FF` 4 — 32 subject grades in total).

### 7.3 Statistics endpoint after seeding

| Field | Expected | Observed |
|---|---|---|
| `totalStudents` | 8 | **as expected** |
| `passCount` / `atktCount` / `failCount` | 6 / 1 / 1 | **as expected** |
| `passPercentage` | 75.0 | **as expected** |
| `classAverageMarks` | 272.13 | **as expected** |
| `classAveragePercentage` | 68.03 | **as expected** |
| `classAverageSgpa` | 6.56 | **as expected** |
| `highestSgpa` / `lowestSgpa` | 9.75 / 1.0 | **as expected** |
| `topper.prn` | `122B1F0011` | **as expected** |
| `gradeDistribution` length, sum of counts | 8 entries, counts sum to 32 | **as expected** |
| `subjectAverages` | 4 entries, `CS3051` → `CS3215` ascending | **as expected** |

### 7.4 API behaviour

| # | Request | Expected | Observed |
|---|---|---|---|
| 1 | `POST /api/results` with the canonical body | 201, `Location: /api/results/{id}`, SGPA 8.50 | **as expected** |
| 2 | `POST` the same PRN again | 409 `DUPLICATE_PRN`, `fieldErrors[0].field == "prn"` | **as expected** |
| 3 | `POST` with `mseMarks: 45` | 400 `VALIDATION_FAILED`, `subjects[i].mseMarks`, `MSE marks must be between 0 and 30.` | **as expected** |
| 4 | `POST` with `prn: "122b1f"` | 400, PRN format message, `rejectedValue: "122b1f"` | **as expected** |
| 5 | `POST` with `mseMarks` omitted | 400, `MSE marks are required.`, `rejectedValue: null` (proves the boxed `Integer`) | **as expected** |
| 6 | `POST` with three subjects | 400, `Exactly four subjects are required.` | **as expected** |
| 7 | `POST` with `{` (broken JSON) | 400 `MALFORMED_REQUEST` | **as expected** |
| 8 | `GET /api/results/000000000000000000000000` | 404 `RESULT_NOT_FOUND`, not 500 | **as expected** |
| 9 | `GET /api/results/not-an-objectid` | 404 `RESULT_NOT_FOUND`, not 500 | **as expected** |
| 10 | `GET /api/results/prn/122B1F9999` | 404, `No result found for PRN 122B1F9999.` | **as expected** |
| 11 | `GET /api/results/prn/122b1f0034` (lower case) | 200 — PRN is upper-cased server-side | **as expected** |
| 12 | `GET /api/results/prn/122B1F9999/exists` | 200, `{ "prn": "122B1F9999", "exists": false }` | **as expected** |
| 13 | `GET /api/results?sort=nonsense` | 400 `INVALID_PARAMETER` listing the six allowed values | **as expected** |
| 14 | `GET /api/results?size=500` | 400, `Page size must be between 1 and 100.` | **as expected** |
| 15 | `GET /api/results?q=(((` | 200, no 500 — `q` is `Pattern.quote`-escaped | **as expected** |
| 16 | `GET /api/results?q=zzzz` | 200, `content: []`, `totalElements: 0`, never 404 | **as expected** |
| 17 | `GET /api/results/statistics` on an empty collection | 200, all zeros, `topper: null`, eight zero-count bands | **as expected** |
| 18 | `PUT /api/results/{id}` changing one mark | 200, every derived value recomputed, `createdAt` unchanged, `updatedAt` advanced | **as expected** |
| 19 | `PUT` moving a PRN onto another document's PRN | 409 `DUPLICATE_PRN` | **as expected** |
| 20 | `DELETE /api/results/{id}` | 204, empty body | **as expected** |
| 21 | `DELETE` the same id again | 404 `RESULT_NOT_FOUND`, not a silent 204 | **as expected** |
| 22 | `PATCH /api/results/{id}` | 405 `METHOD_NOT_ALLOWED` | **as expected** |
| 23 | `GET /api/nonexistent` | 404, `No endpoint exists at this path.` — not a 500 from the catch-all | **as expected** |
| 24 | `GET /api/meta/grade-scale` | 200, eight bands `AA`…`FF`, `note` = the adopted-table sentence | **as expected** |
| 25 | Cross-origin `PUT` from `http://localhost:5173` with the proxy bypassed | preflight passes — `WebConfig` names PUT and DELETE explicitly | **as expected** |

### 7.5 Frontend behaviour

Driven through Chromium with Playwright against the running pair of servers. Case 3 counted
10 problems on an empty submit, moved focus to the error summary and linked each entry to its
input (`#f-prn`, `#f-studentName`, `#f-subjects-0-mse`, ...). Case 11 called `window.print`
exactly once, so React StrictMode's mount-unmount-mount does not double-open the dialog.

| # | Case | Expected | Observed |
|---|---|---|---|
| 1 | `/results/new`, four subjects pre-filled, type the canonical marks | live preview shows 325, 81.25%, SGPA 8.50, `PASS` before saving | **as expected** |
| 2 | Live preview label | reads `Provisional. Final values are recomputed and confirmed by the server on save.` | **as expected** |
| 3 | Submit with an empty PRN | error summary receives focus, links to the PRN input, count is announced | **as expected** |
| 4 | Blur the PRN field with an existing PRN | duplicate warning appears without submitting | **as expected** |
| 5 | Server 400 after submit | messages attach to `subjects[i].mseMarks` inputs, identical wording to the client's | **as expected** |
| 6 | Save succeeds | navigates to `/results/:id` with a `role="status"` flash, focus not stolen | **as expected** |
| 7 | Grade card | SGPA panel reads `8.50` (two decimals), badge reads `PASS`, aggregate row reads 16 / 325 / 136 | **as expected** |
| 8 | Grade card footer | carries the grade legend, the adopted-table disclaimer, and `This is a computer-generated statement and does not require a signature.` | **as expected** |
| 9 | `Ctrl+P` on `/results/:id` at desktop width | one A4 page, no chrome, no second page, no clipped column | **as expected** |
| 10 | `Ctrl+P` with the window narrowed below 600px | still a real table on paper — the `display: revert` block undoes the card transform | **as expected** |
| 11 | `/results/:id?print=1` | print dialog opens once, automatically | **as expected** |
| 12 | Narrow the grade card below 600px on screen | marks table becomes four record cards; every subject still shows MSE, ESE, total, grade, result | **as expected** |
| 13 | Narrow the register below 640px | programme, semester and updated columns hide; PRN, student, SGPA, result remain | **as expected** |
| 14 | Register search, sort, page | all six values appear in the URL; the back button restores the previous view | **as expected** |
| 15 | `/results/:id` for a deleted id | not-found view, not an error banner | **as expected** |
| 16 | Stop the backend, reload the dashboard | error callout naming port 8080 with a working Retry button, no white screen | **as expected** |
| 17 | `/nonsense-route` | in-app 404 page with a link back to the register | **as expected** |
| 18 | Theme toggle | cycles light / dark / system, survives reload, no flash of the wrong theme on first paint | **as expected** |
| 19 | Tab from the top of any page | skip link appears first and lands on `<main>` | **as expected** |
| 20 | Empty collection | dashboard and register show the empty state, not a spinner or an error | **as expected** |

---

## 8. Screenshots

Captured from the running application on 29 August 2026 (Chromium via Playwright, seeded with
the eight records from section 7.2) and stored in `WT5/screenshots/`.

![Grade sheet, desktop](screenshots/03-gradecard-desktop.png)

| File | What it shows |
|---|---|
| `01-dashboard-desktop.png` | Dashboard, 1440px: four stat tiles, the eight-band distribution, the topper panel, recent entries |
| `02-register-desktop.png` | `/results` - the register with search, status filter, sortable columns and pagination |
| `03-gradecard-desktop.png` | `/results/:id` for `122B1F0034` - the grade sheet on screen |
| `04-entry-form-desktop.png` | `/results/new` with the four subjects pre-filled and no marks entered |
| `05-dashboard-dark.png` | The dashboard in the dark palette |
| `06-gradecard-dark.png` | The grade sheet in the dark palette |
| `07-gradecard-print.png` | The card under `@media print`: no chrome, hairline rules, one A4 page |
| `08-gradecard-mobile.png` | Grade sheet at 390px - the marks table as four stacked record cards |
| `09-register-mobile.png` | The register at 390px - programme, semester and updated columns dropped |
| `10-entry-form-mobile.png` | The entry form at 390px - one field per row |
| `11-backend-down.png` | The dashboard with Spring Boot stopped: a callout naming port 8080 and a Retry button, no white screen |
| `12-entry-live-preview.png` | The form mid-entry, live preview computing totals, grades and a provisional SGPA as you type |
| `13-validation-errors.png` | An empty submit: 10 problems counted, error summary focused, each entry linked to its input |
| `14-gradecard-atkt.png` | `122B1F0068` - the ATKT case, one subject carrying `FF` |

`GradeSheet.pdf` at the project root is the printed output of `03`, generated straight from the
running page at A4 with the `@page` margins - one page, produced by the same stylesheet `Ctrl+P`
uses.
