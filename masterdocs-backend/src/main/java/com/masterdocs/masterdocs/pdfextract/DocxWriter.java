package com.masterdocs.masterdocs.pdfextract;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Writes a minimal but valid WordprocessingML (.docx) package.
 *
 * A .docx is just a ZIP of XML parts, so the four parts Word requires are
 * assembled by hand. This avoids pulling in Apache POI — roughly 15 MB of
 * transitive dependencies — for what is a page of markup.
 */
final class DocxWriter {

    private static final String CONTENT_TYPES = """
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
              <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
              <Default Extension="xml" ContentType="application/xml"/>
              <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
            </Types>
            """;

    private static final String ROOT_RELS = """
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
              <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
            </Relationships>
            """;

    private static final String DOCUMENT_RELS = """
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>
            """;

    private DocxWriter() {
    }

    /**
     * @param pages one entry per source PDF page; a page break is inserted
     *              between consecutive entries
     */
    static byte[] write(List<String> pages) throws IOException {
        StringBuilder body = new StringBuilder();
        for (int i = 0; i < pages.size(); i++) {
            if (i > 0) {
                body.append("<w:p><w:r><w:br w:type=\"page\"/></w:r></w:p>");
            }
            for (String line : pages.get(i).split("\n", -1)) {
                body.append("<w:p><w:r><w:t xml:space=\"preserve\">")
                        .append(escape(line))
                        .append("</w:t></w:r></w:p>");
            }
        }

        String document = """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
                  <w:body>%s<w:sectPr/></w:body>
                </w:document>
                """.formatted(body);

        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        try (ZipOutputStream zos = new ZipOutputStream(baos)) {
            put(zos, "[Content_Types].xml", CONTENT_TYPES);
            put(zos, "_rels/.rels", ROOT_RELS);
            put(zos, "word/_rels/document.xml.rels", DOCUMENT_RELS);
            put(zos, "word/document.xml", document);
        }
        return baos.toByteArray();
    }

    private static void put(ZipOutputStream zos, String name, String content) throws IOException {
        zos.putNextEntry(new ZipEntry(name));
        zos.write(content.getBytes(StandardCharsets.UTF_8));
        zos.closeEntry();
    }

    /**
     * Escapes XML metacharacters and drops control characters, which are illegal
     * in XML 1.0 and would make Word reject the whole document as corrupt.
     */
    private static String escape(String text) {
        StringBuilder out = new StringBuilder(text.length());
        for (char c : text.toCharArray()) {
            switch (c) {
                case '&' -> out.append("&amp;");
                case '<' -> out.append("&lt;");
                case '>' -> out.append("&gt;");
                case '"' -> out.append("&quot;");
                case '\'' -> out.append("&apos;");
                case '\t' -> out.append("    ");
                default -> {
                    if (c == 0x9 || c == 0xA || c == 0xD
                            || (c >= 0x20 && c <= 0xD7FF)
                            || (c >= 0xE000 && c <= 0xFFFD)) {
                        out.append(c);
                    }
                }
            }
        }
        return out.toString();
    }
}
