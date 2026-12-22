import { useCallback, useMemo, useState } from 'react';
import { formatPageList } from '../lib/pageRanges';

/**
 * Selection state for the thumbnail picker, including shift-click ranges.
 *
 * Shared by Split and Organize so both behave the same way.
 */
export default function usePageSelection(pageCount) {
  const [selected, setSelected] = useState(() => new Set());

  const toggle = useCallback((pageNumber, shiftKey, anchor) => {
    setSelected((previous) => {
      const next = new Set(previous);

      if (shiftKey && anchor) {
        const start = Math.min(anchor, pageNumber);
        const end = Math.max(anchor, pageNumber);
        // Shift-click extends rather than toggles, matching file managers.
        for (let page = start; page <= end; page += 1) next.add(page);
        return next;
      }

      if (next.has(pageNumber)) {
        next.delete(pageNumber);
      } else {
        next.add(pageNumber);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback(() => {
    setSelected(new Set(Array.from({ length: pageCount }, (_, i) => i + 1)));
  }, [pageCount]);

  const clear = useCallback(() => setSelected(new Set()), []);

  const invert = useCallback(() => {
    setSelected((previous) => {
      const next = new Set();
      for (let page = 1; page <= pageCount; page += 1) {
        if (!previous.has(page)) next.add(page);
      }
      return next;
    });
  }, [pageCount]);

  const ordered = useMemo(() => [...selected].sort((a, b) => a - b), [selected]);
  const expression = useMemo(() => formatPageList(ordered), [ordered]);

  return {
    selected,
    ordered,
    expression,
    count: selected.size,
    toggle,
    selectAll,
    clear,
    invert,
    setSelected,
  };
}
