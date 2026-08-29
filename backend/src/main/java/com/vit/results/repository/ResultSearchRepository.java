package com.vit.results.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import com.vit.results.domain.ResultStatus;
import com.vit.results.domain.StudentResult;

/**
 * Custom repository fragment for the register's filtered, sorted, paged listing.
 *
 * <p>Kept out of {@link ResultRepository}'s derived-query set because a single derived
 * method cannot express "free-text across two fields, optionally narrowed by status,
 * with either half absent" without collapsing into a combinatorial explosion of
 * {@code findByPrnContainingIgnoreCaseOrStudentName...} overloads.
 */
public interface ResultSearchRepository {

    /**
     * Searches the register.
     *
     * @param q        free-text term matched case-insensitively as a substring of either
     *                 {@code prn} or {@code studentName}; {@code null} or blank means no
     *                 text filter. Treated as a literal, never as a pattern.
     * @param status   overall result status to narrow to; {@code null} means all statuses.
     * @param pageable page number, page size and sort, already validated by the service.
     * @return the matching page, with accurate {@code totalElements} and {@code totalPages};
     *         an empty page rather than {@code null} when nothing matches.
     */
    Page<StudentResult> search(String q, ResultStatus status, Pageable pageable);
}
