package com.vit.results.domain;

/**
 * Per-subject outcome. A subject is PASS when its total reaches 40, which is the same
 * thing as its grade not being {@link Grade#FF}; there is no head-minimum on the ESE.
 */
public enum SubjectStatus {
    PASS,
    FAIL
}
