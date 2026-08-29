package com.vit.results.controller;

import java.util.Arrays;
import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.vit.results.domain.Grade;
import com.vit.results.dto.GradeBandResponse;
import com.vit.results.dto.GradeScaleResponse;

/**
 * Reference data the frontend needs before it can render a form or a legend.
 *
 * <p>The eight bands are built from {@link Grade#values()}, never restated as literals: the
 * grade table exists once, in the enum, and this endpoint is a projection of it. Editing a
 * band therefore changes the calculator, the legend and the input limits together, and the
 * three can never drift apart.
 *
 * <p>The payload is immutable and identical on every call, so it is assembled once at class
 * initialisation rather than on each request.
 */
@RestController
@RequestMapping("/api/meta")
public class MetaController {

    private static final String GRADING_SCHEME = "VIT-PUNE-10-POINT";
    private static final String INSTITUTE = "Vishwakarma Institute of Technology, Pune";

    /**
     * Printed verbatim on the grade card and in the README. The distinction it draws is the
     * honest one: the grade points and the 40% floor are the institute's, the marks-to-grade
     * boundaries are this application's.
     */
    private static final String NOTE =
            "Absolute grading table adopted for this application. VIT Pune publishes the grade "
            + "points and the 40% pass floor; it does not publish marks-to-grade band boundaries.";

    private static final int SUBJECT_COUNT = 4;
    private static final int MSE_MAX_MARKS = 30;
    private static final int ESE_MAX_MARKS = 70;
    private static final int DEFAULT_CREDITS = 4;
    private static final int MIN_CREDITS = 1;
    private static final int MAX_CREDITS = 6;

    /** Up to two FF subjects is ATKT; a third makes the semester a FAIL. */
    private static final int ATKT_THRESHOLD = 2;

    // Read off the scale itself rather than typed again: the top band's ceiling is the subject
    // maximum, and the floor of DD - the lowest band that is not FF - is the pass mark. The
    // invariant "passed == grade != FF" is what keeps these two definitions honest.
    private static final int SUBJECT_MAX_MARKS = Grade.AA.getMaxTotal();
    private static final int SUBJECT_PASS_MARK = Grade.DD.getMinTotal();

    private static final int TOTAL_MAX_MARKS = SUBJECT_COUNT * SUBJECT_MAX_MARKS;
    private static final int SEMESTER_CREDITS = SUBJECT_COUNT * DEFAULT_CREDITS;

    private static final GradeScaleResponse GRADE_SCALE = buildGradeScale();

    /** 9. The grading scheme, its limits and the eight bands. */
    @GetMapping("/grade-scale")
    public GradeScaleResponse gradeScale() {
        return GRADE_SCALE;
    }

    private static GradeScaleResponse buildGradeScale() {
        // Grade constants are declared highest band first, which is exactly the order the
        // legend and the contract print: AA, AB, BB, BC, CC, CD, DD, FF.
        List<GradeBandResponse> bands = Arrays.stream(Grade.values())
                .map(grade -> new GradeBandResponse(
                        grade.name(),
                        grade.getMinTotal(),
                        grade.getMaxTotal(),
                        grade.getPoints(),
                        grade.getDescription()))
                .toList();

        return new GradeScaleResponse(
                GRADING_SCHEME,
                INSTITUTE,
                SUBJECT_COUNT,
                MSE_MAX_MARKS,
                ESE_MAX_MARKS,
                SUBJECT_MAX_MARKS,
                TOTAL_MAX_MARKS,
                SUBJECT_PASS_MARK,
                DEFAULT_CREDITS,
                MIN_CREDITS,
                MAX_CREDITS,
                SEMESTER_CREDITS,
                ATKT_THRESHOLD,
                NOTE,
                bands);
    }
}
