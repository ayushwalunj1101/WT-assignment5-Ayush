package com.vit.results.domain;

/**
 * Overall semester outcome, decided by how many of the four subjects carry grade FF:
 * none is PASS, one or two is ATKT (Allowed To Keep Term), three or four is FAIL.
 * The SGPA is computed and printed in all three cases.
 */
public enum ResultStatus {
    PASS,
    ATKT,
    FAIL
}
