import { useState } from 'react';
import ToolShell from './ui/ToolShell';
import FileDropzone from './ui/FileDropzone';
import Alert from './ui/Alert';
import SubmitButton from './ui/SubmitButton';
import ResultSummary from './ui/ResultSummary';
import ProgressBar from './ui/ProgressBar';
import useToolRun from '../hooks/useToolRun';
import { formatBytes } from '../lib/formatBytes';
import { MAX_UPLOAD_BYTES } from '../lib/limits';
import { download } from '../services/download';
import * as pdfTools from '../services/pdfTools';

const PdfCompress = () => {
  const [file, setFile] = useState(null);
  const [quality, setQuality] = useState(0.7);
  const [mode, setMode] = useState('auto');
  const { run, busy, error, setError, result, progress, reset } = useToolRun();

  const qualityLabel =
    quality >= 0.8 ? 'High quality' : quality >= 0.5 ? 'Balanced' : 'Smallest file';

  const handleCompress = () => {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }
    run(({ onProgress }) => pdfTools.compress(file, quality, { mode, onProgress }));
  };

  const progressLabel =
    progress?.phase === 'upload'
      ? 'Uploading'
      : progress?.phase === 'download'
        ? 'Downloading result'
        : 'Compressing';

  return (
    <ToolShell
      title="Compress"
      highlight="PDF"
      description="Reduce PDF file size for email, chat and upload limits."
      seo={{
        title: 'Compress PDF — shrink file size without losing text',
        description:
          'Reduce PDF size by recompressing images while keeping text selectable and links intact. Never returns a file bigger than the original.',
        path: '/compress',
      }}
      steps={[
        'Choose a PDF (up to 20 MB — compression runs on the server).',
        'Pick a quality level. Smart mode keeps text sharp and selectable.',
        'Compress and compare the before/after size.',
      ]}
    >
      {!file && (
        <FileDropzone
          label="Choose a PDF file"
          hint={`PDF files only · up to ${formatBytes(MAX_UPLOAD_BYTES)}`}
          maxBytes={MAX_UPLOAD_BYTES}
          onFiles={([incoming]) => {
            reset();
            setFile(incoming);
          }}
          onReject={setError}
        />
      )}

      {error && <Alert tone="error">{error}</Alert>}
      {progress && <ProgressBar ratio={progress.ratio} label={progressLabel} />}
      <ResultSummary
        result={result}
        onDownloadAgain={() => result && download(result.blob, result.filename)}
      />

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
                reset();
              }}
              className="text-sm text-gray-600 hover:text-red-700 font-medium"
            >
              Change file
            </button>
          </div>

          <fieldset className="p-4 border-b border-gray-200">
            <legend className="text-sm font-medium text-gray-900 mb-3">Method</legend>
            <div className="space-y-2">
              <label className="flex items-start gap-2">
                <input
                  type="radio"
                  name="compress-mode"
                  value="auto"
                  checked={mode === 'auto'}
                  onChange={() => setMode('auto')}
                  className="mt-1 h-4 w-4 text-red-700 focus:ring-red-700"
                />
                <span className="text-sm text-gray-700">
                  <span className="font-medium text-gray-900">Smart (recommended)</span>
                  <span className="block text-xs text-gray-500">
                    Recompresses embedded images. Text stays selectable and
                    searchable; links and form fields are preserved.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2">
                <input
                  type="radio"
                  name="compress-mode"
                  value="rasterize"
                  checked={mode === 'rasterize'}
                  onChange={() => setMode('rasterize')}
                  className="mt-1 h-4 w-4 text-red-700 focus:ring-red-700"
                />
                <span className="text-sm text-gray-700">
                  <span className="font-medium text-gray-900">Flatten to images</span>
                  <span className="block text-xs text-gray-500">
                    Turns every page into a picture. Only worth it for scans —
                    text becomes unselectable and links are lost.
                  </span>
                </span>
              </label>
            </div>
          </fieldset>

          <div className="p-4 border-b border-gray-200">
            <label
              htmlFor="compress-quality"
              className="block text-sm font-medium text-gray-900 mb-3"
            >
              Compression level
            </label>
            <input
              id="compress-quality"
              type="range"
              min="0.1"
              max="1"
              step="0.1"
              value={quality}
              onChange={(e) => setQuality(Number.parseFloat(e.target.value))}
              className="w-full h-2 bg-gray-200 rounded-sm appearance-none cursor-pointer accent-red-700"
            />
            <div className="flex justify-between text-xs text-gray-600 mt-2">
              <span>Smaller file</span>
              <span className="font-medium text-gray-900">{qualityLabel}</span>
              <span>Best quality</span>
            </div>
          </div>

          {mode === 'rasterize' && (
            <div className="p-4 border-b border-gray-200">
              <Alert tone="warning">
                Flattening removes selectable text, links, bookmarks and form
                fields. For a text document this usually produces a{' '}
                <strong>larger</strong> file — in that case the original is
                returned unchanged.
              </Alert>
            </div>
          )}

          <div className="p-4 bg-gray-50">
            <SubmitButton onClick={handleCompress} busy={busy} busyLabel="Compressing…">
              Compress PDF
            </SubmitButton>
          </div>
        </div>
      )}
    </ToolShell>
  );
};

export default PdfCompress;
