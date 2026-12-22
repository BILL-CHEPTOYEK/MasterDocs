package com.masterdocs.masterdocs.pdfsecurity;

import com.masterdocs.masterdocs.common.ApiException;
import com.masterdocs.masterdocs.testsupport.TestPdfs;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayInputStream;
import java.io.IOException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PdfSecurityServiceTest {

    private PdfSecurityService service;
    private byte[] plainPdf;

    @BeforeEach
    void setUp() throws IOException {
        service = new PdfSecurityService();
        plainPdf = TestPdfs.textPdf(2, "secret");
    }

    @Test
    void protectedDocumentRequiresThePassword() throws IOException {
        byte[] encrypted = service.protect(upload(), "hunter2", null, true, false);

        assertThrows(InvalidPasswordException.class,
                () -> PDDocument.load(new ByteArrayInputStream(encrypted)).close());

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(encrypted),
                "hunter2")) {
            assertTrue(document.isEncrypted());
            assertEquals(2, document.getNumberOfPages());
        }
    }

    @Test
    void protectThenUnlockRoundTrips() throws IOException {
        byte[] encrypted = service.protect(upload(), "hunter2", null, true, false);
        byte[] unlocked = service.unlock(
                TestPdfs.pdfUpload("locked.pdf", encrypted), "hunter2");

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(unlocked))) {
            assertFalse(document.isEncrypted());
            assertEquals(2, document.getNumberOfPages());
        }
    }

    @Test
    void appliesRequestedPermissions() throws IOException {
        byte[] encrypted = service.protect(upload(), "hunter2", "owner-pw", false, false);

        try (PDDocument document = PDDocument.load(new ByteArrayInputStream(encrypted),
                "hunter2")) {
            assertFalse(document.getCurrentAccessPermission().canPrint());
            assertFalse(document.getCurrentAccessPermission().canExtractContent());
            // Accessibility extraction stays on deliberately.
            assertTrue(document.getCurrentAccessPermission().canExtractForAccessibility());
        }
    }

    @Test
    void rejectsShortPassword() {
        assertEquals("PASSWORD_TOO_SHORT",
                assertThrows(ApiException.class,
                        () -> service.protect(upload(), "ab", null, true, false)).getCode());
    }

    @Test
    void rejectsBlankPassword() {
        assertEquals("PASSWORD_REQUIRED",
                assertThrows(ApiException.class,
                        () -> service.protect(upload(), "  ", null, true, false)).getCode());
    }

    @Test
    void unlockRejectsWrongPassword() throws IOException {
        byte[] encrypted = service.protect(upload(), "hunter2", null, true, false);
        MockMultipartFile locked = TestPdfs.pdfUpload("locked.pdf", encrypted);

        assertEquals("PASSWORD_REQUIRED",
                assertThrows(ApiException.class, () -> service.unlock(locked, "wrong")).getCode());
    }

    @Test
    void unlockRejectsUnencryptedDocument() {
        assertEquals("NOT_ENCRYPTED",
                assertThrows(ApiException.class, () -> service.unlock(upload(), "hunter2"))
                        .getCode());
    }

    @Test
    void protectRejectsAlreadyEncryptedDocument() throws IOException {
        byte[] encrypted = service.protect(upload(), "hunter2", null, true, false);
        MockMultipartFile locked = TestPdfs.pdfUpload("locked.pdf", encrypted);

        // Loading without the password fails first, which is the clearer message.
        assertEquals("PASSWORD_REQUIRED",
                assertThrows(ApiException.class,
                        () -> service.protect(locked, "another", null, true, false)).getCode());
    }

    private MockMultipartFile upload() {
        return TestPdfs.pdfUpload("plain.pdf", plainPdf);
    }
}
