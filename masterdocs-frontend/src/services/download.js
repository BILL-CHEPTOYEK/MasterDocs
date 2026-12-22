/** Triggers a browser download for a Blob. */
export function download(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Revoking synchronously can cancel the download in some browsers, so give
  // the navigation a moment to start.
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}
