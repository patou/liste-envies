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
}
