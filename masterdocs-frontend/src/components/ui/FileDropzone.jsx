import { useId, useRef, useState } from 'react';
import { formatBytes } from '../../lib/formatBytes';

/**
 * One dropzone for every tool.
 *
 * Replaces five copy-pasted upload blocks. Notable fixes rolled in here:
 *  - the label/input pair had a hardcoded id, so two on one page collided
 *  - MIME sniffing rejected valid PDFs on systems that report an empty type,
 *    so the extension is accepted as a fallback
 *  - oversized files are caught before the upload starts instead of after
 */
const FileDropzone = ({
  accept = '.pdf',
  acceptMimePrefix = 'application/pdf',
  multiple = false,
  maxBytes = null,
  label = 'Choose a PDF file',
  hint = 'PDF files only',
  onFiles,
  onReject,
  disabled = false,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);
  const inputId = useId();

  const extensions = accept
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.startsWith('.'));

  const isAcceptable = (file) => {
    const type = (file.type || '').toLowerCase();
    if (type && acceptMimePrefix && type.startsWith(acceptMimePrefix)) return true;
    // Some platforms hand over an empty MIME type for perfectly valid files.
    return extensions.some((extension) => file.name.toLowerCase().endsWith(extension));
  };

  const handle = (incoming) => {
    const files = Array.from(incoming);
    if (files.length === 0) return;

    const accepted = [];
    const rejected = [];
    for (const file of files) {
      if (!isAcceptable(file)) {
        rejected.push(`${file.name} is not a supported file type`);
      } else if (maxBytes && file.size > maxBytes) {
        rejected.push(
          `${file.name} is ${formatBytes(file.size)}, over the ${formatBytes(maxBytes)} limit`,
        );
      } else {
        accepted.push(file);
      }
    }

    if (rejected.length > 0) onReject?.(rejected.join('. '));
    if (accepted.length > 0) onFiles?.(multiple ? accepted : [accepted[0]]);

    // Allows re-selecting the same file after a removal.
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (!disabled) handle(e.dataTransfer.files);
      }}
      className={`border-2 border-dashed rounded-sm p-6 sm:p-8 text-center transition-colors ${
        disabled
          ? 'border-gray-200 bg-gray-50 opacity-60'
          : isDragging
            ? 'border-red-400 bg-red-50'
            : 'border-gray-300 bg-white hover:border-red-300'
      }`}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        multiple={multiple}
        accept={accept}
        disabled={disabled}
        onChange={(e) => handle(e.target.files)}
        className="sr-only"
      />

      <svg
        className="mx-auto h-12 w-12 text-gray-400 mb-4"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
        />
      </svg>

      <label
        htmlFor={inputId}
        className="cursor-pointer text-red-700 hover:text-red-800 font-medium underline-offset-2 hover:underline focus-within:underline"
      >
        {label}
      </label>
      <span className="text-gray-700"> or drag and drop</span>
      <p className="text-xs text-gray-500 mt-2">{hint}</p>
    </div>
  );
};

export default FileDropzone;
