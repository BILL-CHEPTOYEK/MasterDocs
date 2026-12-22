import { formatBytes } from '../../lib/formatBytes';
import { fileKey } from '../../lib/fileKey';

const IconButton = ({ onClick, disabled, title, children }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title}
    aria-label={title}
    className={`p-1 rounded-sm transition-colors ${
      disabled
        ? 'text-gray-300 cursor-not-allowed'
        : 'text-gray-600 hover:text-red-700 hover:bg-gray-100'
    }`}
  >
    {children}
  </button>
);

/**
 * @param {boolean} reorderable show move up/down controls
 */
const FileList = ({
  files,
  onRemove,
  onMove,
  onClear,
  reorderable = false,
  title = 'Selected files',
  meta,
}) => {
  if (files.length === 0) return null;

  return (
    <div className="bg-white rounded-sm border border-gray-200">
      <div className="p-4 border-b border-gray-200 flex justify-between items-center">
        <h2 className="text-base font-semibold text-gray-900">
          {title} ({files.length})
        </h2>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="text-sm text-gray-600 hover:text-red-700 font-medium transition-colors"
          >
            Clear all
          </button>
        )}
      </div>

      <ul className="divide-y divide-gray-200">
        {files.map((file, index) => (
          // Keyed on identity, not position: with reordering and removal an
          // index key makes React reuse the wrong row.
          <li
            key={fileKey(file)}
            className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center flex-1 min-w-0">
              <svg
                className="h-8 w-8 text-red-500 flex-shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z"
                  clipRule="evenodd"
                />
              </svg>
              <div className="ml-3 flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{file.name}</p>
                <p className="text-xs text-gray-500">
                  {formatBytes(file.size)}
                  {meta?.(file) ? ` • ${meta(file)}` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 ml-4">
              {reorderable && (
                <>
                  <IconButton
                    onClick={() => onMove(index, -1)}
                    disabled={index === 0}
                    title={`Move ${file.name} up`}
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                    </svg>
                  </IconButton>
                  <IconButton
                    onClick={() => onMove(index, 1)}
                    disabled={index === files.length - 1}
                    title={`Move ${file.name} down`}
                  >
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </IconButton>
                </>
              )}
              <IconButton onClick={() => onRemove(index)} title={`Remove ${file.name}`}>
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </IconButton>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default FileList;
