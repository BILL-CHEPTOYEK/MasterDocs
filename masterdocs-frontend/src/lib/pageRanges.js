/**
 * Page-expression parsing, deliberately mirroring PdfFiles.java on the server.
 *
 * Keeping the rules identical means the UI rejects "0-5" or "5-3" with the same
 * wording the API would, instead of letting the request through and surfacing a
 * generic failure after a round trip.
 */

export class PageRangeError extends Error {}

function parsePageNumber(value, token) {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    throw new PageRangeError(`'${token}' is not a valid page reference.`);
  }
  const page = Number.parseInt(trimmed, 10);
  if (page < 1) {
    throw new PageRangeError(`Pages are numbered from 1, so '${token}' is not valid.`);
  }
  return page;
}

function requireWithinDocument(page, totalPages, token) {
  if (totalPages && page > totalPages) {
    throw new PageRangeError(
      `'${token}' refers to page ${page} but the document has only ${totalPages}.`,
    );
  }
}

/** Parses "1-3, 5, 7-9" into [{start, end}], inclusive and 1-based. */
export function parseRanges(expression, totalPages) {
  if (!expression || !expression.trim()) {
    throw new PageRangeError('Provide at least one page range, for example 1-3, 5, 7-9.');
  }

  const ranges = [];
  for (const token of expression.split(',')) {
    const range = token.trim();
    if (!range) continue;

    const dash = range.indexOf('-');
    let start;
    let end;
    if (dash > 0) {
      start = parsePageNumber(range.slice(0, dash), range);
      end = parsePageNumber(range.slice(dash + 1), range);
    } else {
      start = parsePageNumber(range, range);
      end = start;
    }

    if (end < start) {
      throw new PageRangeError(`Range '${range}' ends before it starts.`);
    }
    requireWithinDocument(start, totalPages, range);
    requireWithinDocument(end, totalPages, range);
    ranges.push({ start, end });
  }

  if (ranges.length === 0) {
    throw new PageRangeError('Provide at least one page range, for example 1-3, 5, 7-9.');
  }
  return ranges;
}

/** Parses "1,3,5" into page numbers, preserving the order given. */
export function parsePageList(expression, totalPages) {
  if (!expression || !expression.trim()) {
    throw new PageRangeError('Provide at least one page number, for example 1, 3, 5.');
  }

  const pages = [];
  for (const token of expression.split(',')) {
    const value = token.trim();
    if (!value) continue;
    const page = parsePageNumber(value, value);
    requireWithinDocument(page, totalPages, value);
    pages.push(page);
  }

  if (pages.length === 0) {
    throw new PageRangeError('Provide at least one page number, for example 1, 3, 5.');
  }
  return pages;
}

/** Collapses a sorted page list into a compact "1-3, 5" expression. */
export function formatPageList(pages) {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  if (sorted.length === 0) return '';

  const parts = [];
  let start = sorted[0];
  let previous = sorted[0];

  for (let i = 1; i <= sorted.length; i += 1) {
    const current = sorted[i];
    if (current !== previous + 1) {
      parts.push(start === previous ? `${start}` : `${start}-${previous}`);
      start = current;
    }
    previous = current;
  }
  return parts.join(', ');
}
