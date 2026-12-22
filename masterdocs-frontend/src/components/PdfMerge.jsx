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

const PdfMerge = () => {
  const [files, setFiles] = useState([]);
  const { run, busy, error, setError, result, progress, reset } = useToolRun();

  const addFiles = (incoming) => {
    reset();
    setFiles((previous) => [...previous, ...incoming]);
  };

  const removeFile = (index) =>
    setFiles((previous) => previous.filter((_, i) => i !== index));

  const moveFile = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= files.length) return;
    setFiles((previous) => {
      const next = [...previous];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleMerge = () => {
    if (files.length < 2) {
      setError('Add at least 2 PDF files to merge.');
      return;
    }
    run(() => pdfTools.merge(files));
  };

  return (
    <ToolShell
      title="Merge"
      highlight="PDFs"
      description="Combine multiple PDF files into a single document."
      seo={{
        title: 'Merge PDF files online — free and private',
        description:
          'Combine multiple PDFs into one document in your browser. No upload, no sign-up, no watermark.',
        path: '/merge',
      }}
      steps={[
        'Add the PDF files you want to combine.',
        'Drag them into the order you want using the arrow buttons.',
        'Merge and download — the files never leave your device.',
      ]}
    >
      <FileDropzone
        multiple
        label="Choose PDF files"
        hint="PDF files only · processed in your browser"
        onFiles={addFiles}
        onReject={setError}
        disabled={busy}
      />

      {error && <Alert tone="error">{error}</Alert>}
      {progress && <ProgressBar ratio={progress.ratio} label="Merging" />}
      <ResultSummary
        result={result}
        onDownloadAgain={() => result && download(result.blob, result.filename)}
      />

      <FileList
        files={files}
        reorderable
        title="Files to merge"
        onRemove={removeFile}
        onMove={moveFile}
        onClear={() => {
          setFiles([]);
          reset();
        }}
      />

      {files.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-sm p-4">
          <SubmitButton
            onClick={handleMerge}
            busy={busy}
            disabled={files.length < 2}
            busyLabel="Merging PDFs…"
          >
            Merge {files.length} PDF{files.length === 1 ? '' : 's'}
          </SubmitButton>
          {files.length < 2 && (
            <p className="text-xs text-gray-500 text-center mt-2">
              Add at least 2 PDF files to merge
            </p>
          )}
        </div>
      )}
    </ToolShell>
  );
};

export default PdfMerge;
