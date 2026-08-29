package com.vit.results.config;

import com.vit.results.domain.StudentResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.config.EnableMongoAuditing;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;

/**
 * MongoDB configuration.
 *
 * <p>{@code @EnableMongoAuditing} is what makes {@code @CreatedDate} and {@code @LastModifiedDate}
 * on {@link StudentResult} actually fire — the annotations compile and do nothing without it, and
 * both audit instants would stay null forever.
 */
@Configuration
@EnableMongoAuditing
public class MongoConfig {

    private static final Logger log = LoggerFactory.getLogger(MongoConfig.class);

    /**
     * Guarantees the unique index behind the PRN uniqueness rule.
     *
     * <p>{@code spring.data.mongodb.auto-index-creation=true} already asks Spring Data to build
     * the {@code @Indexed} declarations, but that property is off by default in Spring Data
     * MongoDB 3.0+ and is easy to lose in an edit; the service's own duplicate check is a
     * read-then-write and therefore racy. This runner makes the constraint explicit and logs it,
     * so a demo can point at one line of output as proof the database enforces it.
     *
     * <p>Excluded from the {@code test} profile so the context-load test needs no live mongod.
     */
    @Bean
    @Profile("!test")
    ApplicationRunner ensureIndexes(MongoTemplate mongoTemplate) {
        return args -> {
            try {
                String indexName = mongoTemplate.indexOps(StudentResult.class)
                        .ensureIndex(new Index().on("prn", Sort.Direction.ASC).unique().named("uk_prn"));
                log.info("MongoDB unique index '{}' is in place on results.prn", indexName);
            } catch (RuntimeException ex) {
                // Startup deliberately fails here: an un-buildable unique index means the
                // collection already holds duplicate PRNs, and running on without it would let
                // more through. The remedy is in the message because the driver's own error is
                // an unreadable wall of E11000 detail.
                log.error("Could not build the unique index 'uk_prn' on results.prn. The collection "
                        + "most likely already contains duplicate PRN values. Reset it with "
                        + "\"use vit_results\" then \"db.results.drop()\" and start again.", ex);
                throw ex;
            }
        };
    }
}
