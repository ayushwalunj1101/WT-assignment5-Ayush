package com.vit.results.service;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

import com.vit.results.domain.Grade;
import com.vit.results.domain.ResultStatus;
import com.vit.results.domain.StudentResult;
import com.vit.results.domain.SubjectResult;
import com.vit.results.domain.SubjectStatus;
import com.vit.results.dto.SubjectRequest;

/**
 * Unit tests for the one class in the backend that is allowed to do arithmetic.
 *
 * <p>Plain JUnit 5 with no Spring context: {@code GradeCalculator} is a stateless component
 * with no collaborators, so starting a container to exercise it would only make the feedback
 * loop slower and hide the fact that the grading rules are pure functions.
 *
 * <p>Every case is either a {@code @ParameterizedTest} or wrapped in {@code assertAll}, so a
 * single broken band reports as one failure among many rather than aborting the run and
 * masking the rest of the table.
 *
 * <p>Expected values are written as boxed {@code Integer}/{@code Double} where they are
 * compared against stored domain fields. Those fields are deliberately boxed — a null must
 * fail an assertion rather than throw a {@code NullPointerException} in the unboxing.
 */
class GradeCalculatorTest {

    private static final int SUBJECT_COUNT = 4;
    private static final int CREDITS_PER_SUBJECT = 4;

    private final GradeCalculator calculator = new GradeCalculator();

    // ------------------------------------------------------------------ band boundaries

    /**
     * Both sides of every boundary in the table, plus the two ends of the scale. The pairs
     * that matter most are 64/65 and 69/70: BC is only five marks wide, and a bottom-up or
     * non-exclusive evaluation collapses it into CC without failing anything else.
     */
    @ParameterizedTest(name = "{0} marks -> {1} ({2} points)")
    @CsvSource({
            "0,   FF, 0",
            "39,  FF, 0",
            "40,  DD, 4",
            "49,  DD, 4",
            "50,  CD, 5",
            "59,  CD, 5",
            "60,  CC, 6",
            "64,  CC, 6",
            "65,  BC, 7",
            "69,  BC, 7",
            "70,  BB, 8",
            "79,  BB, 8",
            "80,  AB, 9",
            "89,  AB, 9",
            "90,  AA, 10",
            "100, AA, 10"
    })
    @DisplayName("gradeFor returns the right band on both sides of every boundary")
    void gradeForCoversEveryBandBoundary(int total, Grade expectedGrade, int expectedPoints) {
        Grade actual = calculator.gradeFor(total);
        assertAll(
                () -> assertEquals(expectedGrade, actual, total + " marks"),
                () -> assertEquals(expectedPoints, actual.getPoints(), total + " marks, grade point"));
    }

    /**
     * The same guarantee stated against the enum instead of a hand-typed table: each band
     * must own both of its declared endpoints. If a band were ever added, widened or narrowed,
     * this fails without anyone having to remember to update the boundary list above.
     */
    @ParameterizedTest(name = "{0} owns {0}.minTotal and {0}.maxTotal")
    @EnumSource(Grade.class)
    @DisplayName("every declared band claims its own endpoints, so there is no gap or overlap")
    void everyBandOwnsItsDeclaredEndpoints(Grade band) {
        assertAll(
                () -> assertEquals(band, calculator.gradeFor(band.getMinTotal()), "lower endpoint"),
                () -> assertEquals(band, calculator.gradeFor(band.getMaxTotal()), "upper endpoint"));
    }

    // ------------------------------------------------------------------ subject total

    /**
     * MSE is out of 30 and ESE out of 70, so the raw sum is already the mark out of 100.
     * There is no weighting factor anywhere in the grading path; if one ever appeared, 22 + 55
     * would stop being 77.
     */
    @ParameterizedTest(name = "MSE {0} + ESE {1} = {2}")
    @CsvSource({
            "0,  0,  0",
            "22, 55, 77",
            "28, 66, 94",
            "19, 48, 67",
            "26, 61, 87",
            "12, 27, 39",
            "30, 70, 100"
    })
    @DisplayName("subjectTotal is the unweighted sum of MSE and ESE")
    void subjectTotalIsTheUnweightedSum(int mse, int ese, int expectedTotal) {
        assertEquals(expectedTotal, calculator.subjectTotal(mse, ese));
    }

    // ------------------------------------------------------------------ the worked example

