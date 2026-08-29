package com.vit.results.repository;

import static org.springframework.data.mongodb.core.query.Criteria.where;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;

import com.vit.results.domain.ResultStatus;
import com.vit.results.domain.StudentResult;

/**
 * {@link ResultSearchRepository} implementation.
 *
 * <p>The class name is load-bearing: Spring Data discovers a custom fragment by the
 * fragment interface's name plus the {@code Impl} postfix, so renaming this class makes
 * {@code ResultRepository} fail to start with "No property 'search' found".
 */
public class ResultSearchRepositoryImpl implements ResultSearchRepository {

    private final MongoTemplate mongoTemplate;

    public ResultSearchRepositoryImpl(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @Override
    public Page<StudentResult> search(String q, ResultStatus status, Pageable pageable) {
        List<Criteria> filters = new ArrayList<>(2);

        if (q != null && !q.isBlank()) {
            // Pattern.quote wraps the term in \Q...\E, which MongoDB's regex engine honours.
            // Without it a search for "(((" is compiled as a pattern, fails to parse and
            // surfaces as a 500 instead of an empty result set.
            String quoted = Pattern.quote(q.trim());
            filters.add(new Criteria().orOperator(
                    where("prn").regex(quoted, "i"),
                    where("studentName").regex(quoted, "i")));
        }

        if (status != null) {
            filters.add(where("resultStatus").is(status));
        }

        // Two Query objects over one shared criteria list: Query.with(Pageable) mutates the
        // instance it is called on, so the count must not be taken from the paged query.
        Query countQuery = newQuery(filters);
        Query contentQuery = newQuery(filters).with(pageable);

        List<StudentResult> content = mongoTemplate.find(contentQuery, StudentResult.class);
        long total = mongoTemplate.count(countQuery, StudentResult.class);

        return new PageImpl<>(content, pageable, total);
    }

    private static Query newQuery(List<Criteria> filters) {
        Query query = new Query();
        // Distinct top-level keys ($or from the text filter, resultStatus from the status
        // filter), so addCriteria combines them with an implicit AND without colliding.
        for (Criteria filter : filters) {
            query.addCriteria(filter);
        }
        return query;
    }
}
