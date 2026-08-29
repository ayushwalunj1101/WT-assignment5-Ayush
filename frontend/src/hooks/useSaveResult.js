import { useCallback, useEffect, useRef, useState } from 'react';

import { api } from '../lib/apiClient.js';

/**
 * Create/update mutation that never throws.
 *
 * `save(payload)` creates, `save(payload, id)` replaces. It always resolves to
 * `{ ok, data, error }`, so the form's submit handler reads top to bottom with no
 * try/catch wrapped around the interesting part:
 *
 *   const outcome = await save(toPayload(form.values), id);
 *   if (!outcome.ok) { form.applyServerErrors(outcome.error); return; }
 *   navigate(...)
 *
 * An abort (unmount, or a second submit superseding the first) resolves with
 * `ok: false`, `error: null` and `aborted: true` - nothing happened, so there is
 * nothing to report to the user.
 */
export function useSaveResult() {
  const [isSaving, setIsSaving] = useState(false);
  const isMountedRef = useRef(true);
  const controllerRef = useRef(null);

  useEffect(() => {
    // Reassigned on mount, not just cleared on unmount: StrictMode's double-invoke in
    // development would otherwise leave this false for the rest of the session.
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      controllerRef.current?.abort();
    };
  }, []);

  const save = useCallback(async (payload, id) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsSaving(true);

    try {
      const data = id
        ? await api.updateResult(id, payload, { signal: controller.signal })
        : await api.createResult(payload, { signal: controller.signal });
      return { ok: true, data, error: null };
    } catch (error) {
      if (error?.name === 'AbortError') {
        return { ok: false, data: null, error: null, aborted: true };
      }
      return { ok: false, data: null, error };
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        if (isMountedRef.current) {
          setIsSaving(false);
        }
      }
    }
  }, []);

  return { save, isSaving };
}

export default useSaveResult;
