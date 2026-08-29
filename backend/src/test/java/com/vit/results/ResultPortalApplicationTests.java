package com.vit.results;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

/**
 * The build's smoke test: it starts the whole application context.
 *
 * <p>Nothing is asserted because the wiring is the assertion. A missing bean, a duplicate
 * {@code @ExceptionHandler} mapping, an unresolvable {@code @Value} or a controller with two
 * methods mapped to the same route all fail here rather than in front of a live audience.
 *
 * <p>The {@code test} profile keeps this offline: it disables the index-ensuring
 * {@code ApplicationRunner} (which is annotated {@code @Profile("!test")}) and switches off
 * Spring Data's automatic index creation, so no MongoDB server is needed to build the project.
 */
@SpringBootTest
@ActiveProfiles("test")
class ResultPortalApplicationTests {

    @Test
    @DisplayName("the application context starts with every bean wired")
    void contextLoads() {
    }
}
