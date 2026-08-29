package com.vit.results.domain;

/**
 * The VIT Pune ten-point absolute grading scale.
 *
 * <p>Grade points (AA=10 ... FF=0) and the 40% pass floor are sourced from VIT Pune's
 * SGPA/CGPA calculation rules. The marks-to-grade band boundaries are adopted for this
 * application; VIT Pune does not publish a band table.
 *
 * <p>Constants are declared high to low on purpose: {@link #fromTotal(int)} returns the
 * first band whose lower bound the total reaches, so overlapping tests are impossible and
 * a narrow band such as BC (65-69) can never be swallowed by the wider CC (60-64).
 */
public enum Grade {

    AA(90, 100, 10, "Outstanding"),
    AB(80, 89, 9, "Excellent"),
    BB(70, 79, 8, "Very Good"),
    BC(65, 69, 7, "Good"),
    CC(60, 64, 6, "Above Average"),
    CD(50, 59, 5, "Average"),
    DD(40, 49, 4, "Pass"),
    FF(0, 39, 0, "Fail");

    private final int minTotal;
    private final int maxTotal;
    private final int points;
    private final String description;

    Grade(int minTotal, int maxTotal, int points, String description) {
        this.minTotal = minTotal;
        this.maxTotal = maxTotal;
        this.points = points;
        this.description = description;
    }

    /**
     * Resolves the grade for a subject total out of 100 by walking the constants in
     * declaration order (highest band first) and returning the first match.
     *
     * @param total subject total marks, 0 to 100
     * @return the matching grade
     * @throws IllegalArgumentException if the total is negative
     */
    public static Grade fromTotal(int total) {
        for (Grade grade : values()) {
            if (total >= grade.minTotal) {
                return grade;
            }
        }
        throw new IllegalArgumentException("Total marks must not be negative: " + total);
    }

    /** A subject is failed exactly when its grade is FF, i.e. when its total is below 40. */
    public boolean isFail() {
        return this == FF;
    }

    public int getMinTotal() {
        return minTotal;
    }

    public int getMaxTotal() {
        return maxTotal;
    }

    public int getPoints() {
        return points;
    }

    public String getDescription() {
        return description;
    }
}
