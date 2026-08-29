package com.vit.results.dto;

import java.util.List;

/**
 * A flat page envelope.
 *
 * <p>Spring's own {@code Page} serialises an unstable, deeply nested shape (and warns about it
 * since Boot 3.3), so the register's contract is this hand-rolled record instead. {@code sort} and
 * {@code order} echo the validated parameters back so the table can render its own header state
 * without re-parsing the query string.
 *
 * @param <T> the element type of {@code content}
 */
public record PagedResponse<T>(
        List<T> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean first,
        boolean last,
        String sort,
        String order
) {
    /** An empty result set is a 200 with an empty page, never a 404. */
    public PagedResponse {
        content = (content == null) ? List.of() : List.copyOf(content);
    }
}
