import { describe, expect, it } from 'vitest';
import { describeSizeChange, formatBytes } from '../formatBytes';

describe('formatBytes', () => {
  it('formats each unit', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1.00 KB');
    expect(formatBytes(1024 * 1024 * 5)).toBe('5.00 MB');
  });

  // The five copy-pasted versions this replaced capped at MB, so anything
  // over a gigabyte rendered as "1.05 undefined".
  it('handles sizes beyond megabytes', () => {
    expect(formatBytes(1024 ** 3)).toBe('1.00 GB');
    expect(formatBytes(1024 ** 4 * 2)).toBe('2.00 TB');
  });

  it('degrades gracefully on missing input', () => {
    expect(formatBytes(null)).toBe('—');
    expect(formatBytes(undefined)).toBe('—');
    expect(formatBytes(NaN)).toBe('—');
  });
});

describe('describeSizeChange', () => {
  it('reports shrinkage and growth', () => {
    expect(describeSizeChange(1000, 250)).toBe('75% smaller');
    expect(describeSizeChange(1000, 1500)).toBe('50% larger');
    expect(describeSizeChange(1000, 1000)).toBe('about the same size');
  });

  it('returns null when there is nothing to compare', () => {
    expect(describeSizeChange(0, 100)).toBeNull();
    expect(describeSizeChange(100, 0)).toBeNull();
  });
});
