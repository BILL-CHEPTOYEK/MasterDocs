import { createZip } from './zip';

/**
 * Builds a minimal WordprocessingML (.docx) package in the browser.
 *
 * Mirrors DocxWriter.java so the client-side and server-side extract paths
 * produce the same document. A .docx is a ZIP of XML parts, so no library is
 * needed beyond the ZIP writer we already have.
 */

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

const DOCUMENT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;

/**
 * Escapes XML metacharacters and strips characters that are illegal in XML 1.0;
 * leaving them in makes Word reject the whole package as corrupt.
 */
function escapeXml(text) {
  let out = '';
  for (const character of text) {
    const code = character.codePointAt(0);
    switch (character) {
      case '&':
        out += '&amp;';
        break;
      case '<':
        out += '&lt;';
        break;
      case '>':
        out += '&gt;';
        break;
      case '"':
        out += '&quot;';
        break;
      case "'":
        out += '&apos;';
        break;
      case '\t':
        out += '    ';
        break;
      default:
        if (
          code === 0x9 ||
          code === 0xa ||
          code === 0xd ||
          (code >= 0x20 && code <= 0xd7ff) ||
          (code >= 0xe000 && code <= 0xfffd) ||
          code >= 0x10000
        ) {
          out += character;
        }
    }
  }
  return out;
}

/**
 * @param {string[]} pages one entry per source page; a page break is inserted
 *   between consecutive entries
 * @returns {Blob} a .docx file
 */
export function createDocx(pages) {
  const body = pages
    .map((pageText, index) => {
      const paragraphs = pageText
        .split('\n')
        .map(
          (line) =>
            `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`,
        )
        .join('');
      const pageBreak =
        index > 0 ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '';
      return pageBreak + paragraphs;
    })
    .join('');

  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${body}<w:sectPr/></w:body>
</w:document>`;

  const encoder = new TextEncoder();
  const zip = createZip([
    { name: '[Content_Types].xml', data: encoder.encode(CONTENT_TYPES) },
    { name: '_rels/.rels', data: encoder.encode(ROOT_RELS) },
    { name: 'word/_rels/document.xml.rels', data: encoder.encode(DOCUMENT_RELS) },
    { name: 'word/document.xml', data: encoder.encode(document) },
  ]);

  return new Blob([zip], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
