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
            uri = new URI(avecSchema(nettoyer(rawUrl)));
        } catch (Exception e) {
            throw new PreviewException(400, "Lien invalide");
        }
        uri = canonicalAmazon(uri);
        try {
            Fetched page = fetch(uri, "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
            String host = displayHost(page.uri);
            if (page.status >= 400) {
                throw new PreviewException(422, refusalMessage(host, page.status, page.headers, false));
            }
            if (!page.type.isEmpty() && !page.type.contains("html") && !page.type.contains("xml")) {
                throw new PreviewException(422, "Ce lien n'est pas une page web");
            }
            Document doc = Jsoup.parse(new java.io.ByteArrayInputStream(page.body), null, page.uri.toString());
            if (ProductExtractor.isBlocked(doc)) {
                throw new PreviewException(422, refusalMessage(host, page.status, page.headers, true));
            }
            UrlPreviewDto dto = ProductExtractor.extract(doc, page.uri.toString());
            enrichFromWordPress(doc, dto, page.uri);
            return dto;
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


    /** Réponse HTTP finale (redirections suivies, adresses vérifiées à chaque étape), corps limité à MAX_BYTES. */
    static final class Fetched {
        URI uri;
        int status;
        String type = "";
        java.net.http.HttpHeaders headers;
        byte[] body = new byte[0];
    }

    static Fetched fetch(URI start, String accept) throws IOException, InterruptedException {
        URI uri = start;
        for (int i = 0; i <= MAX_REDIRECTS; i++) {
            UrlSafety.check(uri);
            HttpRequest request = HttpRequest.newBuilder(uri)
                    .timeout(Duration.ofSeconds(10))
                    .header("User-Agent", USER_AGENT)
                    .header("Accept", accept)
                    .header("Accept-Language", "fr-FR,fr;q=0.9,en;q=0.7")
                    .header("Upgrade-Insecure-Requests", "1")
                    .header("Sec-Fetch-Dest", "document")
                    .header("Sec-Fetch-Mode", "navigate")
                    .header("Sec-Fetch-Site", "none")
                    .header("Sec-Fetch-User", "?1")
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
            Fetched f = new Fetched();
            f.uri = uri;
            f.status = status;
            f.headers = response.headers();
            f.type = response.headers().firstValue("Content-Type").orElse("");
            if (status >= 400) {
                response.body().close(); // inutile de lire le corps d'une erreur
            } else {
                f.body = readLimited(response.body());
            }
            return f;
        }
        throw new PreviewException(422, "Trop de redirections");
    }

    /** Pour les sites WordPress sans balises Open Graph : complète via oEmbed / API REST / WooCommerce Store. */
    private static void enrichFromWordPress(Document doc, UrlPreviewDto dto, URI pageUri) {
        if (!WordPressPreview.incomplete(dto)) {
            return;
        }
        for (URI candidate : WordPressPreview.candidates(doc, pageUri.toString())) {
            try {
                Fetched f = fetch(candidate, "application/json");
                if (f.status >= 400 || !f.type.contains("json")) {
                    continue;
                }
                WordPressPreview.apply(new com.fasterxml.jackson.databind.ObjectMapper().readTree(f.body), dto);
            } catch (PreviewException | IllegalArgumentException | IOException e) {
                // ce point d'accès ne répond pas : on essaie le suivant
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            }
            if (!WordPressPreview.incomplete(dto)) {
                return;
            }
        }
    }

    /** Lien collé depuis une page web : entités HTML (&amp;) décodées, espaces et chevrons retirés. */
    static String nettoyer(String raw) {
        String s = raw.trim();
        if (s.startsWith("<") && s.endsWith(">")) {
            s = s.substring(1, s.length() - 1).trim();
        }
        return s.replace("&amp;", "&");
    }

    /** Lien sans http(s):// (ex. amazon.fr/dp/...) : on suppose https. */
    static String avecSchema(String s) {
        if (!s.contains("://") && s.matches("(?i)^[a-z0-9][a-z0-9.-]*\\.[a-z]{2,}(?:[/?#:].*)?$")) {
            return "https://" + s;
        }
        return s;
    }

    /** Amazon : lien réduit à /dp/ASIN (sans suivi ni paramètres), plus court et mieux accepté. */
    static URI canonicalAmazon(URI uri) {
        String host = uri.getHost();
        if (host == null || !host.toLowerCase().contains("amazon.")) {
            return uri;
        }
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("/(?:dp|gp/product)/([A-Z0-9]{10})(?:[/?]|$)")
                .matcher(uri.getRawPath() == null ? "" : uri.getRawPath());
        if (!m.find()) {
            return uri;
        }
        try {
            return new URI("https", host, "/dp/" + m.group(1), null);
        } catch (Exception e) {
            return uri;
        }
    }

    private static String displayHost(URI uri) {
        String h = uri.getHost();
        return h == null ? "Le site" : h.toLowerCase().replaceFirst("^www\\.", "");
    }

    /** Message précis : quel site, quel code HTTP, cause probable. */
    static String refusalMessage(String host, int status, java.net.http.HttpHeaders headers, boolean captchaPage) {
        String server = headers == null ? "" : headers.firstValue("Server").orElse("").toLowerCase();
        boolean cloudflare = server.contains("cloudflare") || (headers != null && headers.firstValue("cf-mitigated").isPresent());
        boolean datadome = headers != null && (headers.firstValue("x-datadome").isPresent()
                || headers.firstValue("x-dd-b").isPresent() || server.contains("datadome"));
        boolean akamai = server.contains("akamai");
        String protection = cloudflare ? "Cloudflare" : datadome ? "DataDome" : akamai ? "Akamai" : null;
        String base = host + " a refusé la lecture";
        if (captchaPage) {
            return host + " a affiché une page de vérification anti-robot (captcha)"
                    + (protection != null ? " (" + protection + ")" : "")
                    + " au lieu de la fiche produit : le site bloque les serveurs automatiques. Saisis les infos à la main.";
        }
        switch (status) {
            case 401:
            case 403:
                return base + " (HTTP " + status + ")" + (protection != null ? ", protection " + protection : "")
                        + " : probablement une protection anti-robots qui bloque les serveurs automatiques. Saisis les infos à la main.";
            case 404:
            case 410:
                return host + " : page introuvable (HTTP " + status + "), vérifie le lien.";
            case 429:
                return host + " limite le nombre de demandes (HTTP 429), réessaie dans quelques minutes.";
            case 503:
                return base + " (HTTP 503)" + (protection != null ? ", protection " + protection : "")
                        + " : le site est indisponible ou bloque les serveurs automatiques (captcha). Saisis les infos à la main.";
            default:
                return status >= 500
                        ? host + " a répondu par une erreur (HTTP " + status + "), réessaie plus tard."
                        : base + " (HTTP " + status + ").";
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
