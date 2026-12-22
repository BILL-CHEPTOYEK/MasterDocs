/**
 * Client-side PDF engine.
 *
 * Everything here runs in the browser, so the common operations never upload
 * the document at all: no cold-start wait on a sleeping free-tier backend, no
 * 20 MB request ceiling, no server memory to exhaust, and the homepage's
 * "your files are never stored" claim becomes literally true rather than a
 * promise about someone else's server.
 *
 * The API path is still available and is used as a fallback (see pdfTools.js)
 * for anything that genuinely needs server-side work.
 */

// A plain `?url` import: Vite resolves it to a hashed asset path at build time
// and the string is all that lands in this chunk.
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

import { createZip } from '../lib/zip';
import { parsePageList, parseRanges } from '../lib/pageRanges';

/** Thrown when a document needs a password before it can be touched. */
export class EncryptedPdfError extends Error {
  constructor() {
    super('This PDF is password protected. Unlock it first.');
  }
}

export class UnreadablePdfError extends Error {
  constructor(name) {
    super(`${name || 'That file'} could not be read as a PDF. It may be corrupt.`);
  }
}

// Both libraries are large and only some routes need them, so they load on
// first use and are cached for the rest of the session.
let pdfLibPromise;
let pdfJsPromise;

function loadPdfLib() {
  if (!pdfLibPromise) pdfLibPromise = import('pdf-lib');
  return pdfLibPromise;
}

async function loadPdfJs() {
  if (!pdfJsPromise) {
    pdfJsPromise = (async () => {
      const pdfjs = await import('pdfjs-dist');
      // Bundled locally rather than pulled from a CDN, so rendering keeps
      // working offline and behind strict content-security policies.
      pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      return pdfjs;
    })();
  }
  return pdfJsPromise;
}

async function readBytes(file) {
  return new Uint8Array(await file.arrayBuffer());
}

async function openDocument(file) {
  const { PDFDocument } = await loadPdfLib();
  let bytes;
  try {
    bytes = await readBytes(file);
  } catch {
    throw new UnreadablePdfError(file?.name);
  }

  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (error) {
    if (String(error?.message || '').toLowerCase().includes('encrypt')) {
      throw new EncryptedPdfError();
    }
    throw new UnreadablePdfError(file?.name);
  }
}

function toPdfBlob(bytes) {
  return new Blob([bytes], { type: 'application/pdf' });
}

/** Zero-based page indices for an inclusive 1-based range. */
function indicesFor(start, end) {
  const indices = [];
  for (let page = start; page <= end; page += 1) indices.push(page - 1);
  return indices;
}

export async function getPageCount(file) {
  const pdf = await openDocument(file);
  return pdf.getPageCount();
}

export async function getDocumentInfo(file) {
  const pdf = await openDocument(file);
  const first = pdf.getPageCount() > 0 ? pdf.getPage(0) : null;
  return {
    pageCount: pdf.getPageCount(),
    title: pdf.getTitle() || null,
    width: first ? first.getWidth() : null,
    height: first ? first.getHeight() : null,
  };
}

export async function merge(files) {
  const { PDFDocument } = await loadPdfLib();
  const merged = await PDFDocument.create();

  for (const file of files) {
    const source = await openDocument(file);
    const pages = await merged.copyPages(source, source.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }

  return toPdfBlob(await merged.save());
}

export async function extractPages(file, expression) {
  const { PDFDocument } = await loadPdfLib();
  const source = await openDocument(file);
  const pageNumbers = parsePageList(expression, source.getPageCount());

  const output = await PDFDocument.create();
  const copied = await output.copyPages(
    source,
    pageNumbers.map((page) => page - 1),
  );
  copied.forEach((page) => output.addPage(page));

  return toPdfBlob(await output.save());
}

export async function splitByRanges(file, expression) {
  const { PDFDocument } = await loadPdfLib();
  const source = await openDocument(file);
  const ranges = parseRanges(expression, source.getPageCount());

  const entries = [];
  for (let i = 0; i < ranges.length; i += 1) {
    const { start, end } = ranges[i];
    const part = await PDFDocument.create();
    const copied = await part.copyPages(source, indicesFor(start, end));
    copied.forEach((page) => part.addPage(page));
    entries.push({
      name: `split_${i + 1}_pages_${start}-${end}.pdf`,
      data: await part.save(),
    });
  }

  return createZip(entries);
}

export async function splitEveryPage(file, onProgress) {
  const { PDFDocument } = await loadPdfLib();
  const source = await openDocument(file);
  const total = source.getPageCount();

  const entries = [];
  for (let index = 0; index < total; index += 1) {
    const part = await PDFDocument.create();
    const [page] = await part.copyPages(source, [index]);
    part.addPage(page);
    entries.push({ name: `page_${index + 1}.pdf`, data: await part.save() });
    onProgress?.((index + 1) / total);
  }

  return createZip(entries);
}

export async function rotatePages(file, pageNumbers, degreesToAdd) {
  const { degrees } = await loadPdfLib();
  const pdf = await openDocument(file);
  const targets =
    pageNumbers && pageNumbers.length > 0
      ? pageNumbers
      : pdf.getPageIndices().map((index) => index + 1);

  for (const pageNumber of targets) {
    const page = pdf.getPage(pageNumber - 1);
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + degreesToAdd + 360) % 360));
  }

  return toPdfBlob(await pdf.save());
}

