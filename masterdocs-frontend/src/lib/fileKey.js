/**
 * Identity for a picked file, stable across reordering and removal.
 *
 * Using the array index as a React key makes the list reuse the wrong row once
 * items can move or be deleted.
 */
export const fileKey = (file) => `${file.name}:${file.size}:${file.lastModified}`;
