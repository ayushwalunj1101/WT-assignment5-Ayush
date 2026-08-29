package com.vit.results.service;

import com.vit.results.domain.Grade;
import com.vit.results.domain.ResultStatus;
import com.vit.results.domain.StudentResult;
import com.vit.results.domain.SubjectResult;
import com.vit.results.dto.GradeCountResponse;
import com.vit.results.dto.StatisticsResponse;
import com.vit.results.dto.SubjectAverageResponse;
import com.vit.results.dto.TopperResponse;
import com.vit.results.repository.ResultRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.stereotype.Service;

/**
 * Builds the dashboard payload from the stored documents.
 *
 * <p>This service reads <strong>only stored fields</strong>. It never re-derives a grade, a total
 * or an SGPA, and it deliberately does not depend on {@link GradeCalculator}: the dashboard has to
 * report what was actually issued to students, so if a stored value were ever wrong the dashboard
 * must show it rather than quietly paper over it with a fresh calculation. The rounding it does
 * perform is its own - class averages are not part of any grade sheet - but it uses the same
 * {@link BigDecimal} scale 2, {@link RoundingMode#HALF_UP} rule as the grading path so no two
 * numbers in the application are rounded differently.
 *
 * <p>An empty collection is a valid answer, not an error: every figure comes back zero, the
 * topper is null and the grade distribution still carries all eight bars.
 */
@Service
public class StatisticsService {

    private static final int SCALE = 2;
    private static final double ZERO_AVERAGE = 0.0d;
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    /**
     * Highest SGPA first, then the higher aggregate marks, then the PRN ascending. The final key
     * is unique, so the topper is deterministic even when two students match on both figures.
     */
    private static final Comparator<StudentResult> TOPPER_ORDER =
            Comparator.<StudentResult>comparingDouble(StatisticsService::sgpaOf).reversed()
                    .thenComparing(Comparator.<StudentResult>comparingInt(StatisticsService::marksOf).reversed())
                    .thenComparing(StatisticsService::prnOf);

    private final ResultRepository repository;

    public StatisticsService(ResultRepository repository) {
        this.repository = repository;
    }

    /** Aggregates the whole collection in one pass. */
    public StatisticsResponse getStatistics() {
        List<StudentResult> results = repository.findAll();

        // Seeded from Grade.values(), which is declared AA to FF, so the eight bars are always
        // present and always in the same order - the chart axis must not shift between refreshes.
        Map<Grade, Integer> gradeCounts = new EnumMap<>(Grade.class);
        for (Grade grade : Grade.values()) {
            gradeCounts.put(grade, 0);
        }
        // A TreeMap gives the contract's "grouped by code ascending" for free.
        Map<String, SubjectAccumulator> bySubject = new TreeMap<>();

        int passCount = 0;
        int atktCount = 0;
        int failCount = 0;
        long marksTotal = 0L;
        BigDecimal percentageTotal = BigDecimal.ZERO;
        BigDecimal sgpaTotal = BigDecimal.ZERO;
        Double highestSgpa = null;
        Double lowestSgpa = null;

        for (StudentResult result : results) {
            ResultStatus status = result.getResultStatus();
            if (status == ResultStatus.PASS) {
                passCount++;
            } else if (status == ResultStatus.ATKT) {
                atktCount++;
            } else if (status == ResultStatus.FAIL) {
                failCount++;
            }

            double sgpa = sgpaOf(result);
            marksTotal += marksOf(result);
            percentageTotal = percentageTotal.add(BigDecimal.valueOf(percentageOf(result)));
            sgpaTotal = sgpaTotal.add(BigDecimal.valueOf(sgpa));
            if (highestSgpa == null || sgpa > highestSgpa) {
                highestSgpa = sgpa;
            }
            if (lowestSgpa == null || sgpa < lowestSgpa) {
                lowestSgpa = sgpa;
            }

            List<SubjectResult> subjects = result.getSubjects();
            if (subjects != null) {
                for (SubjectResult subject : subjects) {
                    if (subject == null) {
                        continue;
                    }
                    Grade grade = subject.getGrade();
                    if (grade != null) {
                        gradeCounts.merge(grade, 1, Integer::sum);
                    }
                    String code = subject.getCode() == null ? "" : subject.getCode();
                    bySubject.computeIfAbsent(code, key -> new SubjectAccumulator()).add(subject);
                }
            }
        }

        int totalStudents = results.size();
        List<GradeCountResponse> gradeDistribution = new ArrayList<>(Grade.values().length);
        for (Grade grade : Grade.values()) {
            gradeDistribution.add(
                    new GradeCountResponse(grade.name(), grade.getPoints(), gradeCounts.get(grade)));
        }

        List<SubjectAverageResponse> subjectAverages = new ArrayList<>(bySubject.size());
        for (Map.Entry<String, SubjectAccumulator> entry : bySubject.entrySet()) {
            subjectAverages.add(entry.getValue().toResponse(entry.getKey()));
        }

        return new StatisticsResponse(
                totalStudents,
                passCount,
                atktCount,
                failCount,
                // "Pass percentage" counts outright passes only; ATKT is not a pass.
                divide(BigDecimal.valueOf(passCount).multiply(HUNDRED), totalStudents),
                divide(BigDecimal.valueOf(marksTotal), totalStudents),
                divide(percentageTotal, totalStudents),
                divide(sgpaTotal, totalStudents),
                highestSgpa == null ? ZERO_AVERAGE : highestSgpa,
                lowestSgpa == null ? ZERO_AVERAGE : lowestSgpa,
                results.stream().min(TOPPER_ORDER).map(StatisticsService::toTopper).orElse(null),
                gradeDistribution,
                subjectAverages,
                Instant.now().truncatedTo(ChronoUnit.MILLIS));
    }

