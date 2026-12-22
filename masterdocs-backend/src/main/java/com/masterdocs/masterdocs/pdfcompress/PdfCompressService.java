package com.masterdocs.masterdocs.pdfcompress;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.common.PdfFiles;
import org.apache.pdfbox.cos.COSBase;
import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.PDResources;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.PDXObject;
import org.apache.pdfbox.pdmodel.graphics.form.PDFormXObject;
import org.apache.pdfbox.pdmodel.graphics.image.JPEGFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.IdentityHashMap;
import java.util.Locale;
import java.util.Set;

@Service
public class PdfCompressService {

    private static final Logger log = LoggerFactory.getLogger(PdfCompressService.class);

    /** Below this pixel count, re-encoding costs more bytes than it saves. */
    private static final long MIN_PIXELS_TO_RECOMPRESS = 100L * 100L;

    /** Decoding beyond this would blow the heap before anything is gained. */
    private static final long MAX_PIXELS_TO_DECODE = 40_000_000L;

    public enum Mode {
        /** Recompress embedded images, leave text/vectors as real objects. */
        AUTO,
        /** Flatten every page to a bitmap. Destroys text; opt-in only. */
        RASTERIZE
    }

    public record Result(byte[] body, long originalSize, String note) {
        public long resultSize() {
            return body.length;
        }
    }

    public Result compress(MultipartFile file, float quality, String modeName) throws IOException {
        PdfFiles.requirePdf(file, "file");
        float clamped = clampQuality(quality);
        Mode mode = parseMode(modeName);

        byte[] original = file.getBytes();
        byte[] output = switch (mode) {
            case AUTO -> compressImages(file, clamped);
            case RASTERIZE -> rasterize(file, clamped);
        };

        // The guarantee the previous implementation lacked: never hand back
        // something larger than what was uploaded. A text-only PDF has no images
        // to shrink, and the old rasterising path reliably inflated those.
        if (output.length >= original.length) {
            return new Result(original, original.length,
                    mode == Mode.AUTO
                            ? "Already optimised — returned the original, unchanged."
                            : "Rasterising would have made this file larger; returned the original.");
        }

        long saved = original.length - output.length;
        long percent = Math.round(100.0 * saved / original.length);
        return new Result(output, original.length,
                "Reduced by " + percent + "% (text and links preserved).");
    }