export async function deletePages(file, pageNumbers) {
  const pdf = await openDocument(file);
  const total = pdf.getPageCount();
  const doomed = [...new Set(pageNumbers)].sort((a, b) => b - a);

  if (doomed.length >= total) {
    throw new Error('That would delete every page. A PDF must keep at least one.');
  }
  // Descending, so each removal cannot shift the index of the next.
  doomed.forEach((pageNumber) => pdf.removePage(pageNumber - 1));

  return toPdfBlob(await pdf.save());
}

export async function reorderPages(file, order) {
  const { PDFDocument } = await loadPdfLib();
  const source = await openDocument(file);

  if (order.length !== source.getPageCount()) {
    throw new Error(
      `The new order must list all ${source.getPageCount()} pages; got ${order.length}.`,
    );
  }

  const output = await PDFDocument.create();
  const copied = await output.copyPages(
    source,
    order.map((page) => page - 1),
  );
  copied.forEach((page) => output.addPage(page));

  return toPdfBlob(await output.save());
}

/**
 * Images to PDF. JPEG and PNG embed directly; anything else the browser can
 * decode is re-encoded to PNG through a canvas first.
 */
export async function imagesToPdf(files, { pageSize = 'fit', margin = 0 } = {}) {
  const { PDFDocument } = await loadPdfLib();
  const pdf = await PDFDocument.create();

  const FIXED_SIZES = {
    a4: [595.28, 841.89],
    letter: [612, 792],
  };

  for (const file of files) {
    const bytes = await readBytes(file);
    let image;
    if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
      image = await pdf.embedJpg(bytes);
    } else if (file.type === 'image/png') {
      image = await pdf.embedPng(bytes);
    } else {
      image = await pdf.embedPng(await transcodeToPng(file));
    }

    const box = FIXED_SIZES[pageSize] ?? [image.width, image.height];
    const page = pdf.addPage(box);

    const availableWidth = box[0] - margin * 2;
    const availableHeight = box[1] - margin * 2;
    const scale = Math.min(availableWidth / image.width, availableHeight / image.height);
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;

    page.drawImage(image, {
      x: (box[0] - drawWidth) / 2,
      y: (box[1] - drawHeight) / 2,
      width: drawWidth,
      height: drawHeight,
    });
  }

  return toPdfBlob(await pdf.save());
}

async function transcodeToPng(file) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  bitmap.close?.();

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error(`${file.name} could not be converted.`);
  return new Uint8Array(await blob.arrayBuffer());
}

// ------------------------------------------------------------------ stamping

/**
 * The standard-14 fonts use WinAnsi encoding and pdf-lib throws on anything
 * outside it. Dropping those characters beats failing over a single emoji.
 */
export function sanitizeStampText(text) {
  return [...(text ?? '')]
    .map((character) => {
      const code = character.codePointAt(0);
      if (code === 10 || code === 13 || code === 9) return ' ';
      if (code >= 32 && code <= 126) return character;
      if (code >= 160 && code <= 255) return character;
      return '';
    })
    .join('')
    .trim();
}

