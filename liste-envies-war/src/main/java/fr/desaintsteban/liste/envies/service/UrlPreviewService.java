package fr.desaintsteban.liste.envies.service;

import fr.desaintsteban.liste.envies.dto.UrlPreviewDto;
import fr.desaintsteban.liste.envies.util.UrlSafety;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Récupère une page produit et en extrait un aperçu (option A : pas de service externe).
 * Protections : http(s) uniquement, adresses publiques uniquement (vérifiées à chaque redirection),
 * 5 redirections max, 1 Mo max, délais limités, 10 appels par minute et par utilisateur.
 */
public class UrlPreviewService {
    private static final Logger LOGGER = Logger.getLogger(UrlPreviewService.class.getName());
    public static final int MAX_REDIRECTS = 5;
    // 1 Mo suffit : titre, prix et image Amazon sont dans les 450 premiers Ko, et une instance App Engine
    // par défaut (256 Mo) ne doit pas construire un arbre HTML de plusieurs Mo.
    public static final int MAX_BYTES = 1024 * 1024;
    public static final int MAX_PER_MINUTE = 10;
    private static final String USER_AGENT =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

    private static final Map<String, Deque<Long>> CALLS = new ConcurrentHashMap<>();
    private static final HttpClient CLIENT = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NEVER)
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    /** Erreur "métier" : message affichable, code HTTP suggéré. */
    public static class PreviewException extends RuntimeException {
        private final int status;

        public PreviewException(int status, String message) {
            super(message);
            this.status = status;
        }

        public int getStatus() {
            return status;
        }
    }

    public static void checkRateLimit(String userKey) {
        long now = System.currentTimeMillis();
        if (CALLS.size() > 1000) {
            // Évite que la map grossisse sans fin : on retire les utilisateurs inactifs depuis plus d'une minute.
            CALLS.entrySet().removeIf(e -> {
                synchronized (e.getValue()) {
                    return e.getValue().isEmpty() || now - e.getValue().peekLast() > 60_000;
                }
            });
        }
        Deque<Long> calls = CALLS.computeIfAbsent(userKey, k -> new ArrayDeque<>());
        synchronized (calls) {
            while (!calls.isEmpty() && now - calls.peekFirst() > 60_000) {
                calls.pollFirst();
            }
            if (calls.size() >= MAX_PER_MINUTE) {
                throw new PreviewException(429, "Trop de demandes, réessaie dans une minute");
            }
            calls.addLast(now);
        }
    }

    public static UrlPreviewDto preview(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank() || rawUrl.length() > 2000) {
            throw new PreviewException(400, "Lien invalide");
        }
        URI uri;
        try {
            uri = new URI(rawUrl.trim());
        } catch (Exception e) {
            throw new PreviewException(400, "Lien invalide");
        }
        try {
            for (int i = 0; i <= MAX_REDIRECTS; i++) {
                UrlSafety.check(uri);
                HttpRequest request = HttpRequest.newBuilder(uri)
                        .timeout(Duration.ofSeconds(10))
                        .header("User-Agent", USER_AGENT)
                        .header("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8")
                        .header("Accept-Language", "fr-FR,fr;q=0.9,en;q=0.7")
                        .GET().build();
                HttpResponse<InputStream> response = CLIENT.send(request, HttpResponse.BodyHandlers.ofInputStream());
                int status = response.statusCode();
                if (status >= 300 && status < 400) {
                    response.body().close();
                    String location = response.headers().firstValue("Location").orElse(null);
                    if (location == null) {
                        throw new PreviewException(422, "Redirection invalide");
                    }
                    uri = uri.resolve(location);
                    continue;
                }
                if (status >= 400) {
                    response.body().close();
                    throw new PreviewException(422, "Le site a refusé la demande (" + status + ")");
                }
                String type = response.headers().firstValue("Content-Type").orElse("");
                if (!type.isEmpty() && !type.contains("html") && !type.contains("xml")) {
                    response.body().close();
                    throw new PreviewException(422, "Ce lien n'est pas une page web");
                }
                byte[] body = readLimited(response.body());
                Document doc = Jsoup.parse(new java.io.ByteArrayInputStream(body), null, uri.toString());
                if (ProductExtractor.isBlocked(doc)) {
                    throw new PreviewException(422, "Le site a bloqué la lecture de la page");
                }
                return ProductExtractor.extract(doc, uri.toString());
            }
            throw new PreviewException(422, "Trop de redirections");
        } catch (PreviewException e) {
            throw e;
        } catch (IllegalArgumentException e) {
            throw new PreviewException(400, e.getMessage());
        } catch (IOException e) {
            throw new PreviewException(422, "Impossible de lire la page");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new PreviewException(422, "Lecture interrompue");
        } catch (RuntimeException | LinkageError e) {
            // Jamais de 500 pour un lien illisible : on journalise la cause et le front laisse saisir à la main.
            LOGGER.log(Level.SEVERE, "Aperçu impossible pour " + rawUrl, e);
            throw new PreviewException(422, "Impossible de lire la page");
        }
    }

    /** Lit au plus MAX_BYTES : une page plus grande est tronquée (le head suffit). */
    static byte[] readLimited(InputStream in) throws IOException {
        try (in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16 * 1024];
            int n;
            while (out.size() < MAX_BYTES && (n = in.read(buf, 0, Math.min(buf.length, MAX_BYTES - out.size()))) > 0) {
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        }
    }
}
