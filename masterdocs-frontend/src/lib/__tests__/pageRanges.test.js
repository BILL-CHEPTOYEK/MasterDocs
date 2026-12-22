import { describe, expect, it } from 'vitest';
import {
  PageRangeError,
  formatPageList,
  parsePageList,
  parseRanges,
} from '../pageRanges';

// These mirror PdfFilesTest.java so the client rejects exactly what the
// server would, with the same wording.
describe('parseRanges', () => {
  it('parses mixed ranges', () => {
    expect(parseRanges('1-3, 5, 7-9', 10)).toEqual([
      { start: 1, end: 3 },
      { start: 5, end: 5 },
      { start: 7, end: 9 },
    ]);
  });

  it('rejects page zero', () => {
    expect(() => parseRanges('0-5', 10)).toThrow(/numbered from 1/);
  });

  it('rejects a reversed range', () => {
    expect(() => parseRanges('5-3', 10)).toThrow(/ends before it starts/);
  });

  it('rejects a range past the end of the document', () => {
    expect(() => parseRanges('1-50', 10)).toThrow(/only 10/);
  });

  it('rejects non-numeric input', () => {
    expect(() => parseRanges('abc', 10)).toThrow(PageRangeError);
  });

  it('rejects an empty expression', () => {
    expect(() => parseRanges('   ', 10)).toThrow(/at least one page range/);
  });
});

describe('parsePageList', () => {
  it('preserves the order given', () => {
    expect(parsePageList('5, 1, 3', 10)).toEqual([5, 1, 3]);
  });

  it('enforces document bounds', () => {
    expect(() => parsePageList('11', 10)).toThrow(/only 10/);
  });
});

describe('formatPageList', () => {
  it('collapses consecutive pages into ranges', () => {
    expect(formatPageList([1, 2, 3, 5, 7, 8, 9])).toBe('1-3, 5, 7-9');
  });

  it('sorts and de-duplicates', () => {
    expect(formatPageList([3, 1, 3, 2])).toBe('1-3');
  });

  it('returns an empty string for no pages', () => {
    expect(formatPageList([])).toBe('');
  });
});
