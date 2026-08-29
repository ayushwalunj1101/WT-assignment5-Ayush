package com.vit.results.domain;

import java.time.Instant;
import java.util.List;

import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.index.IndexDirection;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

/**
 * A student's semester grade sheet: the root aggregate of the {@code results} collection.
 *
 * <p>Every aggregate value below the subject list is stored, not derived on read, so that
 * Mongo can sort and aggregate on it ({@code sgpa}, {@code percentage} and the rank list
 * would otherwise be impossible). {@code com.vit.results.service.GradeCalculator}
 * recomputes all of them from {@code mseMarks}, {@code eseMarks} and {@code credits}
 * immediately before every save, so a stored value can never drift from its inputs and
 * nothing a client sends can reach them.
 *
 * <p>The auditing annotations only populate if {@code @EnableMongoAuditing} is active;
 * {@code config.MongoConfig} carries it.
 */
@Document(collection = "results")
@CompoundIndex(name = "ix_status_sgpa", def = "{'resultStatus': 1, 'sgpa': -1}")
public class StudentResult {

    @Id
    private String id;

    @Indexed(name = "uk_prn", unique = true)
    private String prn;

    @Indexed(name = "ix_student_name")
    private String studentName;

    private String programme;
    private Integer semester;
    private String academicYear;
    private List<SubjectResult> subjects;

    private Integer totalMarksObtained;
    private Integer maxMarks;
    private Double percentage;
    private Integer totalCredits;
    private Integer totalGradePoints;

    @Indexed(name = "ix_sgpa_desc", direction = IndexDirection.DESCENDING)
    private Double sgpa;

    private ResultStatus resultStatus;
    private Integer subjectsPassed;
    private Integer subjectsFailed;

    /** Recorded per document so a saved card stays a record of the scheme it was issued under. */
    private String gradingScheme;

    @CreatedDate
    @Indexed(name = "ix_created_desc", direction = IndexDirection.DESCENDING)
    private Instant createdAt;

    @LastModifiedDate
    private Instant updatedAt;

    /** Required by the Spring Data mapping layer. */
    protected StudentResult() {
    }

    /**
     * Creates a grade sheet from the raw, client-supplied inputs. Every aggregate field
     * stays null until the grade calculator fills it in.
     */
    public StudentResult(String prn, String studentName, String programme, Integer semester,
                         String academicYear, List<SubjectResult> subjects) {
        this.prn = prn;
        this.studentName = studentName;
        this.programme = programme;
        this.semester = semester;
        this.academicYear = academicYear;
        this.subjects = subjects;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getPrn() {
        return prn;
    }

    public void setPrn(String prn) {
        this.prn = prn;
    }

    public String getStudentName() {
        return studentName;
    }

    public void setStudentName(String studentName) {
        this.studentName = studentName;
    }

    public String getProgramme() {
        return programme;
    }

    public void setProgramme(String programme) {
        this.programme = programme;
    }

    public Integer getSemester() {
        return semester;
    }

    public void setSemester(Integer semester) {
        this.semester = semester;
    }

    public String getAcademicYear() {
        return academicYear;
    }

    public void setAcademicYear(String academicYear) {
        this.academicYear = academicYear;
    }

    public List<SubjectResult> getSubjects() {
        return subjects;
    }

    public void setSubjects(List<SubjectResult> subjects) {
        this.subjects = subjects;
    }

    public Integer getTotalMarksObtained() {
        return totalMarksObtained;
    }

    public void setTotalMarksObtained(Integer totalMarksObtained) {
        this.totalMarksObtained = totalMarksObtained;
    }

    public Integer getMaxMarks() {
        return maxMarks;
    }

    public void setMaxMarks(Integer maxMarks) {
        this.maxMarks = maxMarks;
    }

    public Double getPercentage() {
        return percentage;
    }

    public void setPercentage(Double percentage) {
        this.percentage = percentage;
    }

    public Integer getTotalCredits() {
        return totalCredits;
    }

    public void setTotalCredits(Integer totalCredits) {
        this.totalCredits = totalCredits;
    }

    public Integer getTotalGradePoints() {
        return totalGradePoints;
    }

    public void setTotalGradePoints(Integer totalGradePoints) {
        this.totalGradePoints = totalGradePoints;
    }

    public Double getSgpa() {
        return sgpa;
    }

    public void setSgpa(Double sgpa) {
        this.sgpa = sgpa;
    }

    public ResultStatus getResultStatus() {
        return resultStatus;
    }

    public void setResultStatus(ResultStatus resultStatus) {
        this.resultStatus = resultStatus;
    }

    public Integer getSubjectsPassed() {
        return subjectsPassed;
    }

    public void setSubjectsPassed(Integer subjectsPassed) {
        this.subjectsPassed = subjectsPassed;
    }

    public Integer getSubjectsFailed() {
        return subjectsFailed;
    }

    public void setSubjectsFailed(Integer subjectsFailed) {
        this.subjectsFailed = subjectsFailed;
    }

    public String getGradingScheme() {
        return gradingScheme;
    }

    public void setGradingScheme(String gradingScheme) {
        this.gradingScheme = gradingScheme;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
