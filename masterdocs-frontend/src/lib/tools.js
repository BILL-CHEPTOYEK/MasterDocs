/**
 * Single source of truth for the tool catalogue.
 *
 * The navbar, the homepage grid, the router and the sitemap all read from here,
 * so adding a tool cannot leave one of them behind.
 */
export const TOOLS = [
  {
    path: '/merge',
    title: 'Merge PDF',
    short: 'Merge',
    description: 'Combine multiple PDF files into a single document',
    icon: 'M9 13h6m-3-3v6m5 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
    primary: true,
  },
  {
    path: '/split',
    title: 'Split PDF',
    short: 'Split',
    description: 'Extract pages or split a PDF into multiple files',
    icon: 'M8 7h12M8 12h12m-12 5h12M3 7h.01M3 12h.01M3 17h.01',
    primary: true,
  },
  {
    path: '/organize',
    title: 'Organize pages',
    short: 'Organize',
    description: 'Rotate, delete and reorder pages visually',
    icon: 'M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z',
    primary: true,
  },
  {
    path: '/compress',
    title: 'Compress PDF',
    short: 'Compress',
    description: 'Reduce file size while keeping text selectable',
    icon: 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4',
    primary: true,
  },
  {
    path: '/pdf-to-image',
    title: 'PDF to image',
    short: 'PDF to Image',
    description: 'Convert PDF pages into PNG or JPG images',
    icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
  },
  {
    path: '/image-to-pdf',
    title: 'Image to PDF',
    short: 'Image to PDF',
    description: 'Turn JPG, PNG and WEBP images into a PDF',
    icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  },
  {
    path: '/watermark',
    title: 'Watermark & numbers',
    short: 'Watermark',
    description: 'Stamp text across pages or add page numbers',
    icon: 'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2zm2-10h6m-6 4h6',
  },
  {
    path: '/protect',
    title: 'Protect PDF',
    short: 'Protect',
    description: 'Add or remove a document password',
    icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z',
  },
  {
    path: '/extract',
    title: 'Extract text & OCR',
    short: 'Extract text',
    description: 'Get text as .txt or Word, with OCR for scans',
    icon: 'M9 12h6m-6 4h6m-7 5h8a2 2 0 002-2V7a2 2 0 00-2-2h-2.586a1 1 0 01-.707-.293l-1.414-1.414A1 1 0 0010.586 3H8a2 2 0 00-2 2v14a2 2 0 002 2z',
  },
];

export const PRIMARY_TOOLS = TOOLS.filter((tool) => tool.primary);
export const SECONDARY_TOOLS = TOOLS.filter((tool) => !tool.primary);

/** Route segments the SPA owns; vite.config.js emits an index.html per entry. */
export const TOOL_PATHS = TOOLS.map((tool) => tool.path);