export async function watermark(file, { text, opacity = 0.3, fontSize = 48, rotation = 45 }) {
  const { StandardFonts, degrees, rgb } = await loadPdfLib();
  const safeText = sanitizeStampText(text);
  if (!safeText) {
    throw new Error('That text uses characters the built-in fonts cannot draw.');
  }

  const pdf = await openDocument(file);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const textWidth = font.widthOfTextAtSize(safeText, fontSize);
  const radians = (rotation * Math.PI) / 180;

  for (const page of pdf.getPages()) {
    const { width, height } = page.getSize();
    // pdf-lib rotates around the anchor, so offset the anchor back along the
    // rotated baseline to land the middle of the string at the page centre.
    page.drawText(safeText, {
      x: width / 2 - (textWidth / 2) * Math.cos(radians) + (fontSize / 3) * Math.sin(radians),
      y: height / 2 - (textWidth / 2) * Math.sin(radians) - (fontSize / 3) * Math.cos(radians),
      size: fontSize,
      font,
      color: rgb(0.51, 0.51, 0.51),
      opacity,
      rotate: degrees(rotation),
    });
  }

  return toPdfBlob(await pdf.save());
}

const NUMBER_MARGIN = 36;

export async function addPageNumbers(
  file,
  { format = '{n}', position = 'bottom-center', startAt = 1, fontSize = 11 },
) {
  const { StandardFonts, rgb } = await loadPdfLib();
  const pdf = await openDocument(file);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = pdf.getPages();

  pages.forEach((page, index) => {
    const label = sanitizeStampText(
      format
        .replaceAll('{n}', String(startAt + index))
        .replaceAll('{total}', String(pages.length)),
    );
    if (!label) return;

    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(label, fontSize);

    const x = position.endsWith('left')
      ? NUMBER_MARGIN
      : position.endsWith('right')
        ? width - NUMBER_MARGIN - textWidth
        : (width - textWidth) / 2;
    const y = position.startsWith('top')
      ? height - NUMBER_MARGIN
      : NUMBER_MARGIN - fontSize;

    page.drawText(label, { x, y, size: fontSize, font, color: rgb(0.25, 0.25, 0.25) });
  });

  return toPdfBlob(await pdf.save());
}

// ------------------------------------------------------------------ rendering

/** Opens a document with pdf.js, which is what can rasterise pages. */
export async function openForRendering(file) {
  const pdfjs = await loadPdfJs();
  const bytes = await readBytes(file);
  try {
    return await pdfjs.getDocument({ data: bytes }).promise;
  } catch (error) {
    if (error?.name === 'PasswordException') throw new EncryptedPdfError();
    throw new UnreadablePdfError(file?.name);
  }
}

/**
 * Renders one page to a canvas.
 *
 * @param {number} scale 1 ≈ 72 DPI; thumbnails use ~0.3, OCR wants ~2.5
 */
export async function renderPageToCanvas(pdfDocument, pageNumber, scale) {
  const page = await pdfDocument.getPage(pageNumber);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  await page.render({
    canvasContext: canvas.getContext('2d'),
    viewport,
  }).promise;

  page.cleanup();
  return canvas;
}

export async function renderPageToDataUrl(pdfDocument, pageNumber, scale = 0.35) {
  const canvas = await renderPageToCanvas(pdfDocument, pageNumber, scale);
  return canvas.toDataURL('image/png');
}

/** Renders every page to an image and returns them zipped. */
export async function pdfToImages(file, { format = 'png', dpi = 150 } = {}, onProgress) {
  const pdfDocument = await openForRendering(file);
  const scale = dpi / 72;
  const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';

  const entries = [];
  for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
    const canvas = await renderPageToCanvas(pdfDocument, pageNumber, scale);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, mime, 0.92));
    entries.push({
      name: `page_${pageNumber}.${format}`,
      data: new Uint8Array(await blob.arrayBuffer()),
    });
    onProgress?.(pageNumber / pdfDocument.numPages);
  }

  await pdfDocument.destroy();
  return createZip(entries);
}

/** Plain-text extraction, used to detect scans before offering OCR. */
export async function extractText(file, onProgress) {
  const pdfDocument = await openForRendering(file);
  const pages = [];

  for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
    const page = await pdfDocument.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => item.str).join(' ').replace(/\s+/g, ' ').trim());
    page.cleanup();
    onProgress?.(pageNumber / pdfDocument.numPages);
  }

  await pdfDocument.destroy();
  return {
    pages,
    likelyScanned: pages.length > 0 && pages.every((text) => text.length < 16),
  };
}
