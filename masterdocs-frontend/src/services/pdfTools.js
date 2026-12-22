/**
 * The façade every tool page calls.
 *
 * Each operation runs in the browser when it can and falls back to the API when
 * it cannot. Two kinds of failure are never retried on the server:
 *
 *  - invalid input (a bad page range), because the server would reject it too
 *  - an encrypted document, because the user needs to unlock it first
 *
 * Anything else — an exotic PDF pdf-lib chokes on, a browser without the APIs —
 * silently falls through to the server, so the tools keep working.
 */

import apiService, { ApiError } from './apiService';
import * as local from './localPdf';
import { createDocx } from '../lib/docx';
import { PageRangeError, formatPageList } from '../lib/pageRanges';

/** Where a result was produced; surfaced in the UI as a small badge. */
export const RAN_IN_BROWSER = 'browser';
export const RAN_ON_SERVER = 'server';

function isUserInputError(error) {
  return (
    error instanceof PageRangeError ||
    error instanceof local.EncryptedPdfError ||
    error instanceof ApiError
  );
}

function result(blob, filename, { originalSize, note, ranBy }) {
  return {
    blob,
    filename,
    originalSize: originalSize ?? null,
    resultSize: blob.size,
    note: note ?? null,
    ranBy,
  };
}

/**
 * Runs `inBrowser`, falling back to `onServer` for unexpected failures.
 * User-input errors propagate untouched.
 */
async function withFallback(inBrowser, onServer) {
  try {
    return await inBrowser();
  } catch (error) {
    if (isUserInputError(error)) throw error;
    if (!onServer) throw error;
    console.warn('Falling back to the server:', error);
    return onServer();
  }
}

const totalSize = (files) => files.reduce((sum, file) => sum + file.size, 0);

// ------------------------------------------------------------------- inspect

export async function inspect(file) {
  return withFallback(
    async () => ({ ...(await local.getDocumentInfo(file)), ranBy: RAN_IN_BROWSER }),
    async () => ({
      pageCount: await apiService.getPageCount(file),
      ranBy: RAN_ON_SERVER,
    }),
  );
}

// --------------------------------------------------------------------- merge

export async function merge(files, options = {}) {
  const originalSize = totalSize(files);
  return withFallback(
    async () =>
      result(await local.merge(files), 'merged.pdf', {
        originalSize,
        ranBy: RAN_IN_BROWSER,
      }),
    async () =>
      result(await apiService.mergePdfs(files, options), 'merged.pdf', {
        originalSize,
        ranBy: RAN_ON_SERVER,
      }),
  );
}

// --------------------------------------------------------------------- split

export async function splitByRanges(file, ranges, options = {}) {
  return withFallback(
    async () =>
      result(await local.splitByRanges(file, ranges), 'split_pdfs.zip', {
        originalSize: file.size,
        ranBy: RAN_IN_BROWSER,
      }),
    async () =>
      result(await apiService.splitPdfByRanges(file, ranges, options), 'split_pdfs.zip', {
        originalSize: file.size,
        ranBy: RAN_ON_SERVER,
      }),
  );
}

export async function splitEveryPage(file, options = {}) {
  return withFallback(
    async () =>
      result(
        await local.splitEveryPage(file, options.onStep),
        'split_pages.zip',
        { originalSize: file.size, ranBy: RAN_IN_BROWSER },
      ),
    async () =>
      result(await apiService.splitPdfEveryPage(file, options), 'split_pages.zip', {
        originalSize: file.size,
        ranBy: RAN_ON_SERVER,
      }),
  );
}

export async function extractPages(file, pages, options = {}) {
  return withFallback(
    async () =>
      result(await local.extractPages(file, pages), 'extracted_pages.pdf', {
        originalSize: file.size,
        ranBy: RAN_IN_BROWSER,
      }),
    async () =>
      result(
        await apiService.extractPages(file, pages, options),
        'extracted_pages.pdf',
        { originalSize: file.size, ranBy: RAN_ON_SERVER },
      ),
  );
}

// ------------------------------------------------------------------ organize

export async function rotatePages(file, pageNumbers, degrees, options = {}) {
  const pagesParam = pageNumbers?.length ? formatPageList(pageNumbers) : 'all';
  return withFallback(
    async () =>
      result(await local.rotatePages(file, pageNumbers, degrees), 'rotated.pdf', {
        originalSize: file.size,
        ranBy: RAN_IN_BROWSER,
      }),
    async () =>
      result(
        await apiService.rotatePages(file, pagesParam, degrees, options),
        'rotated.pdf',
        { originalSize: file.size, ranBy: RAN_ON_SERVER },
      ),
  );
}

