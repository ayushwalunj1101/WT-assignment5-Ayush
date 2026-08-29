package com.vit.results.repository;

import java.util.Optional;

import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.stereotype.Repository;

import com.vit.results.domain.StudentResult;

/**
 * Persistence gateway for the {@code results} collection.
 *
 * <p>Extends {@link ResultSearchRepository} so that the hand-written, criteria-based
 * search fragment is reachable through this one injected interface; Spring Data stitches
 * the derived queries below together with {@code ResultSearchRepositoryImpl} at runtime.
 */
@Repository
public interface ResultRepository extends MongoRepository<StudentResult, String>, ResultSearchRepository {

    /** Lookup for {@code GET /api/results/prn/{prn}}; the caller uppercases and trims first. */
    Optional<StudentResult> findByPrn(String prn);

    /** Pre-flight uniqueness check so a duplicate PRN yields a clean 409 rather than a driver error. */
    boolean existsByPrn(String prn);

    /**
     * Finds a document that already owns {@code prn} but is not the one being edited.
     * Used by PUT: a PRN may be corrected, but not onto another student's record.
     */
    Optional<StudentResult> findFirstByPrnAndIdNot(String prn, String id);
}