    /**
     * The canonical record from the build specification, row by row. Every number printed in
     * the README, the seed data and the demo grade card traces back to these four rows.
     */
    @ParameterizedTest(name = "{0}: {1}/30 + {2}/70 = {3} -> {4}")
    @CsvSource({
            "CS3051, 22, 55, 77, BB, 8,  32, PASS",
            "CS3052, 28, 66, 94, AA, 10, 40, PASS",
            "CS3205, 19, 48, 67, BC, 7,  28, PASS",
            "CS3215, 26, 61, 87, AB, 9,  36, PASS"
    })
    @DisplayName("the worked example grades each of its four subject rows exactly")
    void workedExampleSubjectRows(String code, Integer mse, Integer ese, Integer total,
                                  Grade grade, Integer gradePoint, Integer gradePointsEarned,
                                  SubjectStatus status) {
        StudentResult result = canonicalResult();
        calculator.apply(result);
        SubjectResult row = rowFor(result, code);

        assertAll(
                () -> assertEquals(mse, row.getMseMarks(), code + " mseMarks"),
                () -> assertEquals(ese, row.getEseMarks(), code + " eseMarks"),
                () -> assertEquals(total, row.getTotalMarks(), code + " totalMarks"),
                () -> assertEquals(grade, row.getGrade(), code + " grade"),
                () -> assertEquals(gradePoint, row.getGradePoint(), code + " gradePoint"),
                () -> assertEquals(gradePointsEarned, row.getGradePointsEarned(),
                        code + " gradePointsEarned (credits x grade point)"),
                () -> assertEquals(status, row.getStatus(), code + " status"));
    }

    /** The aggregates of the same record: 325 / 400, 81.25%, 136 points over 16 credits, SGPA 8.50. */
    @Test
    @DisplayName("the worked example aggregates to 325 marks, 81.25%, 136 points, SGPA 8.50, PASS")
    void workedExampleAggregates() {
        StudentResult result = canonicalResult();
        calculator.apply(result);

        assertAll(
                () -> assertEquals(Integer.valueOf(325), result.getTotalMarksObtained(),
                        "totalMarksObtained"),
                () -> assertEquals(Integer.valueOf(400), result.getMaxMarks(), "maxMarks"),
                () -> assertEquals(Double.valueOf(81.25), result.getPercentage(), "percentage"),
                () -> assertEquals(Integer.valueOf(16), result.getTotalCredits(), "totalCredits"),
                () -> assertEquals(Integer.valueOf(136), result.getTotalGradePoints(),
                        "totalGradePoints"),
                () -> assertEquals(Double.valueOf(8.50), result.getSgpa(), "sgpa"),
                () -> assertEquals(ResultStatus.PASS, result.getResultStatus(), "resultStatus"),
                () -> assertEquals(Integer.valueOf(4), result.getSubjectsPassed(), "subjectsPassed"),
                () -> assertEquals(Integer.valueOf(0), result.getSubjectsFailed(), "subjectsFailed"));
    }

    // ------------------------------------------------------------------ result status

    /**
     * The three-valued outcome and, with it, the rule that a failed subject keeps its credits
     * in the SGPA denominator while contributing nothing to the numerator. The passing rows
     * here score 77 (BB, 8 points), so four passes give 128/16 = 8.00 and each failure drops
     * the SGPA by exactly 2.00.
     */
    @ParameterizedTest(name = "{0} FF subject(s) -> {1}, SGPA {4}")
    @CsvSource({
            "0, PASS, 4, 0, 8.00",
            "1, ATKT, 3, 1, 6.00",
            "2, ATKT, 2, 2, 4.00",
            "3, FAIL, 1, 3, 2.00",
            "4, FAIL, 0, 4, 0.00"
    })
    @DisplayName("no FF is PASS, one or two is ATKT, three or four is FAIL")
    void resultStatusFollowsTheFailureCount(int failures, ResultStatus expectedStatus,
                                            Integer expectedPassed, Integer expectedFailed,
                                            double expectedSgpa) {
        StudentResult result = resultWithFailures(failures);
        calculator.apply(result);

        assertAll(
                () -> assertEquals(expectedStatus, result.getResultStatus(), "resultStatus"),
                () -> assertEquals(expectedPassed, result.getSubjectsPassed(), "subjectsPassed"),
                () -> assertEquals(expectedFailed, result.getSubjectsFailed(), "subjectsFailed"),
                // Sixteen credits regardless of how many subjects were failed: an FF is worth
                // zero points but its credits stay in the denominator.
                () -> assertEquals(Integer.valueOf(16), result.getTotalCredits(), "totalCredits"),
                () -> assertEquals(Double.valueOf(expectedSgpa), result.getSgpa(), "sgpa"));
    }

