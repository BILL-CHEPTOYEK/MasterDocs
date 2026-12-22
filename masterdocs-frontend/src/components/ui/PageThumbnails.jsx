import { useEffect, useRef, useState } from 'react';
import { openForRendering, renderPageToDataUrl } from '../../services/localPdf';
import Alert from './Alert';

/** Rendering every page of a 2000-page document up front would freeze the tab. */
const INITIAL_BATCH = 24;
const BATCH_STEP = 24;

/**
 * Visual page picker.
 *
 * Typing "1-3, 5, 7-9" into a text box was the worst part of the old split
 * flow — you had to open the PDF in another app to know which pages you wanted.
 * Click to toggle a page, shift-click to select a run.
 */
const PageThumbnails = ({
  file,
  selectedPages = new Set(),
  onToggle,
  overlays = {},
  selectable = true,
  emptyHint = 'Select the pages you want.',
}) => {
  const [thumbnails, setThumbnails] = useState([]);
  const [pageCount, setPageCount] = useState(0);
  const [visible, setVisible] = useState(INITIAL_BATCH);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const lastClickedRef = useRef(null);

  useEffect(() => {
    if (!file) {
      setThumbnails([]);
      setPageCount(0);
      return undefined;
    }

    let cancelled = false;
    let pdfDocument = null;
    setLoading(true);
    setError('');
    setThumbnails([]);
    setVisible(INITIAL_BATCH);

    (async () => {
      try {
        pdfDocument = await openForRendering(file);
        if (cancelled) return;
        setPageCount(pdfDocument.numPages);

        const limit = Math.min(pdfDocument.numPages, visible);
        for (let pageNumber = 1; pageNumber <= limit; pageNumber += 1) {
          const dataUrl = await renderPageToDataUrl(pdfDocument, pageNumber, 0.35);
          if (cancelled) return;
          setThumbnails((previous) => [...previous, { pageNumber, dataUrl }]);
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      // Releases the pdf.js worker's copy of the document.
      pdfDocument?.destroy?.();
    };
    // `visible` is intentionally excluded: growing the batch is handled by the
    // separate effect below so we never re-render pages already on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  // Renders additional pages when the user asks for more.
  useEffect(() => {
    if (!file || thumbnails.length === 0 || thumbnails.length >= Math.min(pageCount, visible)) {
      return undefined;
    }

    let cancelled = false;
    let pdfDocument = null;

    (async () => {
      setLoading(true);
      try {
        pdfDocument = await openForRendering(file);
        const limit = Math.min(pageCount, visible);
        for (let pageNumber = thumbnails.length + 1; pageNumber <= limit; pageNumber += 1) {
          const dataUrl = await renderPageToDataUrl(pdfDocument, pageNumber, 0.35);
          if (cancelled) return;
          setThumbnails((previous) => [...previous, { pageNumber, dataUrl }]);
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      pdfDocument?.destroy?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const handleActivate = (pageNumber, shiftKey) => {
    if (!selectable) return;
    onToggle?.(pageNumber, shiftKey, lastClickedRef.current);
    lastClickedRef.current = pageNumber;
  };

  if (!file) return null;

  return (
    <div className="space-y-3">
      {error && <Alert tone="error">{error}</Alert>}

      {selectable && (
        <p className="text-xs text-gray-600">
          {emptyHint} Shift-click to select a range.
        </p>
      )}

      <ul className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
        {thumbnails.map(({ pageNumber, dataUrl }) => {
          const isSelected = selectedPages.has(pageNumber);
          const overlay = overlays[pageNumber] ?? {};

          return (
            <li key={pageNumber}>
              <button
                type="button"
                onClick={(event) => handleActivate(pageNumber, event.shiftKey)}
                aria-pressed={selectable ? isSelected : undefined}
                aria-label={`Page ${pageNumber}${isSelected ? ', selected' : ''}`}
                disabled={!selectable}
                className={`w-full border rounded-sm overflow-hidden bg-white transition-all focus:outline-none focus:ring-2 focus:ring-red-700 ${
                  isSelected
                    ? 'border-red-700 ring-2 ring-red-700'
                    : 'border-gray-300 hover:border-red-400'
                } ${overlay.removed ? 'opacity-30' : ''} ${
                  selectable ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                <img
                  src={dataUrl}
                  alt=""
                  className="w-full h-auto block"
                  style={
                    overlay.rotation
                      ? { transform: `rotate(${overlay.rotation}deg)` }
                      : undefined
                  }
                />
                <span className="block text-xs text-center py-1 text-gray-700 bg-gray-50 border-t border-gray-200">
                  {overlay.removed ? <s>{pageNumber}</s> : pageNumber}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {loading && <p className="text-xs text-gray-500">Rendering previews…</p>}

      {pageCount > thumbnails.length && !loading && (
        <button
          type="button"
          onClick={() => setVisible((current) => current + BATCH_STEP)}
          className="text-sm text-red-700 hover:text-red-800 font-medium"
        >
          Show more pages ({thumbnails.length} of {pageCount})
        </button>
      )}
    </div>
  );
};

export default PageThumbnails;
