import { useCallback, useEffect, useRef, useState } from 'react';
import { download } from '../services/download';

/**
 * Busy/error/progress/result state for one tool operation.
 *
 * Every tool page repeated this by hand, and each one forgot something
 * different — most notably that a component can unmount mid-request, which then
 * sets state on a dead component.
 */
export default function useToolRun() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [progress, setProgress] = useState(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const reset = useCallback(() => {
    setError('');
    setResult(null);
    setProgress(null);
  }, []);

  /**
   * @param {(helpers: {onStep: (ratio: number) => void}) => Promise<object>} operation
   *   must resolve to a {blob, filename} result
   */
  const run = useCallback(async (operation, { autoDownload = true } = {}) => {
    setBusy(true);
    setError('');
    setResult(null);
    setProgress(null);

    try {
      const onStep = (ratio) => {
        if (mountedRef.current) setProgress({ phase: 'process', ratio });
      };
      const onProgress = ({ phase, ratio }) => {
        if (mountedRef.current) setProgress({ phase, ratio });
      };

      const outcome = await operation({ onStep, onProgress });

      if (!mountedRef.current) return null;
      if (outcome?.blob && autoDownload) {
        download(outcome.blob, outcome.filename);
      }
      setResult(outcome ?? null);
      return outcome;
    } catch (e) {
      if (mountedRef.current) setError(e.message || 'Something went wrong.');
      return null;
    } finally {
      if (mountedRef.current) {
        setBusy(false);
        setProgress(null);
      }
    }
  }, []);

  return { run, busy, error, setError, result, progress, reset };
}
