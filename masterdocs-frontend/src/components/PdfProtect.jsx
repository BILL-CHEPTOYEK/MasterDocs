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

const MIN_PASSWORD_LENGTH = 4;

/**
 * Encrypts or decrypts the PDF itself — this is document-level protection, not
 * a site account. The password travels with the file, so whoever receives it
 * needs the password to open it in any PDF reader.
 */
const PdfProtect = () => {
  const [mode, setMode] = useState('protect');
  const [file, setFile] = useState(null);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(false);
  const { run, busy, error, setError, result, progress, reset } = useToolRun();

  const switchMode = (next) => {
    setMode(next);
    setPassword('');
    setConfirmation('');
    reset();
  };

  const handleSubmit = () => {
    if (!file) {
      setError('Choose a PDF file first.');
      return;
    }
    if (!password) {
      setError(
        mode === 'protect'
          ? 'Choose a password to protect this PDF with.'
          : 'Enter the password that opens this PDF.',
      );
      return;
    }

    if (mode === 'protect') {
      if (password.length < MIN_PASSWORD_LENGTH) {
        setError(`Use a password of at least ${MIN_PASSWORD_LENGTH} characters.`);
        return;
      }
      if (password !== confirmation) {
        setError('The two passwords do not match.');
        return;
      }
      run(({ onProgress }) =>
        pdfTools.protect(
          file,
          { password, allowPrinting, allowCopying },
          { onProgress },
        ),
      );
      return;
    }

    run(({ onProgress }) => pdfTools.unlock(file, password, { onProgress }));
  };

  const progressLabel =
    progress?.phase === 'upload' ? 'Uploading' : mode === 'protect' ? 'Encrypting' : 'Unlocking';

  return (
    <ToolShell
      title={mode === 'protect' ? 'Protect' : 'Unlock'}
      highlight="PDF"
      description={
        mode === 'protect'
          ? 'Add a password so only people who have it can open the document.'
          : 'Remove the password from a PDF you can already open.'
      }
      seo={{
        title: 'Password protect PDF — encrypt or unlock a PDF',
        description:
          'Add AES-256 password protection to a PDF, or remove a password you already know. Set printing and copying permissions.',
        path: '/protect',
      }}
      steps={[
        'Pick whether you are adding or removing a password.',
        'Choose the PDF and enter the password.',
        'Download the protected or unlocked file.',
      ]}
    >
      <div className="bg-white border border-gray-200 rounded-sm p-4">
        <div className="inline-flex rounded-sm border border-gray-300 overflow-hidden">
          {[
            { id: 'protect', label: 'Add password' },
            { id: 'unlock', label: 'Remove password' },
          ].map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => switchMode(option.id)}
              aria-pressed={mode === option.id}
              className={`px-4 py-2 text-sm font-medium transition-colors ${
                mode === option.id
                  ? 'bg-red-700 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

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

          <div className="p-4 border-b border-gray-200 space-y-4">
            <div>
              <label
                htmlFor="pdf-password"
                className="block text-sm font-medium text-gray-900 mb-2"
              >
                {mode === 'protect' ? 'New password' : 'Current password'}
              </label>
              <input
                id="pdf-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-sm focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-transparent"
              />
            </div>

            {mode === 'protect' && (
              <div>
                <label
                  htmlFor="pdf-password-confirm"
                  className="block text-sm font-medium text-gray-900 mb-2"
                >
                  Confirm password
                </label>
                <input
                  id="pdf-password-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmation}
                  onChange={(e) => setConfirmation(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-sm focus:outline-none focus:ring-2 focus:ring-red-700 focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-1">
                  There is no way to recover this password — store it somewhere safe.
                </p>
              </div>
            )}
          </div>

          {mode === 'protect' && (
            <fieldset className="p-4 border-b border-gray-200">
              <legend className="text-sm font-medium text-gray-900 mb-3">
                What readers may do
              </legend>
              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allowPrinting}
                    onChange={(e) => setAllowPrinting(e.target.checked)}
                    className="h-4 w-4 text-red-700 focus:ring-red-700 rounded-sm"
                  />
                  <span className="text-sm text-gray-700">Allow printing</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allowCopying}
                    onChange={(e) => setAllowCopying(e.target.checked)}
                    className="h-4 w-4 text-red-700 focus:ring-red-700 rounded-sm"
                  />
                  <span className="text-sm text-gray-700">Allow copying text</span>
                </label>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Screen-reader access stays enabled regardless, so the document
                remains usable with assistive technology.
              </p>
            </fieldset>
          )}

          <div className="p-4 bg-gray-50">
            <SubmitButton onClick={handleSubmit} busy={busy} busyLabel={`${progressLabel}…`}>
              {mode === 'protect' ? 'Protect PDF' : 'Remove password'}
            </SubmitButton>
            <p className="text-xs text-gray-500 text-center mt-2">
              Encryption runs on the server — this is the one tool that cannot
              work offline.
            </p>
          </div>
        </div>
      )}
    </ToolShell>
  );
};

export default PdfProtect;
