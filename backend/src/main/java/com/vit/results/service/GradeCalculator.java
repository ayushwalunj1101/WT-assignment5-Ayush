package com.vit.results.service;

import com.vit.results.domain.Grade;
import com.vit.results.domain.ResultStatus;
import com.vit.results.domain.StudentResult;
import com.vit.results.domain.SubjectResult;
import com.vit.results.domain.SubjectStatus;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Component;

/**
 * The single place in the backend where a number is calculated.
 *
 * <p>Everything the grade card prints below the raw marks — subject totals, grades, grade points,
 * SGPA, percentage, the pass/fail counts and the overall result — is produced here and written
 * onto the document immediately before it is saved. Nothing else adds, divides or rounds, so
 * there is exactly one definition of every printed figure and exactly one place to check it.
 *
 * <p>SGPA and percentage go through {@link BigDecimal} at scale 2, {@link RoundingMode#HALF_UP}.
 * Binary floating-point division would render {@code 8.530000000000001} on a page presenting
 * itself as an official statement of marks, which is the worst defect this application could
 * carry. The class is stateless and therefore safe to share across requests.
 */
@Component
public class GradeCalculator {

    /** Recorded on every document so a saved card names the scheme it was issued under. */
    public static final String GRADING_SCHEME = "VIT-PUNE-10-POINT";

    /** Four subjects out of 100 each. Also the denominator of the percentage. */
    public static final int TOTAL_MAX_MARKS = 400;

    /** Applied when a client leaves the per-subject credits blank. */
    public static final int DEFAULT_CREDITS = 4;

    /** One or two failed subjects is ATKT; three or more is an outright FAIL. */
    public static final int ATKT_THRESHOLD = 2;

    /** Two decimal places on every rounded figure, as printed. */
    private static final int SCALE = 2;

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    /** MSE out of 30 plus ESE out of 70. There is no weighting: the raw mark is the contribution. */
    public int subjectTotal(int mseMarks, int eseMarks) {
        return mseMarks + eseMarks;
    }

    /** The band a subject total falls in, resolved highest band first by the enum itself. */
    public Grade gradeFor(int total) {
        return Grade.fromTotal(total);
    }

    /**
     * Credit-weighted average grade point. The weighted form is used even though the four
     * subjects currently carry equal credits — it is the general formula, and a future
     * per-subject credit change must not silently alter the meaning of the number.
     */
    public double sgpa(int totalGradePoints, int totalCredits) {
        if (totalCredits <= 0) {
            // Unreachable while validation guarantees four subjects of 1-6 credits, but a
            // divide-by-zero here would take down the whole request for a display value.
            return 0.0d;
        }
        return divide(BigDecimal.valueOf(totalGradePoints), BigDecimal.valueOf(totalCredits));
    }

    /** Aggregate marks as a percentage of the fixed 400-mark semester total. */
    public double percentage(int totalMarksObtained) {
        return divide(BigDecimal.valueOf(totalMarksObtained).multiply(HUNDRED),
                BigDecimal.valueOf(TOTAL_MAX_MARKS));
    }

    /** Overall outcome from the number of subjects graded FF: 0 PASS, 1-2 ATKT, 3 or more FAIL. */
    public ResultStatus resultStatusFor(int subjectsFailed) {
        if (subjectsFailed <= 0) {
            return ResultStatus.PASS;
        }
        return subjectsFailed <= ATKT_THRESHOLD ? ResultStatus.ATKT : ResultStatus.FAIL;
    }

    /**
     * Fills every derived field on the document and on each of its subjects from the raw
     * {@code mseMarks}, {@code eseMarks} and {@code credits}, discarding whatever was there
     * before. Called immediately before every {@code save()}, on create and on update alike,
     * which is what makes a stored aggregate incapable of drifting from its inputs.
     *
     * @param result the document to complete; mutated in place
     * @throws IllegalArgumentException if a subject row is missing a mark, which would otherwise
     *                                  be silently recorded as a zero the student never scored
     */
    public void apply(StudentResult result) {
        Objects.requireNonNull(result, "result must not be null");
        List<SubjectResult> subjects = result.getSubjects();
        if (subjects == null || subjects.isEmpty()) {
            throw new IllegalArgumentException("Exactly four subjects are required.");
        }

        int totalMarksObtained = 0;
        int totalCredits = 0;
        int totalGradePoints = 0;
        int subjectsPassed = 0;
        int subjectsFailed = 0;

        for (SubjectResult subject : subjects) {
            if (subject == null) {
                throw new IllegalArgumentException("Exactly four subjects are required.");
            }
            if (subject.getMseMarks() == null) {
                throw new IllegalArgumentException("MSE marks are required.");
            }
            if (subject.getEseMarks() == null) {
                throw new IllegalArgumentException("ESE marks are required.");
            }

            int credits = subject.getCredits() == null ? DEFAULT_CREDITS : subject.getCredits();
            int total = subjectTotal(subject.getMseMarks(), subject.getEseMarks());
            Grade grade = gradeFor(total);
            int gradePointsEarned = credits * grade.getPoints();

            subject.setCredits(credits);
            subject.setTotalMarks(total);
            subject.setGrade(grade);
            subject.setGradePoint(grade.getPoints());
            subject.setGradePointsEarned(gradePointsEarned);
            subject.setStatus(grade.isFail() ? SubjectStatus.FAIL : SubjectStatus.PASS);

            totalMarksObtained += total;
            totalCredits += credits;
            totalGradePoints += gradePointsEarned;
            if (grade.isFail()) {
                subjectsFailed++;
            } else {
                subjectsPassed++;
            }
        }

        result.setTotalMarksObtained(totalMarksObtained);
        result.setMaxMarks(TOTAL_MAX_MARKS);
        result.setPercentage(percentage(totalMarksObtained));
        result.setTotalCredits(totalCredits);
        result.setTotalGradePoints(totalGradePoints);
        result.setSgpa(sgpa(totalGradePoints, totalCredits));
        result.setSubjectsPassed(subjectsPassed);
        result.setSubjectsFailed(subjectsFailed);
        result.setResultStatus(resultStatusFor(subjectsFailed));
        result.setGradingScheme(GRADING_SCHEME);
    }

    /**
     * Rounds at the point of division rather than afterwards: the two-argument
     * {@code BigDecimal.divide} throws {@code ArithmeticException} on a non-terminating quotient,
     * so {@code divide(...).setScale(2, HALF_UP)} would work for 136/16 and blow up on 25/3.
     */
    private static double divide(BigDecimal dividend, BigDecimal divisor) {
        return dividend.divide(divisor, SCALE, RoundingMode.HALF_UP).doubleValue();
    }
}
