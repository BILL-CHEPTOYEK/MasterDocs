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

const MODES = [
  {
    id: 'select',
    label: 'Pick pages visually',
    help: 'Click the pages you want and get them as one PDF.',
  },
  {
    id: 'ranges',
    label: 'Split by page ranges',
    help: 'Each range becomes its own PDF, delivered in a ZIP.',
  },
  {
    id: 'every-page',
    label: 'Split every page',
    help: 'One PDF per page, delivered in a ZIP.',
  },
];

const PdfSplit = () => {
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState('select');
  const [ranges, setRanges] = useState('');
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

  const chooseFile = ([incoming]) => {
    reset();
    selection.clear();
    setRanges('');
    setFile(incoming);
  };

  const clearFile = () => {
    setFile(null);
    setPageCount(0);
    selection.clear();
    reset();
  };

  const handleSplit = () => {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }

    if (mode === 'select') {
      if (selection.count === 0) {
        setError('Select at least one page.');
        return;
      }
      run(() => pdfTools.extractPages(file, selection.expression));
      return;
    }

    if (mode === 'ranges') {
      run(() => pdfTools.splitByRanges(file, ranges));
      return;
    }

    run(({ onStep }) => pdfTools.splitEveryPage(file, { onStep }));
  };

  const activeMode = MODES.find((candidate) => candidate.id === mode);

  return (
    <ToolShell
      title="Split"
      highlight="PDF"
      description="Extract pages or split a PDF into multiple documents."
      seo={{
        title: 'Split PDF — extract pages online for free',
        description:
          'Split a PDF by page ranges or pull out individual pages, right in your browser. Visual page picker, no upload required.',
        path: '/split',
      }}
      steps={[
        'Choose a PDF — page thumbnails appear immediately.',
        'Click the pages you want, or enter ranges like 1-3, 5, 7-9.',
        'Split and download.',
      ]}
    >
      {!file && (
        <FileDropzone
          label="Choose a PDF file"
          hint="PDF files only · processed in your browser"
          onFiles={chooseFile}
          onReject={setError}
        />
      )}

      {error && <Alert tone="error">{error}</Alert>}
      {progress && <ProgressBar ratio={progress.ratio} label="Splitting" />}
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
              onClick={clearFile}
              className="text-sm text-gray-600 hover:text-red-700 font-medium"
            >
              Change file
            </button>
          </div>

          <fieldset className="p-4 border-b border-gray-200">
            <legend className="text-sm font-medium text-gray-900 mb-3">Split method</legend>
            <div className="space-y-2">
              {MODES.map((option) => (
                <label key={option.id} className="flex items-start gap-2">
                  <input
                    type="radio"
                    name="split-mode"
                    value={option.id}
                    checked={mode === option.id}
                    onChange={() => {
                      setMode(option.id);
                      reset();
                    }}
                    className="mt-1 h-4 w-4 text-red-700 focus:ring-red-700"
                  />
                  <span className="text-sm text-gray-700">
                    <span className="font-medium text-gray-900">{option.label}</span>
                    <span className="block text-xs text-gray-500">{option.help}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {mode === 'select' && pageCount > 0 && (
            <div className="p-4 border-b border-gray-200 space-y-3">
              <SelectionToolbar
                count={selection.count}
                total={pageCount}
                onSelectAll={selection.selectAll}
                onClear={selection.clear}
                onInvert={selection.invert}
              />
              <PageThumbnails
                file={file}
                selectedPages={selection.selected}
                onToggle={selection.toggle}
              />
            </div>
          )}

          {mode === 'ranges' && (
            <div className="p-4 border-b border-gray-200">
              <label
                htmlFor="split-ranges"
                className="block text-sm font-medium text-gray-900 mb-2"
              >
                Page ranges
              </label>
              <input
                id="split-ranges"
                type="text"
                value={ranges}
                onChange={(e) => setRanges(e.target.value)}
                placeholder="e.g. 1-3, 5, 7-9"
                className="w-full px-3 py-2 border border-gray-300 rounded-sm focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-transparent"
              />
              <p className="text-xs text-gray-500 mt-1">
                Separate ranges with commas. This document has {pageCount} pages.
              </p>
            </div>
          )}

          {mode === 'every-page' && (
            <p className="p-4 border-b border-gray-200 text-sm text-gray-600">
              This will produce {pageCount} separate PDF files in a ZIP.
            </p>
          )}

          <div className="p-4 bg-gray-50">
            <SubmitButton onClick={handleSplit} busy={busy} busyLabel="Splitting…">
              {activeMode.id === 'select'
                ? `Extract ${selection.count || ''} page${selection.count === 1 ? '' : 's'}`.trim()
                : 'Split PDF'}
            </SubmitButton>
          </div>
        </div>
      )}
    </ToolShell>
  );
};

export default PdfSplit;
