import { Link } from 'react-router-dom';

import AsyncBoundary from '../components/common/AsyncBoundary.jsx';
import Callout from '../components/common/Callout.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import StatCard from '../components/common/StatCard.jsx';
import GradeDistributionBars from '../components/results/GradeDistributionBars.jsx';
import ResultsTable from '../components/results/ResultsTable.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import useResults from '../hooks/useResults.js';
import useStatistics from '../hooks/useStatistics.js';
import { APP_NAME, INSTITUTE, RECENT_RESULTS_COUNT } from '../lib/constants.js';
import {
  EM_DASH,
  formatDecimal,
  formatInteger,
  formatMarks,
  formatPercentage,
  formatSgpa,
  plural,
} from '../lib/format.js';
import { TOTAL_MAX } from '../lib/grading.js';

/** Separator between the three facts on a stat tile's context line. */
const DOT = '·';

/**
 * The portal landing screen: what the class as a whole looks like, then the
 * last few records entered.
 *
 * Two independent resources, not one. The statistics endpoint answers 200 with
 * an all-zero shape for an empty collection, so it - not the list - decides
 * whether the dashboard shows figures or the zero state, and the recent-entries
 * table only ever renders inside a collection that has something in it.
 */
export function DashboardPage() {
  useDocumentTitle(`Dashboard | ${APP_NAME}`);

  const statistics = useStatistics();
  const recent = useResults({
    sort: 'createdAt',
    order: 'desc',
    page: 0,
    size: RECENT_RESULTS_COUNT,
  });

  return (
    <>
      <PageHeader
        eyebrow={INSTITUTE.office}
        title="Examination Dashboard"
        description="Class standing for the semester on record: how many students are declared, the pass rate, the average SGPA and the subject-level spread of grades."
        actions={
          <Link className="btn btn--primary" to="/results/new">
            Enter a result
          </Link>
        }
      />

      <AsyncBoundary
        {...statistics}
        loadingLabel="Loading class statistics"
        errorTitle="Statistics unavailable"
        isEmpty={(data) => !data || data.totalStudents === 0}
        empty={
          <div className="panel">
            <EmptyState
              title="No results on record."
              description="Enter marks for four subjects to generate a grade sheet."
              action={
                <Link className="btn btn--secondary" to="/results/new">
                  Enter a result
                </Link>
              }
            />
          </div>
        }
      >
        {(stats) => {
          // The distribution counts subject grades, not students - four per
          // student - which is what makes the eight bars comparable to one
          // another and why the count is stated beside the heading.
          const gradedSubjects = stats.gradeDistribution.reduce(
            (sum, band) => sum + band.count,
            0,
          );

          return (
            <>
              <section className="section" aria-labelledby="dash-overview">
                <h2 id="dash-overview" className="visually-hidden">
                  Class overview
                </h2>
                <div className="stat-grid">
                  <StatCard
                    label="Students on record"
                    value={formatInteger(stats.totalStudents)}
                    context={`${formatInteger(stats.passCount)} pass ${DOT} ${formatInteger(stats.atktCount)} ATKT ${DOT} ${formatInteger(stats.failCount)} fail`}
                  />
                  <StatCard
                    label="Pass percentage"
                    value={formatPercentage(stats.passPercentage)}
                    context={`${formatInteger(stats.passCount)} of ${formatInteger(stats.totalStudents)} ${plural(stats.totalStudents, 'student', 'students')} cleared every subject`}
                  />
                  {/* The single accent tile the design system allows on a page. */}
                  <StatCard
                    accent
                    label="Class average SGPA"
                    value={formatSgpa(stats.classAverageSgpa)}
                    context={`${formatPercentage(stats.classAveragePercentage)} average ${DOT} ${formatDecimal(stats.classAverageMarks)} of ${formatInteger(TOTAL_MAX)} marks`}
                  />
                  <StatCard
                    label="Topper SGPA"
                    value={formatSgpa(stats.highestSgpa)}
                    context={
                      stats.topper
                        ? `${stats.topper.studentName} ${DOT} lowest ${formatSgpa(stats.lowestSgpa)}`
                        : EM_DASH
                    }
                  />
                </div>
              </section>

              <div className="section split-grid">
                <section className="panel" aria-labelledby="dash-distribution">
                  <div className="panel__head">
                    <h2 id="dash-distribution" className="panel__title">
                      Grade distribution
                    </h2>
                    <span className="eyebrow">
                      {formatInteger(gradedSubjects)} subject{' '}
                      {plural(gradedSubjects, 'grade', 'grades')}
                    </span>
                  </div>
                  <GradeDistributionBars distribution={stats.gradeDistribution} />
                </section>

                <Callout tone="info" title="Class topper">
                  {stats.topper ? (
                    <>
                      <p>
                        <Link to={`/results/${stats.topper.id}`}>
                          {stats.topper.studentName}
                        </Link>{' '}
                        <span className="num text-muted">{stats.topper.prn}</span>
                      </p>
                      <p>
                        {`SGPA ${formatSgpa(stats.topper.sgpa)} ${DOT} ${formatPercentage(stats.topper.percentage)} ${DOT} ${formatMarks(stats.topper.totalMarksObtained, TOTAL_MAX)}`}
                      </p>
                    </>
                  ) : (
                    <p>No student has been declared yet.</p>
                  )}
                </Callout>
              </div>

              <section className="section" aria-labelledby="dash-recent">
                <div className="section__head">
                  <h2 id="dash-recent" className="section__title">
                    Recent entries
                  </h2>
                  <Link to="/results">View the full register</Link>
                </div>

                <AsyncBoundary
                  {...recent}
                  loadingLabel="Loading recent entries"
                  errorTitle="Recent entries unavailable"
                  isEmpty={(data) => !data || data.content.length === 0}
                  empty={
                    <div className="panel">
                      <EmptyState
                        title="Nothing entered yet."
                        description="The most recent records appear here as they are added."
                        action={
                          <Link className="btn btn--secondary" to="/results/new">
                            Enter a result
                          </Link>
                        }
                      />
                    </div>
                  }
                >
                  {(pageOfResults) => (
                    <ResultsTable
                      compact
                      results={pageOfResults.content}
                      caption={`The ${formatInteger(pageOfResults.content.length)} most recently added ${plural(pageOfResults.content.length, 'result', 'results')}.`}
                    />
                  )}
                </AsyncBoundary>
              </section>
            </>
          );
        }}
      </AsyncBoundary>
    </>
  );
}

export default DashboardPage;
