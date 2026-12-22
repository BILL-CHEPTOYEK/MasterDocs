# MasterDocs — PDF Management Application

### Open source PDF tools

Nine PDF tools built with a Spring Boot backend and a React frontend. Most of
them run **entirely in the browser** — the document is never uploaded.

## Features

| Tool | What it does | Where it runs |
|---|---|---|
| **Merge** | Combine multiple PDFs into one | Browser |
| **Split** | Split by ranges, per page, or pick pages visually | Browser |
| **Organize** | Rotate, delete and reorder pages with thumbnails | Browser |
| **Compress** | Shrink file size while keeping text selectable | Server |
| **PDF to image** | Render pages to PNG/JPG at 72–300 DPI | Browser |
| **Image to PDF** | JPG, PNG, WEBP, GIF, BMP → one PDF | Browser |
| **Watermark** | Stamp rotated text across every page | Browser |
| **Page numbers** | Numbering in any corner, custom format | Browser |
| **Protect / unlock** | AES-256 document password, with permissions | Server |
| **Extract text** | Text as `.txt` or `.docx`, with OCR for scans | Browser |

### Why browser-side

`pdf-lib` and `pdf.js` do the work locally, which means:

- no cold-start wait while a free-tier backend wakes up,
- no 20 MB upload ceiling and no server memory to exhaust,
- "your files are never stored" is literally true, not a promise about a server.

Compression and encryption are the two exceptions — they need image transcoding
and PDF encryption, which the browser libraries cannot do. Every browser-side
operation also has a server fallback, used automatically if the local path
fails on an unusual document.

### Compression, specifically

The default `auto` mode recompresses **embedded images** and leaves text,
vectors, links, bookmarks and form fields untouched, so the output is still a
real text document. The old behaviour — flattening every page to a bitmap — is
still available as `rasterize` for scanned documents, but it is opt-in and
clearly labelled, because it destroys selectable text.

Either mode is guaranteed never to return a file larger than the input: if the
result would grow, the original is returned unchanged with a note explaining
why.

## Tech Stack

### Frontend
- **React 19** with **React Router 7**
- **Vite 7** build tooling
- **Tailwind CSS 3**
- **pdf-lib** — document editing in the browser
- **pdfjs-dist** — page rendering and thumbnails (worker bundled locally)
- **tesseract.js** — OCR, lazily loaded only when used
- **Vitest** — unit tests

### Backend
- **Spring Boot 4.0.2** on **Java 17**
- **Apache PDFBox 2.0.29**
- **Maven**
- **JUnit 5** — 81 tests

## Project Structure

```
masterdocs/
├── masterdocs-frontend/
│   ├── src/
│   │   ├── components/        # Tool pages
│   │   │   └── ui/            # Shared kit: dropzone, file list, thumbnails…
│   │   ├── hooks/             # useToolRun, usePageSelection, useSeo
│   │   ├── lib/               # tools catalogue, page ranges, zip, docx, bytes
│   │   └── services/
│   │       ├── localPdf.js    # Browser PDF engine (pdf-lib + pdf.js)
│   │       ├── pdfTools.js    # Local-first façade with server fallback
│   │       ├── apiService.js  # HTTP layer with upload progress
│   │       └── ocr.js         # Lazy tesseract.js wrapper
│   └── public/                # favicon, robots.txt, sitemap.xml
│
└── masterdocs-backend/
    └── src/main/java/com/masterdocs/masterdocs/
        ├── common/            # Validation, error handling, downloads
        │   ├── PdfFiles.java            # Upload checks + page parsing
        │   ├── GlobalExceptionHandler.java
        │   ├── ApiError.java / ApiException.java
        │   └── Downloads.java
        ├── config/            # CORS + rate limiting
        ├── pdfmerge/ pdfsplit/ pdfcompress/
        ├── pdftoimage/ imagetopdf/
        ├── pdforganize/ pdfsecurity/ pdfstamp/ pdfextract/
        └── controllers/       # Root + /api/health
```

## Setup

### Prerequisites

- **Node.js 20.19+** (Vite 7 requires it)
- **Java 17+**
- **Maven** (or use the bundled `./mvnw`)

### Backend

```bash
cd masterdocs-backend
./mvnw clean verify     # build and run the tests
./mvnw spring-boot:run  # starts on :8080
```

### Frontend

```bash
cd masterdocs-frontend
npm install
npm run dev             # starts on :5173
```

> **Note:** `src/services/apiService.js` points at the deployed API. To develop
> against a local backend, change `API_BASE_URL` to
> `http://localhost:8080/api`. `WebConfig.java` already allows
> `http://localhost:5173` as an origin.

### Tests

```bash
cd masterdocs-backend  && ./mvnw test   # 81 JUnit tests
cd masterdocs-frontend && npm test      # 22 Vitest tests
npm run lint
```

CI runs all of the above on every push and pull request
(`.github/workflows/ci.yml`).

## API

Full specification: [`openapi.yaml`](masterdocs-backend/src/main/resources/static/openapi.yaml),
also served at `/openapi.yaml`.

All endpoints accept `multipart/form-data`. Errors share one shape:

```json
{
  "status": 400,
  "code": "INVALID_PAGE_RANGE",
  "message": "Pages are numbered from 1, so '0-5' is not valid.",
  "path": "/api/pdfsplit/split-by-ranges",
  "timestamp": "2026-12-22T14:05:00Z"
}
```

`code` is stable and machine-readable; `message` is safe to show users.

### Limits

| Limit | Value | Where |
|---|---|---|
| Upload size | 20 MB | `application.properties` |
| Pages per document | 2000 | `PdfFiles.MAX_PAGES` |
| Files per ZIP | 500 | `PdfFiles.MAX_OUTPUT_FILES` |
| Requests per minute | 60 per client | `masterdocs.rate-limit.requests-per-minute` |

Browser-side operations are not subject to the upload or page limits.

## Troubleshooting

### CORS errors
Add your frontend origin to the allowed list in `WebConfig.java`.

### "This PDF is password protected"
Unlock it first with the Protect tool (Remove password), then retry.

### Compression returned the original file
That is intentional: the document had nothing left to compress, and returning
a larger file would be worse than returning nothing. The note on the result
panel says so explicitly.

### OCR is slow
OCR renders each page at 2.5× and runs recognition on your device. Expect a few
seconds per page, and a one-time language-model download on first use.

## Roadmap

- [ ] Drag-and-drop reordering (currently arrow buttons)
- [ ] Sign PDF / add an image signature
- [ ] Compare two PDFs
- [ ] Searchable-PDF output from OCR (text layer over the scan)
- [ ] Move `API_BASE_URL` to a Vite env var
- [ ] Add the backend service to `render.yaml`

## Contributing

Issues and pull requests are welcome.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Make sure `./mvnw test`, `npm test` and `npm run lint` all pass
4. Open a pull request

## License

[MIT](LICENSE).