export async function deletePages(file, pageNumbers, options = {}) {
  return withFallback(
    async () =>
      result(await local.deletePages(file, pageNumbers), 'pages_removed.pdf', {
        originalSize: file.size,
        ranBy: RAN_IN_BROWSER,
      }),
    async () =>
      result(
        await apiService.deletePages(file, formatPageList(pageNumbers), options),
        'pages_removed.pdf',
        { originalSize: file.size, ranBy: RAN_ON_SERVER },
      ),
  );
}

export async function reorderPages(file, order, options = {}) {
  return withFallback(
    async () =>
      result(await local.reorderPages(file, order), 'reordered.pdf', {
        originalSize: file.size,
        ranBy: RAN_IN_BROWSER,
      }),
    async () =>
      result(
        await apiService.reorderPages(file, order.join(','), options),
        'reordered.pdf',
        { originalSize: file.size, ranBy: RAN_ON_SERVER },
      ),
  );
}

// ------------------------------------------------------------------- convert

export async function pdfToImages(file, settings, options = {}) {
  return withFallback(
    async () =>
      result(
        await local.pdfToImages(file, settings, options.onStep),
        'pdf_images.zip',
        { originalSize: file.size, ranBy: RAN_IN_BROWSER },
      ),
    async () =>
      result(
        await apiService.pdfToImages(file, settings.format, settings.dpi, options),
        'pdf_images.zip',
        { originalSize: file.size, ranBy: RAN_ON_SERVER },
      ),
  );
}

export async function imagesToPdf(files, settings, options = {}) {
  const originalSize = totalSize(files);
  return withFallback(
    async () =>
      result(await local.imagesToPdf(files, settings), 'images_to_pdf.pdf', {
        originalSize,
        ranBy: RAN_IN_BROWSER,
      }),
    async () =>
      result(
        await apiService.imagesToPdf(files, { ...settings, ...options }),
        'images_to_pdf.pdf',
        { originalSize, ranBy: RAN_ON_SERVER },
      ),
  );
}

// --------------------------------------------------------------------- stamp

export async function watermark(file, settings, options = {}) {
  return withFallback(
    async () =>
      result(await local.watermark(file, settings), 'watermarked.pdf', {
        originalSize: file.size,
        ranBy: RAN_IN_BROWSER,
      }),
    async () =>
      result(await apiService.watermarkPdf(file, settings, options), 'watermarked.pdf', {
        originalSize: file.size,
        ranBy: RAN_ON_SERVER,
      }),
  );
}

export async function addPageNumbers(file, settings, options = {}) {
  return withFallback(
    async () =>
      result(await local.addPageNumbers(file, settings), 'numbered.pdf', {
        originalSize: file.size,
        ranBy: RAN_IN_BROWSER,
      }),
    async () =>
      result(await apiService.addPageNumbers(file, settings, options), 'numbered.pdf', {
        originalSize: file.size,
        ranBy: RAN_ON_SERVER,
      }),
  );
}

// ------------------------------------------------------------------- extract

export async function extractText(file, options = {}) {
  return withFallback(
    async () => {
      const { pages, likelyScanned } = await local.extractText(file, options.onStep);
      return { pages, likelyScanned, ranBy: RAN_IN_BROWSER };
    },
    async () => {
      const preview = await apiService.extractTextPreview(file, options);
      return {
        pages: preview.pages,
        likelyScanned: preview.likelyScanned,
        ranBy: RAN_ON_SERVER,
      };
    },
  );
}

export function textToBlob(pages) {
  return new Blob([pages.join('\n\n')], { type: 'text/plain;charset=utf-8' });
}

export function textToDocxBlob(pages) {
  return createDocx(pages);
}

// -------------------------------------------------- server-only capabilities

/**
 * Compression stays on the server: it re-encodes the embedded image streams,
 * which pdf-lib cannot do — it can copy image XObjects but not transcode them.
 */
export async function compress(file, quality, options = {}) {
  const response = await apiService.compressPdf(file, quality, options);
  return result(response.blob, response.filename || 'compressed.pdf', {
    originalSize: response.originalSize ?? file.size,
    note: response.note,
    ranBy: RAN_ON_SERVER,
  });
}

/** Encryption also stays on the server; pdf-lib cannot write encrypted PDFs. */
export async function protect(file, settings, options = {}) {
  const blob = await apiService.protectPdf(file, settings, options);
  return result(blob, 'protected.pdf', {
    originalSize: file.size,
    ranBy: RAN_ON_SERVER,
  });
}

export async function unlock(file, password, options = {}) {
  const blob = await apiService.unlockPdf(file, password, options);
  return result(blob, 'unlocked.pdf', {
    originalSize: file.size,
    ranBy: RAN_ON_SERVER,
  });
}

export { download } from './download';
