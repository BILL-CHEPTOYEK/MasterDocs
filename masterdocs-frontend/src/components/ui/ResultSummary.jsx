import { describeSizeChange, formatBytes } from '../../lib/formatBytes';
import { RAN_IN_BROWSER } from '../../services/pdfTools';

/**
 * Before/after report shown once an operation finishes.
 *
 * The size comparison is the thing that would have made the old compression bug
 * obvious: it reported success while handing back a larger file.
 */
const ResultSummary = ({ result, onDownloadAgain }) => {
  if (!result) return null;

  const { originalSize, resultSize, note, ranBy, filename } = result;
  const change = describeSizeChange(originalSize, resultSize);
  const grew = originalSize && resultSize > originalSize;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border border-green-200 bg-green-50 rounded-sm p-4"
    >
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-sm font-semibold text-green-900">
            Done — {filename} downloaded
          </p>
          <p className="text-sm text-green-800 mt-1">
            {originalSize ? `${formatBytes(originalSize)} → ` : ''}
            {formatBytes(resultSize)}
            {change && (
              <span className={grew ? 'text-amber-800' : 'text-green-900 font-medium'}>
                {' '}
                ({change})
              </span>
            )}
          </p>
          {note && <p className="text-xs text-green-800 mt-1">{note}</p>}
          <p className="text-xs text-green-700 mt-2">
            {ranBy === RAN_IN_BROWSER
              ? 'Processed entirely in your browser — the file never left your device.'
              : 'Processed on the server.'}
          </p>
        </div>

        {onDownloadAgain && (
          <button
            type="button"
            onClick={onDownloadAgain}
            className="text-sm font-medium text-green-900 underline hover:no-underline"
          >
            Download again
          </button>
        )}
      </div>
    </div>
  );
};

export default ResultSummary;
