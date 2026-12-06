package fr.desaintsteban.liste.envies.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class UrlPreviewServiceTest {
    @Test
    void refuseLesLiensDangereux() {
        for (String url : new String[]{"http://127.0.0.1/", "http://169.254.169.254/latest/meta-data/",
                "file:///etc/passwd", "http://localhost:8080/", "http://10.0.0.1/", "", null}) {
            UrlPreviewService.PreviewException e = assertThrows(UrlPreviewService.PreviewException.class,
                    () -> UrlPreviewService.preview(url), String.valueOf(url));
            assertEquals(400, e.getStatus());
        }
    }

    @Test
    void limiteLeNombreDAppels() {
        String user = "test-" + System.nanoTime() + "@example.com";
        for (int i = 0; i < UrlPreviewService.MAX_PER_MINUTE; i++) {
            UrlPreviewService.checkRateLimit(user);
        }
        UrlPreviewService.PreviewException e = assertThrows(UrlPreviewService.PreviewException.class,
                () -> UrlPreviewService.checkRateLimit(user));
        assertEquals(429, e.getStatus());
        UrlPreviewService.checkRateLimit("autre-" + user);
    }

    @Test
    void messageDeBlocagePrecis() {
        String m403 = UrlPreviewService.refusalMessage("decathlon.fr", 403, null, false);
        org.junit.jupiter.api.Assertions.assertTrue(m403.contains("decathlon.fr") && m403.contains("403") && m403.contains("anti-robots"), m403);
        String captcha = UrlPreviewService.refusalMessage("amazon.fr", 200, null, true);
        org.junit.jupiter.api.Assertions.assertTrue(captcha.contains("amazon.fr") && captcha.contains("captcha"), captcha);
        org.junit.jupiter.api.Assertions.assertTrue(UrlPreviewService.refusalMessage("x.fr", 404, null, false).contains("introuvable"));
        org.junit.jupiter.api.Assertions.assertTrue(UrlPreviewService.refusalMessage("x.fr", 429, null, false).contains("429"));
        org.junit.jupiter.api.Assertions.assertTrue(UrlPreviewService.refusalMessage("x.fr", 500, null, false).contains("500"));
    }

    @Test
    void amazonEstReduitAuProduit() throws Exception {
        assertEquals("https://www.amazon.fr/dp/B0BXM22X99", UrlPreviewService.canonicalAmazon(
                new java.net.URI("https://www.amazon.fr/Sony-WH-1000XM5/dp/B0BXM22X99/ref=sr_1_1?crid=ABC&tag=x")).toString());
        assertEquals("https://example.com/dp/B0BXM22X99", UrlPreviewService.canonicalAmazon(
                new java.net.URI("https://example.com/dp/B0BXM22X99")).toString());
    }
}
