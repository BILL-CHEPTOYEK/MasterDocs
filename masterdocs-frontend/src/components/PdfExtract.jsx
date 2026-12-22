import { useEffect, useRef, useState } from 'react';
import ToolShell from './ui/ToolShell';
import FileDropzone from './ui/FileDropzone';
import Alert from './ui/Alert';
import SubmitButton from './ui/SubmitButton';
import ProgressBar from './ui/ProgressBar';
import useToolRun from '../hooks/useToolRun';
import { formatBytes } from '../lib/formatBytes';
import { download } from '../services/download';
import * as pdfTools from '../services/pdfTools';

const LANGUAGES = [
  { value: 'eng', label: 'English' },
  { value: 'fra', label: 'French' },
  { value: 'deu', label: 'German' },
  { value: 'spa', label: 'Spanish' },
  { value: 'por', label: 'Portuguese' },
  { value: 'swa', label: 'Swahili' },
  { value: 'ara', label: 'Arabic' },
];

const PdfExtract = () => {
  const [file, setFile] = useState(null);
  const [pages, setPages] = useState(null);
  const [likelyScanned, setLikelyScanned] = useState(false);
  const [source, setSource] = useState(null);
  const [language, setLanguage] = useState('eng');
  const [ocrProgress, setOcrProgress] = useState(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const { run, busy, error, setError, progress, reset } = useToolRun();

  // The OCR worker holds its language data in memory, so it is torn down on
  // unmount — but only if OCR was actually used, otherwise the cleanup would
  // itself pull in the module we are trying to keep out of the main bundle.
  const ocrUsedRef = useRef(false);
  useEffect(
    () => () => {
      if (!ocrUsedRef.current) return;
      import('../services/ocr').then(({ terminateOcr }) => terminateOcr());
    },
    [],
  );

  const chooseFile = ([incoming]) => {
    reset();
    setPages(null);
    setSource(null);
    setLikelyScanned(false);
    setFile(incoming);
  };

  const handleExtract = () => {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }
    run(
      async ({ onStep }) => {
        const extraction = await pdfTools.extractText(file, { onStep });
        setPages(extraction.pages);
        setLikelyScanned(extraction.likelyScanned);
        setSource('embedded');
        return null;
      },
      { autoDownload: false },
    );
  };

  const handleOcr = async () => {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }

    setOcrBusy(true);
    setError('');
    setOcrProgress({ ratio: 0, label: 'Loading the OCR engine' });

    try {
      const { recognizePdf } = await import('../services/ocr');
      ocrUsedRef.current = true;
      const { pages: recognized } = await recognizePdf(file, {
        language,
        onProgress: ({ page, totalPages, ratio }) =>
          setOcrProgress({
            ratio,
            label: `Reading page ${page} of ${totalPages}`,
          }),
      });
      setPages(recognized);
      setLikelyScanned(false);
      setSource('ocr');
    } catch (e) {
      setError(`OCR failed: ${e.message}`);
    } finally {
      setOcrBusy(false);
      setOcrProgress(null);
    }
  };

  const characterCount = pages?.reduce((sum, page) => sum + page.length, 0) ?? 0;
  const working = busy || ocrBusy;

  return (
    <ToolShell
      title="Extract"
      highlight="text"
      description="Pull the text out of a PDF as plain text or a Word document."
      seo={{
        title: 'PDF to text and Word — extract text from a PDF',
        description:
          'Extract text from a PDF as .txt or .docx, with built-in OCR for scanned documents. Runs entirely in your browser.',
        path: '/extract',
      }}
      steps={[
        'Choose a PDF and extract its embedded text.',
        'If the document is a scan, run OCR to read the text from the images.',
        'Download as plain text or a Word document.',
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
      {progress && <ProgressBar ratio={progress.ratio} label="Reading document" />}
      {ocrProgress && <ProgressBar ratio={ocrProgress.ratio} label={ocrProgress.label} />}

      {file && (
        <div className="bg-white border border-gray-200 rounded-sm">
          <div className="p-4 border-b border-gray-200 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
              <p className="text-xs text-gray-500">{formatBytes(file.size)}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setPages(null);
                reset();
              }}
              className="text-sm text-gray-600 hover:text-red-700 font-medium"
            >
              Change file
            </button>
          </div>

          <div className="p-4 border-b border-gray-200">
            <SubmitButton onClick={handleExtract} busy={busy} busyLabel="Reading…">
              Extract embedded text
            </SubmitButton>
          </div>

          {likelyScanned && (
            <div className="p-4 border-b border-gray-200">
              <Alert tone="warning">
                No embedded text found — this looks like a scan. Run OCR below to
                read the text from the page images instead.
              </Alert>
            </div>
          )}

          <div className="p-4 border-b border-gray-200 space-y-3">
            <div>
              <label
                htmlFor="ocr-language"
                className="block text-sm font-medium text-gray-900 mb-2"
              >
                OCR language
              </label>
              <select
                id="ocr-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
              >
                {LANGUAGES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <SubmitButton onClick={handleOcr} busy={ocrBusy} busyLabel="Running OCR…">
              Run OCR on scanned pages
            </SubmitButton>
            <p className="text-xs text-gray-500">
              OCR downloads a language model the first time you use it (a few MB)
              and then runs offline on your device. Slower than plain extraction,
              but it reads text that is only present as an image.
            </p>
          </div>

          {pages && (
            <>
              <div className="p-4 border-b border-gray-200">
                <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                  <h2 className="text-sm font-medium text-gray-900">
                    Extracted text
                    <span className="ml-2 font-normal text-gray-500">
                      {pages.length} page{pages.length === 1 ? '' : 's'} ·{' '}
                      {characterCount.toLocaleString()} characters ·{' '}
                      {source === 'ocr' ? 'via OCR' : 'embedded text'}
                    </span>
                  </h2>
                </div>
                <textarea
                  readOnly
                  value={pages.join('\n\n')}
                  rows={14}
                  aria-label="Extracted text"
                  className="w-full px-3 py-2 border border-gray-300 rounded-sm font-mono text-xs focus:outline-none focus:ring-2 focus:ring-red-700"
                />
                {characterCount === 0 && (
                  <p className="text-xs text-amber-800 mt-2">
                    No text was found. If this is a scan, try OCR.
                  </p>
                )}
              </div>

              <div className="p-4 bg-gray-50 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={working}
                  onClick={() => download(pdfTools.textToBlob(pages), 'extracted.txt')}
                  className="flex-1 min-w-[12rem] py-2.5 px-4 rounded-sm font-medium bg-red-700 text-white hover:bg-red-800 disabled:bg-gray-300 disabled:text-gray-500"
                >
                  Download .txt
                </button>
                <button
                  type="button"
                  disabled={working}
                  onClick={() => download(pdfTools.textToDocxBlob(pages), 'extracted.docx')}
                  className="flex-1 min-w-[12rem] py-2.5 px-4 rounded-sm font-medium border border-gray-300 text-gray-800 hover:border-red-400 hover:text-red-700 disabled:opacity-50"
                >
                  Download .docx (Word)
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </ToolShell>
  );
};

export default PdfExtract;
