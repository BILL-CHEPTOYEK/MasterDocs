package com.masterdocs.masterdocs.pdfsecurity;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.common.PdfFiles;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.encryption.AccessPermission;
import org.apache.pdfbox.pdmodel.encryption.StandardProtectionPolicy;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayOutputStream;
import java.io.IOException;

/**
 * Document-level encryption. Unrelated to any notion of site accounts: this
 * writes a password into the PDF itself, so whoever receives the file needs it
 * to open the document in any reader.
 */
@Service
public class PdfSecurityService {

    /** AES-256. PDFBox supports 40/128/256; there is no reason to pick weaker. */
    private static final int KEY_LENGTH_BITS = 256;

    private static final int MIN_PASSWORD_LENGTH = 4;

    /**
     * Encrypt a PDF.
     *
     * @param userPassword  required to open the document
     * @param ownerPassword optional; grants full rights. Defaults to the user
     *                      password, otherwise an empty owner password would let
     *                      any reader strip the restrictions outright.
     */
    public byte[] protect(MultipartFile file, String userPassword, String ownerPassword,
                          boolean allowPrinting, boolean allowCopying) throws IOException {
        PdfFiles.requirePdf(file, "file");
        requireUsablePassword(userPassword);

        String owner = (ownerPassword == null || ownerPassword.isBlank())
                ? userPassword
                : ownerPassword;

        PDDocument document = PdfFiles.load(file);
        try {
            if (document.isEncrypted()) {
                throw ApiException.badRequest("ALREADY_ENCRYPTED",
                        "This PDF is already password protected. Unlock it first.");
            }

            AccessPermission permissions = new AccessPermission();
            permissions.setCanPrint(allowPrinting);
            permissions.setCanExtractContent(allowCopying);
            permissions.setCanModify(false);
            permissions.setCanModifyAnnotations(false);
            permissions.setCanAssembleDocument(false);
            // Screen readers should keep working even when copying is withheld.
            permissions.setCanExtractForAccessibility(true);

            StandardProtectionPolicy policy =
                    new StandardProtectionPolicy(owner, userPassword, permissions);
            policy.setEncryptionKeyLength(KEY_LENGTH_BITS);
            document.protect(policy);

            return save(document);
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    /** Remove encryption, given the password that opens the document. */
    public byte[] unlock(MultipartFile file, String password) throws IOException {
        PdfFiles.requirePdf(file, "file");
        if (password == null || password.isEmpty()) {
            throw ApiException.badRequest("PASSWORD_REQUIRED",
                    "Provide the password that opens this PDF.");
        }

        PDDocument document = PdfFiles.load(file, password);
        try {
            if (!document.isEncrypted()) {
                throw ApiException.badRequest("NOT_ENCRYPTED",
                        "This PDF is not password protected.");
            }
            document.setAllSecurityToBeRemoved(true);
            return save(document);
        } finally {
            PdfFiles.closeQuietly(document);
        }
    }

    private void requireUsablePassword(String password) {
        if (password == null || password.isBlank()) {
            throw ApiException.badRequest("PASSWORD_REQUIRED",
                    "Choose a password to protect this PDF with.");
        }
        if (password.length() < MIN_PASSWORD_LENGTH) {
            throw ApiException.badRequest("PASSWORD_TOO_SHORT",
                    "Use a password of at least " + MIN_PASSWORD_LENGTH + " characters.");
        }
    }

    private byte[] save(PDDocument document) throws IOException {
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            document.save(baos);
            return baos.toByteArray();
        }
    }
}