    // ------------------------------------------------------------------ rounding

    /**
     * Two decimal places, rounded HALF_UP, with no floating-point residue. 130/16 is exactly
     * 8.125 and is the discriminating case: HALF_UP gives 8.13 where the half-to-even rounding
     * of a careless implementation gives 8.12. The last assertion is the one that matters most
     * on a document pretending to be official — a double division would put 8.5625 on the page
     * as 8.562500000000001.
     */
    @Test
    @DisplayName("SGPA and percentage are two decimal places, HALF_UP, with no float residue")
    void sgpaAndPercentageRoundHalfUpToTwoDecimals() {
        assertAll(
                () -> assertEquals(8.50, calculator.sgpa(136, 16), 0.0, "136 points / 16 credits"),
                () -> assertEquals(8.13, calculator.sgpa(130, 16), 0.0, "130 / 16 = 8.125"),
                () -> assertEquals(8.38, calculator.sgpa(134, 16), 0.0, "134 / 16 = 8.375"),
                () -> assertEquals(0.00, calculator.sgpa(0, 16), 0.0, "every subject failed"),
                () -> assertEquals(10.00, calculator.sgpa(160, 16), 0.0, "every subject at AA"),
                () -> assertEquals(81.25, calculator.percentage(325), 0.0, "325 / 400"),
                () -> assertEquals(0.00, calculator.percentage(0), 0.0, "0 / 400"),
                () -> assertEquals(100.00, calculator.percentage(400), 0.0, "400 / 400"),
                () -> assertEquals(new BigDecimal("8.56"),
                        BigDecimal.valueOf(calculator.sgpa(137, 16)),
                        "137 / 16 = 8.5625 must land on a clean two-decimal double"));
    }

    // ------------------------------------------------------------------ missing marks

    /**
     * The boxing guarantee, asserted where it is easiest to break. A missing mark has to stay
     * null so that {@code @NotNull} can reject the request; were the component a primitive
     * {@code int} it would silently become 0 and the calculator would issue a grade sheet for
     * a paper the student never sat. This test does not even compile against a primitive
     * component, which is the strongest form the guard can take.
     */
    @Test
    @DisplayName("a missing mark stays null instead of becoming a silent zero")
    void missingMarksStayNull() {
        SubjectRequest incomplete = new SubjectRequest("CS3215", "Web Technology", null, null, 61);

        assertAll(
                () -> assertNull(incomplete.credits(), "credits default is applied by the service, not the DTO"),
                () -> assertNull(incomplete.mseMarks(), "a missing MSE mark must not be zero"),
                () -> assertEquals(Integer.valueOf(61), incomplete.eseMarks(), "eseMarks"));
    }

    // ------------------------------------------------------------------ fixtures

    /** The canonical record: PRN 122B1F0034, semester 5, the four TY Module V courses. */
    private static StudentResult canonicalResult() {
        List<SubjectResult> subjects = new ArrayList<>();
        subjects.add(new SubjectResult("CS3051", "Operating System", 4, 22, 55));
        subjects.add(new SubjectResult("CS3052", "Computer Networks", 4, 28, 66));
        subjects.add(new SubjectResult("CS3205", "Design and Analysis of Algorithms", 4, 19, 48));
        subjects.add(new SubjectResult("CS3215", "Web Technology", 4, 26, 61));

        return new StudentResult("122B1F0034", "Ayush Sanjay Walunj",
                "B.Tech. (Computer Engineering)", 5, "2025-26", subjects);
    }

    /**
     * Four subjects of which the first {@code failures} score 15 (FF) and the rest score
     * 77 (BB). Credits are equal, so only the number of failures varies between cases.
     */
    private static StudentResult resultWithFailures(int failures) {
        List<SubjectResult> subjects = new ArrayList<>();
        for (int index = 0; index < SUBJECT_COUNT; index++) {
            boolean failed = index < failures;
            subjects.add(new SubjectResult(
                    "CS300" + index,
                    "Subject " + (index + 1),
                    CREDITS_PER_SUBJECT,
                    failed ? 5 : 22,
                    failed ? 10 : 55));
        }

        return new StudentResult("122B1F0100", "Test Student",
                "B.Tech. (Computer Engineering)", 5, "2025-26", subjects);
    }

    private static SubjectResult rowFor(StudentResult result, String code) {
        return result.getSubjects().stream()
                .filter(subject -> code.equals(subject.getCode()))
                .findFirst()
                .orElseThrow(() -> new AssertionError("No subject row for code " + code));
    }
}
