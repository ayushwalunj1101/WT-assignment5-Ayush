package com.vit.results.exception;

/**
 * Thrown when a PRN being written already belongs to another document — on create, or on update
 * when the corrected PRN collides with a different record.
 *
 * <p>The offending PRN is kept as a field so the handler can echo it into {@code fieldErrors} as
 * a {@code prn} rejection; the form then highlights the PRN input through the very same code path
 * it uses for a 400.
 */
public class DuplicatePrnException extends RuntimeException {

    private final String prn;

    public DuplicatePrnException(String prn) {
        // Built here, not at each throw site, so the 409 body and the echoed field error always
        // read identically.
        super("A result already exists for PRN " + prn + ".");
        this.prn = prn;
    }

    public String getPrn() {
        return prn;
    }
}
