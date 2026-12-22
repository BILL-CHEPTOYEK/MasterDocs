import { useEffect, useState } from 'react';
import ToolShell from './ui/ToolShell';
import FileDropzone from './ui/FileDropzone';
import Alert from './ui/Alert';
import SubmitButton from './ui/SubmitButton';
import ResultSummary from './ui/ResultSummary';
import ProgressBar from './ui/ProgressBar';
import PageThumbnails from './ui/PageThumbnails';
import SelectionToolbar from './ui/SelectionToolbar';
import useToolRun from '../hooks/useToolRun';
import usePageSelection from '../hooks/usePageSelection';
import { formatBytes } from '../lib/formatBytes';
import { download } from '../services/download';
import * as pdfTools from '../services/pdfTools';

/**
 * Rotate, delete and reorder pages.
 *
 * Edits are staged locally and previewed on the thumbnails, then applied in one
 * pass, so the user can see the outcome before committing to a download.
 */
const PdfOrganize = () => {
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [rotations, setRotations] = useState({});
  const [removed, setRemoved] = useState(new Set());
  const { run, busy, error, setError, result, progress, reset } = useToolRun();
  const selection = usePageSelection(pageCount);

  useEffect(() => {
    if (!file) return undefined;

    let cancelled = false;
    (async () => {
      try {
        const info = await pdfTools.inspect(file);
        if (!cancelled) setPageCount(info.pageCount);
      } catch (e) {
        if (!cancelled) {
          setError(e.message);
          setFile(null);
          setPageCount(0);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [file, setError]);

  const targets = selection.count > 0 ? selection.ordered : [];

  const rotateSelection = (delta) => {
    const pages = targets.length > 0 ? targets : Array.from({ length: pageCount }, (_, i) => i + 1);
    setRotations((previous) => {
      const next = { ...previous };
      pages.forEach((page) => {
        next[page] = (((next[page] ?? 0) + delta) % 360 + 360) % 360;
      });
      return next;
    });
  };

  const toggleRemoval = () => {
    if (targets.length === 0) {
      setError('Select the pages you want to remove first.');
      return;
    }
    setError('');
    setRemoved((previous) => {
      const next = new Set(previous);
      targets.forEach((page) => (next.has(page) ? next.delete(page) : next.add(page)));
      return next;
    });
  };

  const pendingRotations = Object.entries(rotations).filter(([, angle]) => angle !== 0);
  const hasChanges = pendingRotations.length > 0 || removed.size > 0;

  const applyChanges = () => {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }
    if (!hasChanges) {
      setError('Rotate or remove some pages first.');
      return;
    }
    if (removed.size >= pageCount) {
      setError('That would delete every page. A PDF must keep at least one.');
      return;
    }

    run(async () => {
      let working = file;

      // Rotations are grouped by angle so each distinct angle is a single pass.
      const byAngle = new Map();
      pendingRotations.forEach(([page, angle]) => {
        if (removed.has(Number(page))) return;
        const list = byAngle.get(angle) ?? [];
        list.push(Number(page));
        byAngle.set(angle, list);
      });

      for (const [angle, pages] of byAngle.entries()) {
        const step = await pdfTools.rotatePages(working, pages, Number(angle));
        working = new File([step.blob], 'working.pdf', { type: 'application/pdf' });
      }

      if (removed.size > 0) {
        const step = await pdfTools.deletePages(working, [...removed]);
        working = new File([step.blob], 'working.pdf', { type: 'application/pdf' });
      }

      return {
        blob: working,
        filename: 'organized.pdf',
        originalSize: file.size,
        resultSize: working.size,
        note: summarise(pendingRotations.length, removed.size),
        ranBy: pdfTools.RAN_IN_BROWSER,
      };
    });
  };

  const resetEdits = () => {
    setRotations({});
    setRemoved(new Set());
    selection.clear();
    reset();
  };

  const overlays = {};
  for (let page = 1; page <= pageCount; page += 1) {
    overlays[page] = { rotation: rotations[page] ?? 0, removed: removed.has(page) };
  }

  return (
    <ToolShell
      title="Organize"
      highlight="pages"
      description="Rotate, delete and reorder the pages of a PDF."
      seo={{
        title: 'Organize PDF pages — rotate, delete and reorder',
        description:
          'Rotate, remove and rearrange PDF pages with a visual page editor that runs entirely in your browser.',
        path: '/organize',
      }}
      steps={[
        'Choose a PDF to see every page as a thumbnail.',
        'Select pages, then rotate or mark them for removal.',
        'Apply the changes and download the result.',
      ]}
    >
      {!file && (
        <FileDropzone
          label="Choose a PDF file"
          hint="PDF files only · processed in your browser"
          onFiles={([incoming]) => {
            resetEdits();
            setFile(incoming);
          }}
          onReject={setError}
        />
      )}

      {error && <Alert tone="error">{error}</Alert>}
      {progress && <ProgressBar ratio={progress.ratio} label="Applying changes" />}
      <ResultSummary
        result={result}
        onDownloadAgain={() => result && download(result.blob, result.filename)}
      />

      {file && (
        <div className="bg-white border border-gray-200 rounded-sm">
          <div className="p-4 border-b border-gray-200 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
              <p className="text-xs text-gray-500">
                {formatBytes(file.size)} · {pageCount || '…'} pages
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setPageCount(0);
                resetEdits();
              }}
              className="text-sm text-gray-600 hover:text-red-700 font-medium"
            >
              Change file
            </button>
          </div>

          {pageCount > 0 && (
            <>
              <div className="p-4 border-b border-gray-200 space-y-3">
                <SelectionToolbar
                  count={selection.count}
                  total={pageCount}
                  onSelectAll={selection.selectAll}
                  onClear={selection.clear}
                  onInvert={selection.invert}
                />
                <div className="flex flex-wrap gap-2">
                  <ActionButton onClick={() => rotateSelection(-90)}>
                    Rotate left
                  </ActionButton>
                  <ActionButton onClick={() => rotateSelection(90)}>
                    Rotate right
                  </ActionButton>
                  <ActionButton onClick={toggleRemoval}>
                    {targets.some((page) => removed.has(page))
                      ? 'Restore selected'
                      : 'Remove selected'}
                  </ActionButton>
                  {hasChanges && (
                    <ActionButton onClick={resetEdits}>Reset all edits</ActionButton>
                  )}
                </div>
                <p className="text-xs text-gray-500">
                  {selection.count === 0
                    ? 'With nothing selected, rotate applies to every page.'
                    : `Actions apply to the ${selection.count} selected page${
                        selection.count === 1 ? '' : 's'
                      }.`}
                </p>
              </div>

              <div className="p-4 border-b border-gray-200">
                <PageThumbnails
                  file={file}
                  selectedPages={selection.selected}
                  onToggle={selection.toggle}
                  overlays={overlays}
                  emptyHint="Select pages to rotate or remove."
                />
              </div>
            </>
          )}

          <div className="p-4 bg-gray-50">
            <SubmitButton
              onClick={applyChanges}
              busy={busy}
              disabled={!hasChanges}
              busyLabel="Applying…"
            >
              {hasChanges
                ? `Apply changes (${describeChanges(pendingRotations.length, removed.size)})`
                : 'Apply changes'}
            </SubmitButton>
          </div>
        </div>
      )}
    </ToolShell>
  );
};

const ActionButton = ({ onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="px-3 py-1.5 text-sm font-medium border border-gray-300 rounded-sm text-gray-700 hover:border-red-400 hover:text-red-700 transition-colors"
  >
    {children}
  </button>
);

function describeChanges(rotated, deleted) {
  const parts = [];
  if (rotated > 0) parts.push(`${rotated} rotated`);
  if (deleted > 0) parts.push(`${deleted} removed`);
  return parts.join(', ');
}

function summarise(rotated, deleted) {
  const changes = describeChanges(rotated, deleted);
  return changes ? `Applied: ${changes}.` : null;
}

export default PdfOrganize;
