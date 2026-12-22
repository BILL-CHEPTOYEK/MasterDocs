/**
 * Server-side upload ceiling, mirroring spring.servlet.multipart.max-file-size.
 *
 * Only applies to operations that must reach the API (compress, protect,
 * unlock). Anything processed in the browser has no such limit, so the dropzone
 * takes this as an option rather than enforcing it everywhere.
 */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

/** Matches PdfFiles.MAX_PAGES on the server. */
export const MAX_PAGES = 2000;