    /**
     * Downsamples and re-encodes embedded raster images in place.
     *
     * Text, vector art, links, bookmarks and form fields are untouched, because
     * only image XObjects are replaced — the page content streams that reference
     * them keep working unchanged.
     */
    private byte[] compressImages(MultipartFile file, float quality) throws IOException {
        PDDocument document = PdfFiles.load(file);
        try {
            Set<COSBase> visited = Collections.newSetFromMap(new IdentityHashMap<>());
            int replaced = 0;
            for (PDPage page : document.getPages()) {
                replaced += recompressResources(document, page.getResources(), quality, visited, 0);
            }
            log.debug("Recompressed {} image(s) at quality {}", replaced, quality);

            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            document.save(baos);
            return baos.toByteArray();
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    /**
     * @param depth guards against form XObjects that reference each other; the
     *              PDF spec permits the graph, so a naive walk can recurse forever.
     */
    private int recompressResources(PDDocument document, PDResources resources, float quality,
                                    Set<COSBase> visited, int depth) {
        if (resources == null || depth > 8 || !visited.add(resources.getCOSObject())) {
            return 0;
        }

        int replaced = 0;
        for (COSName name : resources.getXObjectNames()) {
            try {
                PDXObject xObject = resources.getXObject(name);
                if (xObject instanceof PDFormXObject form) {
                    replaced += recompressResources(document, form.getResources(), quality,
                            visited, depth + 1);
                } else if (xObject instanceof PDImageXObject image
                        && visited.add(image.getCOSObject())
                        && recompressImage(document, resources, name, image, quality)) {
                    replaced++;
                }
            } catch (IOException | RuntimeException e) {
                // One unreadable image must not fail the whole document; leaving
                // it as-is is always a valid outcome.
                log.debug("Skipping image {}: {}", name.getName(), e.toString());
            }
        }
        return replaced;
    }

    private boolean recompressImage(PDDocument document, PDResources resources, COSName name,
                                    PDImageXObject image, float quality) throws IOException {
        long pixels = (long) image.getWidth() * image.getHeight();
        if (pixels < MIN_PIXELS_TO_RECOMPRESS || pixels > MAX_PIXELS_TO_DECODE) {
            return false;
        }
        // JPEG cannot carry alpha, and a stencil is a 1-bit mask, so re-encoding
        // either would visibly corrupt the page.
        if (image.isStencil() || image.getSoftMask() != null) {
            return false;
        }

        BufferedImage source = image.getImage();
        if (source == null || source.getColorModel().hasAlpha()) {
            return false;
        }

        long originalEncodedLength = image.getCOSObject().getLength();
        BufferedImage prepared = toRgb(downscale(source, quality));
        PDImageXObject replacement = JPEGFactory.createFromImage(document, prepared, quality);

        // Only swap when it genuinely helps; some images are already better
        // compressed than anything we would produce.
        if (originalEncodedLength > 0
                && replacement.getCOSObject().getLength() >= originalEncodedLength) {
            return false;
        }

        resources.put(name, replacement);
        return true;
    }

    /**
     * Caps the long edge so an image embedded at far higher resolution than it
     * is displayed stops costing bytes. Quality 1.0 keeps the original pixels.
     */
    private BufferedImage downscale(BufferedImage source, float quality) {
        if (quality >= 0.99f) {
            return source;
        }
        int targetLongSide = Math.round(600 + 2400 * quality);
        int longSide = Math.max(source.getWidth(), source.getHeight());
        if (longSide <= targetLongSide) {
            return source;
        }

        double scale = (double) targetLongSide / longSide;
        int width = Math.max(1, (int) Math.round(source.getWidth() * scale));
        int height = Math.max(1, (int) Math.round(source.getHeight() * scale));

        BufferedImage scaled = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = scaled.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION,
                    RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.setRenderingHint(RenderingHints.KEY_RENDERING,
                    RenderingHints.VALUE_RENDER_QUALITY);
            g.drawImage(source, 0, 0, width, height, null);
        } finally {
            g.dispose();
        }
        return scaled;
    }

    private BufferedImage toRgb(BufferedImage source) {
        if (source.getType() == BufferedImage.TYPE_INT_RGB) {
            return source;
        }
        BufferedImage rgb = new BufferedImage(source.getWidth(), source.getHeight(),
                BufferedImage.TYPE_INT_RGB);
        Graphics2D g = rgb.createGraphics();
        try {
            g.drawImage(source, 0, 0, null);
        } finally {
            g.dispose();
        }
        return rgb;
    }

    /**
     * The original behaviour: every page becomes a JPEG. Kept because it is the
     * only thing that shrinks a scanned document that is already one big image
     * per page, but it is no longer the default — it makes text unselectable,
     * unsearchable and inaccessible, and drops links and form fields.
     */
    private byte[] rasterize(MultipartFile file, float quality) throws IOException {
        PDDocument original = PdfFiles.load(file);
        try (PDDocument compressed = new PDDocument();
             ByteArrayOutputStream baos = new ByteArrayOutputStream()) {

            PDFRenderer renderer = new PDFRenderer(original);
            for (int i = 0; i < original.getNumberOfPages(); i++) {
                BufferedImage image = renderer.renderImageWithDPI(i, 150, ImageType.RGB);
                PDRectangle mediaBox = original.getPage(i).getMediaBox();

                PDPage newPage = new PDPage(mediaBox);
                compressed.addPage(newPage);
                PDImageXObject pdImage = JPEGFactory.createFromImage(compressed, image, quality);
                try (PDPageContentStream content = new PDPageContentStream(compressed, newPage)) {
                    content.drawImage(pdImage, 0, 0, mediaBox.getWidth(), mediaBox.getHeight());
                }
            }

            compressed.save(baos);
            return baos.toByteArray();
        } finally {
            PdfFiles.closeQuietly(original);
        }
    }

    private float clampQuality(float quality) {
        if (Float.isNaN(quality)) {
            return 0.7f;
        }
        return Math.min(1.0f, Math.max(0.1f, quality));
    }

    private Mode parseMode(String modeName) {
        if (modeName == null || modeName.isBlank()) {
            return Mode.AUTO;
        }
        return switch (modeName.trim().toLowerCase(Locale.ROOT)) {
            case "auto", "lossless", "images" -> Mode.AUTO;
            case "rasterize", "raster", "aggressive" -> Mode.RASTERIZE;
            default -> throw ApiException.badRequest("UNSUPPORTED_MODE",
                    "Unknown compression mode '" + modeName + "'. Use auto or rasterize.");
        };
    }
}
