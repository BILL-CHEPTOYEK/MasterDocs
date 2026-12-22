const UNITS = ['B', 'KB', 'MB', 'GB', 'TB'];

/**
 * Human-readable byte size.
 *
 * Replaces five copy-pasted versions that each topped out at MB, so anything
 * over 1 GB rendered as "1.05 undefined".
 */
export function formatBytes(bytes) {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—';
  if (bytes <= 0) return '0 B';

  const exponent = Math.min(
    UNITS.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  const value = bytes / 1024 ** exponent;
  const decimals = exponent === 0 ? 0 : value < 10 ? 2 : 1;

  return `${value.toFixed(decimals)} ${UNITS[exponent]}`;
}

/**
 * Describes the change between two sizes, e.g. "68% smaller".
 * Returns null when there is nothing worth reporting.
 */
export function describeSizeChange(originalBytes, resultBytes) {
  if (!originalBytes || !resultBytes) return null;

  const delta = originalBytes - resultBytes;
  const percent = Math.round((Math.abs(delta) / originalBytes) * 100);
  if (percent === 0) return 'about the same size';

  return delta > 0 ? `${percent}% smaller` : `${percent}% larger`;
}
