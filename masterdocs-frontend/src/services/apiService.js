const API_BASE_URL = 'https://masterdocs.onrender.com/api';

/** An error the server described, carrying its machine-readable code. */
export class ApiError extends Error {
  constructor(message, { code, status } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

const GENERIC_FAILURE =
  'The server could not complete that request. Please try again.';

/**
 * Reads the structured {code, message} body the API now returns.
 *
 * Previously every failure surfaced as a hardcoded string in the component, so
 * useful detail like "page 50 but the document has only 12" was discarded.
 */
async function toApiError(status, rawBody) {
  if (rawBody) {
    try {
      const parsed = JSON.parse(rawBody);
      if (parsed?.message) {
        return new ApiError(parsed.message, { code: parsed.code, status });
      }
    } catch {
      // Not JSON — fall through to the generic message.
    }
  }
  if (status === 429) {
    return new ApiError('Too many requests. Please wait a moment and try again.', {
      code: 'RATE_LIMITED',
      status,
    });
  }
  if (status === 413) {
    return new ApiError('That file is larger than the 20 MB server limit.', {
      code: 'FILE_TOO_LARGE',
      status,
    });
  }
  return new ApiError(GENERIC_FAILURE, { status });
}

/**
 * POSTs multipart form data and resolves to a Blob.
 *
 * Uses XMLHttpRequest rather than fetch because fetch still cannot report
 * upload progress, and a large upload over a slow link otherwise looks like a
 * frozen spinner.
 */
function postForBlob(path, formData, { onProgress, signal } = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}${path}`);
    xhr.responseType = 'blob';

    if (onProgress) {
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          onProgress({ phase: 'upload', ratio: event.loaded / event.total });
        }
      });
      xhr.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          onProgress({ phase: 'download', ratio: event.loaded / event.total });
        }
      });
    }

    xhr.addEventListener('load', async () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({
          blob: xhr.response,
          originalSize: Number(xhr.getResponseHeader('X-Original-Size')) || null,
          note: xhr.getResponseHeader('X-Result-Note') || null,
          filename: filenameFrom(xhr.getResponseHeader('Content-Disposition')),
        });
        return;
      }
      // The body is a Blob because responseType was set before we knew it
      // would be an error document.
      const text = xhr.response instanceof Blob ? await xhr.response.text() : '';
      reject(await toApiError(xhr.status, text));
    });

    xhr.addEventListener('error', () =>
      reject(
        new ApiError(
          'Could not reach the server. Check your connection and try again.',
          { code: 'NETWORK' },
        ),
      ),
    );
    xhr.addEventListener('timeout', () =>
      reject(new ApiError('The request timed out.', { code: 'TIMEOUT' })),
    );
    xhr.addEventListener('abort', () =>
      reject(new ApiError('Cancelled.', { code: 'ABORTED' })),
    );

    if (signal) {
      if (signal.aborted) {
        xhr.abort();
        return;
      }
      signal.addEventListener('abort', () => xhr.abort(), { once: true });
    }

    xhr.send(formData);
  });
}

async function postForJson(path, formData, options) {
  const { blob } = await postForBlob(path, formData, options);
  return JSON.parse(await blob.text());
}

function filenameFrom(contentDisposition) {
  if (!contentDisposition) return null;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition);
  if (utf8) return decodeURIComponent(utf8[1]);
  const plain = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return plain ? plain[1] : null;
}

function form(fields) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      value.forEach((item) => formData.append(key, item));
    } else {
      formData.append(key, value);
    }
  }
  return formData;
}

class ApiService {
  // ---------------------------------------------------------------- merge
  async mergePdfs(files, options) {
    const { blob } = await postForBlob('/pdfmerge/merge', form({ files }), options);
    return blob;
  }

  // ---------------------------------------------------------------- split
  async splitPdfByRanges(file, ranges, options) {
    const { blob } = await postForBlob(
      '/pdfsplit/split-by-ranges',
      form({ file, ranges }),
      options,
    );
    return blob;
  }

  async splitPdfEveryPage(file, options) {
    const { blob } = await postForBlob(
      '/pdfsplit/split-every-page',
      form({ file }),
      options,
    );
    return blob;
  }

  async extractPages(file, pages, options) {
    const { blob } = await postForBlob(
      '/pdfsplit/extract-pages',
      form({ file, pages }),
      options,
    );
    return blob;
  }

  async getPageCount(file, options) {
    return postForJson('/pdfsplit/page-count', form({ file }), options);
  }

  async getInfo(file, options) {
    return postForJson('/pdfsplit/info', form({ file }), options);
  }

  // ------------------------------------------------------------- compress
  /** Resolves to {blob, originalSize, note} so the UI can show before/after. */
  async compressPdf(file, quality, options = {}) {
    const { mode = 'auto', ...transport } = options;
    return postForBlob(
      '/pdfcompress/compress',
      form({ file, quality, mode }),
      transport,
    );
  }

  // -------------------------------------------------------------- convert
  async pdfToImages(file, format, dpi, options) {
    const { blob } = await postForBlob(
      '/pdftoimage/convert',
      form({ file, format, dpi }),
      options,
    );
    return blob;
  }

  async imagesToPdf(files, options = {}) {
    const { pageSize, landscape, margin, ...transport } = options;
    const { blob } = await postForBlob(
      '/imagetopdf/convert',
      form({ files, pageSize, landscape, margin }),
      transport,
    );
    return blob;
  }

  // ------------------------------------------------------------- organize
  async rotatePages(file, pages, degrees, options) {
    const { blob } = await postForBlob(
      '/pdforganize/rotate',
      form({ file, pages, degrees }),
      options,
    );
    return blob;
  }

  async deletePages(file, pages, options) {
    const { blob } = await postForBlob(
      '/pdforganize/delete-pages',
      form({ file, pages }),
      options,
    );
    return blob;
  }

  async reorderPages(file, order, options) {
    const { blob } = await postForBlob(
      '/pdforganize/reorder-pages',
      form({ file, order }),
      options,
    );
    return blob;
  }

  // ------------------------------------------------------------- security
  async protectPdf(file, { password, ownerPassword, allowPrinting, allowCopying }, options) {
    const { blob } = await postForBlob(
      '/pdfsecurity/protect',
      form({ file, password, ownerPassword, allowPrinting, allowCopying }),
      options,
    );
    return blob;
  }

  async unlockPdf(file, password, options) {
    const { blob } = await postForBlob(
      '/pdfsecurity/unlock',
      form({ file, password }),
      options,
    );
    return blob;
  }

  // ---------------------------------------------------------------- stamp
  async watermarkPdf(file, { text, opacity, fontSize, rotation }, options) {
    const { blob } = await postForBlob(
      '/pdfstamp/watermark',
      form({ file, text, opacity, fontSize, rotation }),
      options,
    );
    return blob;
  }

  async addPageNumbers(file, { format, position, startAt, fontSize }, options) {
    const { blob } = await postForBlob(
      '/pdfstamp/page-numbers',
      form({ file, format, position, startAt, fontSize }),
      options,
    );
    return blob;
  }

  // -------------------------------------------------------------- extract
  async extractTextPreview(file, options) {
    return postForJson('/pdfextract/preview', form({ file }), options);
  }

  async extractTextFile(file, options) {
    const { blob } = await postForBlob('/pdfextract/text', form({ file }), options);
    return blob;
  }

  async extractDocx(file, options) {
    const { blob } = await postForBlob('/pdfextract/docx', form({ file }), options);
    return blob;
  }

  // --------------------------------------------------------------- helpers
  downloadBlob(blob, filename = 'download.pdf') {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Revoking immediately can cancel the download in some browsers, so give
    // the navigation a tick to start.
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  }
}

export default new ApiService();
