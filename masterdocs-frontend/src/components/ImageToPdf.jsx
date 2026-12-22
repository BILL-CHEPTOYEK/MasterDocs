import { useState } from 'react';
import ToolShell from './ui/ToolShell';
import FileDropzone from './ui/FileDropzone';
import FileList from './ui/FileList';
import Alert from './ui/Alert';
import SubmitButton from './ui/SubmitButton';
import ResultSummary from './ui/ResultSummary';
import ProgressBar from './ui/ProgressBar';
import useToolRun from '../hooks/useToolRun';
import { download } from '../services/download';
import * as pdfTools from '../services/pdfTools';

const PAGE_SIZES = [
  { value: 'fit', label: 'Fit to image (one page per image)' },
  { value: 'a4', label: 'A4' },
  { value: 'letter', label: 'US Letter' },
];

const ImageToPdf = () => {
  const [files, setFiles] = useState([]);
  const [pageSize, setPageSize] = useState('fit');
  const [margin, setMargin] = useState(0);
  const { run, busy, error, setError, result, progress, reset } = useToolRun();

  const addFiles = (incoming) => {
    reset();
    setFiles((previous) => [...previous, ...incoming]);
  };

  const moveFile = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= files.length) return;
    setFiles((previous) => {
      const next = [...previous];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleConvert = () => {
    if (files.length === 0) {
      setError('Add at least one image.');
      return;
    }
    run(() => pdfTools.imagesToPdf(files, { pageSize, margin: Number(margin) }));
  };

  return (
    <ToolShell
      title="Images to"
      highlight="PDF"
      description="Convert JPG, PNG, WEBP and other images into a single PDF."
      seo={{
        title: 'Image to PDF — convert JPG and PNG to PDF',
        description:
          'Combine JPG, PNG, WEBP, GIF and BMP images into one PDF in your browser. Choose A4, Letter or fit-to-image pages.',
        path: '/image-to-pdf',
      }}
      steps={[
        'Add your images — any format your browser can display works.',
        'Order them with the arrow buttons and pick a page size.',
        'Convert and download a single PDF.',
      ]}
    >
      <FileDropzone
        multiple
        accept=".jpg,.jpeg,.png,.webp,.gif,.bmp,.avif"
        acceptMimePrefix="image/"
        label="Choose images"
        hint="JPG, PNG, WEBP, GIF, BMP · processed in your browser"
        onFiles={addFiles}
        onReject={setError}
        disabled={busy}
      />

      {error && <Alert tone="error">{error}</Alert>}
      {progress && <ProgressBar ratio={progress.ratio} label="Building PDF" />}
      <ResultSummary
        result={result}
        onDownloadAgain={() => result && download(result.blob, result.filename)}
      />

      <FileList
        files={files}
        reorderable
        title="Images"
        onRemove={(index) => setFiles((previous) => previous.filter((_, i) => i !== index))}
        onMove={moveFile}
        onClear={() => {
          setFiles([]);
          reset();
        }}
      />

      {files.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-sm">
          <div className="p-4 border-b border-gray-200">
            <label
              htmlFor="page-size"
              className="block text-sm font-medium text-gray-900 mb-2"
            >
              Page size
            </label>
            <select
              id="page-size"
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-700"
            >
              {PAGE_SIZES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {pageSize !== 'fit' && (
            <div className="p-4 border-b border-gray-200">
              <label htmlFor="margin" className="block text-sm font-medium text-gray-900 mb-2">
                Margin: {margin} pt
              </label>
              <input
                id="margin"
                type="range"
                min="0"
                max="72"
                step="6"
                value={margin}
                onChange={(e) => setMargin(Number.parseInt(e.target.value, 10))}
                className="w-full h-2 bg-gray-200 rounded-sm appearance-none cursor-pointer accent-red-700"
              />
            </div>
          )}

          <div className="p-4 bg-gray-50">
            <SubmitButton onClick={handleConvert} busy={busy} busyLabel="Converting…">
              Convert {files.length} image{files.length === 1 ? '' : 's'} to PDF
            </SubmitButton>
          </div>
        </div>
      )}
    </ToolShell>
  );
};

export default ImageToPdf;
