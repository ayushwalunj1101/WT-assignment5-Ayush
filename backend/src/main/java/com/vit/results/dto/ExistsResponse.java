package com.vit.results.dto;

/**
 * Payload of the duplicate-PRN check, {@code GET /api/results/prn/{prn}/exists}.
 *
 * <p>Always 200, whichever way the answer falls — "this PRN is free" is a successful lookup,
 * not a missing resource. {@code prn} echoes the normalised (trimmed, uppercased) value the
 * server actually queried with.
 */
public record ExistsResponse(
        String prn,
        boolean exists
) {
}
