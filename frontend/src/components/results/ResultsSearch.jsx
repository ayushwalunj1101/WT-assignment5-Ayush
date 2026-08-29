import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import Field from '../common/Field.jsx';
import useDebouncedValue from '../../hooks/useDebouncedValue.js';
import {
  SEARCH_DEBOUNCE_MS,
  SEARCH_MAX_LENGTH,
  STATUS_FILTER_OPTIONS,
} from '../../lib/constants.js';

/**
 * Search and status filter for the register.
 *
 * Both controls write into the query string rather than into a parent state, so the view
 * is bookmarkable, the back button undoes a search, and the page can read exactly one
 * source of truth. The text is debounced 300ms: one request per pause instead of one per
 * keystroke, matching what the server would otherwise be asked to do sixty times a
 * minute. The typed value stays in local state so the input never lags behind the
 * keyboard while the URL catches up.
 */
export function ResultsSearch({ id = 'results-search' }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';
  const urlStatus = searchParams.get('status') ?? '';

  const [text, setText] = useState(urlQuery);
  const debouncedText = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);

  // The last value this component put in the URL. Comparing against it distinguishes
  // "the user typed" from "the URL changed underneath us" - a back button, or a page
  // clearing its filters - without a render loop between the two.
  const appliedRef = useRef(urlQuery);

  useEffect(() => {
    const value = debouncedText.trim();
    if (value === appliedRef.current) {
      return;
    }
    appliedRef.current = value;

    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) {
          next.set('q', value);
        } else {
          next.delete('q');
        }
        // A new query means a new result set; page 3 of the previous one is meaningless.
        next.delete('page');
        return next;
      },
      // Replace, or every keystroke pause would become its own history entry.
      { replace: true },
    );
    // Only the settled text may trigger a write. Including searchParams here would make
    // the effect fire on every URL change and fight the sync below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedText]);

  useEffect(() => {
    if (urlQuery !== appliedRef.current) {
      appliedRef.current = urlQuery;
      setText(urlQuery);
    }
  }, [urlQuery]);

  const handleStatusChange = (event) => {
    const value = event.target.value;
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) {
        next.set('status', value);
      } else {
        next.delete('status');
      }
      next.delete('page');
      return next;
    });
  };

  return (
    <form
      className="results-search"
      role="search"
      aria-label="Search the results register"
      onSubmit={(event) => event.preventDefault()}
    >
      <Field
        name="q"
        id={`${id}-q`}
        label="Search"
        hint="By PRN or student name. Results update as you type."
      >
        {(control) => (
          <input
            {...control}
            type="search"
            className="input"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={SEARCH_MAX_LENGTH}
            autoComplete="off"
            placeholder="122B1F0034"
          />
        )}
      </Field>

      <Field name="status" id={`${id}-status`} label="Result">
        {(control) => (
          <select {...control} className="select" value={urlStatus} onChange={handleStatusChange}>
            {STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option.value || 'all'} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
      </Field>
    </form>
  );
}

export default ResultsSearch;
