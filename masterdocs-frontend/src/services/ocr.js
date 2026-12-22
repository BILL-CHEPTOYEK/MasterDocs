/**
 * Optical character recognition, in the browser.
 *
 * Deliberately client-side: the alternative was Tesseract's native binary plus
 * a JNI binding in the backend image, which would mean an apt-get layer in the
 * Dockerfile and a hard runtime dependency that breaks the deploy if the
 * package is ever missing. Running it here keeps the server untouched.
 *
 * tesseract.js and its language data are fetched only when OCR is actually
 * requested, so no visitor pays for them.
 */

import { openForRendering, renderPageToCanvas } from './localPdf';

/** Higher than screen resolution: OCR accuracy depends heavily on input DPI. */
const OCR_SCALE = 2.5;

let workerPromise = null;

async function getWorker(language, onStatus) {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      return createWorker(language, undefined, {
        logger: (message) => {
          if (message.status === 'recognizing text') {
            onStatus?.({ phase: 'recognize', ratio: message.progress });
          } else {
            onStatus?.({ phase: message.status, ratio: message.progress });
          }
        },
      });
    })();
  }
  return workerPromise;
}

/**
 * Recognises text on every page of a PDF.
 *
 * @param {File} file
 * @param {object} options
 * @param {string} [options.language] Tesseract language code, e.g. 'eng'
 * @param {(update: {page: number, totalPages: number, ratio: number}) => void} [options.onProgress]
 * @returns {Promise<{pages: string[]}>}
 */
export async function recognizePdf(file, { language = 'eng', onProgress } = {}) {
  const pdfDocument = await openForRendering(file);
  const totalPages = pdfDocument.numPages;
  const pages = [];

  try {
    const worker = await getWorker(language, (status) =>
      onProgress?.({
        page: pages.length + 1,
        totalPages,
        ratio: (pages.length + (status.ratio ?? 0)) / totalPages,
        phase: status.phase,
      }),
    );

    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      const canvas = await renderPageToCanvas(pdfDocument, pageNumber, OCR_SCALE);
      const { data } = await worker.recognize(canvas);
      pages.push((data.text || '').trim());
      // Canvases this large are hundreds of MB across a long document.
      canvas.width = 0;
      canvas.height = 0;
      onProgress?.({ page: pageNumber, totalPages, ratio: pageNumber / totalPages });
    }
  } finally {
    await pdfDocument.destroy();
  }

  return { pages };
}

/** Frees the worker and its loaded language data. */
export async function terminateOcr() {
  if (!workerPromise) return;
  const worker = await workerPromise;
  workerPromise = null;
  await worker.terminate();
}