    /** Running totals for one subject code across the whole cohort. */
    private static final class SubjectAccumulator {

        private String name;
        private int studentCount;
        private long mseTotal;
        private long eseTotal;
        private long marksTotal;
        private int passCount;
        private int failCount;

        void add(SubjectResult subject) {
            if (name == null && subject.getName() != null) {
                // Two documents could spell the same code differently; the first spelling wins so
                // the label is at least stable between refreshes.
                name = subject.getName();
            }
            studentCount++;
            mseTotal += orZero(subject.getMseMarks());
            eseTotal += orZero(subject.getEseMarks());
            marksTotal += orZero(subject.getTotalMarks());
            Grade grade = subject.getGrade();
            if (grade != null && grade.isFail()) {
                failCount++;
            } else {
                passCount++;
            }
        }

        SubjectAverageResponse toResponse(String code) {
            return new SubjectAverageResponse(
                    code,
                    name,
                    studentCount,
                    divide(BigDecimal.valueOf(mseTotal), studentCount),
                    divide(BigDecimal.valueOf(eseTotal), studentCount),
                    divide(BigDecimal.valueOf(marksTotal), studentCount),
                    passCount,
                    failCount);
        }
    }

    private static TopperResponse toTopper(StudentResult result) {
        return new TopperResponse(
                result.getId(),
                result.getPrn(),
                result.getStudentName(),
                result.getSgpa(),
                result.getPercentage(),
                result.getTotalMarksObtained());
    }

    /**
     * Averages at scale 2, HALF_UP, with an empty cohort answering 0.00 rather than throwing.
     * Rounding is applied by the division itself: the two-argument {@code BigDecimal.divide}
     * throws on a non-terminating quotient, which an average of three students easily produces.
     */
    private static double divide(BigDecimal total, int count) {
        if (count <= 0) {
            return ZERO_AVERAGE;
        }
        return total.divide(BigDecimal.valueOf(count), SCALE, RoundingMode.HALF_UP).doubleValue();
    }

    private static double sgpaOf(StudentResult result) {
        return result.getSgpa() == null ? ZERO_AVERAGE : result.getSgpa();
    }

    private static double percentageOf(StudentResult result) {
        return result.getPercentage() == null ? ZERO_AVERAGE : result.getPercentage();
    }

    private static int marksOf(StudentResult result) {
        return orZero(result.getTotalMarksObtained());
    }

    private static String prnOf(StudentResult result) {
        return result.getPrn() == null ? "" : result.getPrn();
    }

    private static int orZero(Integer value) {
        return value == null ? 0 : value;
    }
}
