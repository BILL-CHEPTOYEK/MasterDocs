import { useState } from 'react';
import ToolShell from './ui/ToolShell';
import FileDropzone from './ui/FileDropzone';
import Alert from './ui/Alert';
import SubmitButton from './ui/SubmitButton';
import ResultSummary from './ui/ResultSummary';
import ProgressBar from './ui/ProgressBar';
import useToolRun from '../hooks/useToolRun';
import { formatBytes } from '../lib/formatBytes';
import { download } from '../services/download';
import * as pdfTools from '../services/pdfTools';

const DPI_CHOICES = [
  { value: 72, label: '72 — screen' },
  { value: 150, label: '150 — standard' },
  { value: 300, label: '300 — print' },
];

const PdfToImage = () => {
  const [file, setFile] = useState(null);
  const [format, setFormat] = useState('png');
  const [dpi, setDpi] = useState(150);
  const { run, busy, error, setError, result, progress, reset } = useToolRun();

  const handleConvert = () => {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }
    run(({ onStep }) => pdfTools.pdfToImages(file, { format, dpi }, { onStep }));
  };

  return (
    <ToolShell
      title="Convert"
      highlight="PDF to images"
      description="Convert PDF pages to PNG or JPG images."
      seo={{
        title: 'PDF to image — convert PDF pages to PNG or JPG',
        description:
          'Turn every page of a PDF into a PNG or JPG image at up to 300 DPI, in your browser. No upload required.',
        path: '/pdf-to-image',
      }}
      steps={[
        'Choose a PDF file.',
        'Pick an image format and resolution.',
        'Convert — every page is rendered and delivered as a ZIP.',
      ]}
    >
      {!file && (
        <FileDropzone
          label="Choose a PDF file"
          hint="PDF files only · processed in your browser"
          onFiles={([incoming]) => {
            reset();
            setFile(incoming);
          }}
          onReject={setError}
        />
      )}

      {error && <Alert tone="error">{error}</Alert>}
      {progress && <ProgressBar ratio={progress.ratio} label="Rendering pages" />}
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
            <legend className="text-sm font-medium text-gray-900 mb-3">Image format</legend>
            <div className="flex gap-4">
              {['png', 'jpg'].map((option) => (
                <label key={option} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="image-format"
                    value={option}
                    checked={format === option}
                    onChange={() => setFormat(option)}
                    className="h-4 w-4 text-red-700 focus:ring-red-700"
                  />
                  <span className="text-sm text-gray-700 uppercase">{option}</span>
                </label>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              PNG is lossless and larger; JPG is smaller and best for photos.
            </p>
          </fieldset>

          <div className="p-4 border-b border-gray-200">
            <label htmlFor="dpi" className="block text-sm font-medium text-gray-900 mb-2">
              Resolution
            </label>
            <select
              id="dpi"
              value={dpi}
              onChange={(e) => setDpi(Number.parseInt(e.target.value, 10))}
              className="w-full px-3 py-2 border border-gray-300 rounded-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
            >
              {DPI_CHOICES.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
          </div>

          <div className="p-4 bg-gray-50">
            <SubmitButton onClick={handleConvert} busy={busy} busyLabel="Converting…">
              Convert to {format.toUpperCase()}
            </SubmitButton>
          </div>
        </div>
      )}
    </ToolShell>
  );
};

export default PdfToImage;
