package com.vit.results.domain;

/**
 * One subject row of a grade sheet, stored as an embedded sub-document inside
 * {@link StudentResult}.
 *
 * <p>Only {@code code}, {@code name}, {@code credits}, {@code mseMarks} and {@code eseMarks}
 * come from the client. Everything else is derived and written by
 * {@code com.vit.results.service.GradeCalculator} immediately before every save, so the
 * accessors here are deliberately plain: no getter computes anything.
 */
public class SubjectResult {

    private String code;
    private String name;
    private Integer credits;
    private Integer mseMarks;
    private Integer eseMarks;
    private Integer totalMarks;
    private Grade grade;
    private Integer gradePoint;
    private Integer gradePointsEarned;
    private SubjectStatus status;

    /** Required by the Spring Data mapping layer. */
    protected SubjectResult() {
    }

    /**
     * Creates a subject row from the raw, client-supplied inputs. The derived fields
     * (total, grade, grade point, points earned, status) stay null until the grade
     * calculator fills them in.
     */
    public SubjectResult(String code, String name, Integer credits, Integer mseMarks, Integer eseMarks) {
        this.code = code;
        this.name = name;
        this.credits = credits;
        this.mseMarks = mseMarks;
        this.eseMarks = eseMarks;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public Integer getCredits() {
        return credits;
    }

    public void setCredits(Integer credits) {
        this.credits = credits;
    }

    public Integer getMseMarks() {
        return mseMarks;
    }

    public void setMseMarks(Integer mseMarks) {
        this.mseMarks = mseMarks;
    }

    public Integer getEseMarks() {
        return eseMarks;
    }

    public void setEseMarks(Integer eseMarks) {
        this.eseMarks = eseMarks;
    }

    public Integer getTotalMarks() {
        return totalMarks;
    }

    public void setTotalMarks(Integer totalMarks) {
        this.totalMarks = totalMarks;
    }

    public Grade getGrade() {
        return grade;
    }

    public void setGrade(Grade grade) {
        this.grade = grade;
    }

    public Integer getGradePoint() {
        return gradePoint;
    }

    public void setGradePoint(Integer gradePoint) {
        this.gradePoint = gradePoint;
    }

    public Integer getGradePointsEarned() {
        return gradePointsEarned;
    }

    public void setGradePointsEarned(Integer gradePointsEarned) {
        this.gradePointsEarned = gradePointsEarned;
    }

    public SubjectStatus getStatus() {
        return status;
    }

    public void setStatus(SubjectStatus status) {
        this.status = status;
    }
}
