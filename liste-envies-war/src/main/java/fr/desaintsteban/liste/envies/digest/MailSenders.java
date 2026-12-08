package fr.desaintsteban.liste.envies.digest;

import com.google.gson.Gson;
import com.google.gson.JsonObject;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * Choix de l'expéditeur selon la configuration (variables d'environnement, jamais de secret dans le dépôt).
 * Ordre : service Mail d'App Engine d'abord, Brevo en repli si l'envoi échoue ou si le service est indisponible.
 * <ul>
 *   <li>{@code DIGEST_MAIL_FROM} : adresse expéditrice App Engine (adresse de développeur du projet ou
 *       {@code xxx@<projet>.appspotmail.com}). Active l'envoi App Engine.</li>
 *   <li>{@code BREVO_API_KEY} : clé API Brevo. Active le repli Brevo.</li>
 *   <li>{@code BREVO_MAIL_FROM} : adresse expéditrice validée dans Brevo (par défaut {@code DIGEST_MAIL_FROM}).</li>
 *   <li>{@code DIGEST_MAIL_FROM_NAME} : nom affiché pour Brevo (facultatif).</li>
 * </ul>
 * Si aucun des deux n'est configuré, rien n'est envoyé.
 */
public final class MailSenders {
    static final String BREVO_URL = "https://api.brevo.com/v3/smtp/email";

    private MailSenders() { }

    private static String val(Function<String, String> env, String k) {
        String v = env.apply(k);
        return v == null || v.isBlank() ? null : v.trim();
    }

    /** @return l'expéditeur configuré (App Engine, avec repli Brevo), ou null si l'envoi n'est pas configuré. */
    public static MailSender fromEnv(Function<String, String> env) {
        String from = val(env, "DIGEST_MAIL_FROM");
        String key = val(env, "BREVO_API_KEY");
        String brevoFrom = val(env, "BREVO_MAIL_FROM") != null ? val(env, "BREVO_MAIL_FROM") : from;
        String name = val(env, "DIGEST_MAIL_FROM_NAME") != null ? val(env, "DIGEST_MAIL_FROM_NAME") : "Liste de mes envies";
        MailSender primary = from == null ? null : new AppEngineMailSender(from);
        MailSender fallback = key == null || brevoFrom == null ? null : new BrevoMailSender(BREVO_URL, key, brevoFrom, name);
        if (primary == null) {
            return fallback;
        }
        return fallback == null ? primary : new FallbackMailSender(primary, fallback);
    }

    /** Essaie l'expéditeur principal, puis le repli si l'envoi échoue. */
    static final class FallbackMailSender implements MailSender {
        private static final java.util.logging.Logger LOGGER = java.util.logging.Logger.getLogger(FallbackMailSender.class.getName());
        private final MailSender primary;
        private final MailSender fallback;

        FallbackMailSender(MailSender primary, MailSender fallback) {
            this.primary = primary;
            this.fallback = fallback;
        }

        @Override
        public void send(String to, String subject, String textBody, String htmlBody, Map<String, String> headers) throws Exception {
            try {
                primary.send(to, subject, textBody, htmlBody, headers);
            } catch (Throwable e) { // y compris les erreurs de chargement de l'API groupée absente
                LOGGER.warning("Envoi App Engine impossible (" + e.getClass().getSimpleName() + "), repli sur Brevo");
                fallback.send(to, subject, textBody, htmlBody, headers);
            }
        }
    }

    /** Expéditeur via le service Mail d'App Engine (quota gratuit quotidien ; nécessite les API groupées activées). */
    static final class AppEngineMailSender implements MailSender {
        private final String from;

        AppEngineMailSender(String from) {
            this.from = from;
        }

        @Override
        public void send(String to, String subject, String textBody, String htmlBody, Map<String, String> headers) throws Exception {
            com.google.appengine.api.mail.MailService.Message message = new com.google.appengine.api.mail.MailService.Message();
            message.setSender(from);
            message.setTo(to);
            message.setSubject(subject);
            message.setTextBody(textBody);
            message.setHtmlBody(htmlBody);
            List<com.google.appengine.api.mail.MailService.Header> hs = new java.util.ArrayList<>();
            headers.forEach((k, v) -> hs.add(new com.google.appengine.api.mail.MailService.Header(k, v)));
            message.setHeaders(hs);
            com.google.appengine.api.mail.MailServiceFactory.getMailService().send(message);
        }
    }

    /** Expéditeur via l'API transactionnelle de Brevo (POST /v3/smtp/email, clé dans l'en-tête api-key). */
    static final class BrevoMailSender implements MailSender {
        private static final Gson GSON = new Gson();
        private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
        private final String url;
        private final String apiKey;
        private final String from;
        private final String fromName;

        BrevoMailSender(String url, String apiKey, String from, String fromName) {
            this.url = url;
            this.apiKey = apiKey;
            this.from = from;
            this.fromName = fromName;
        }

        /** Corps JSON de la requête (testable sans réseau). */
        String body(String to, String subject, String textBody, String htmlBody, Map<String, String> headers) {
            JsonObject sender = new JsonObject();
            sender.addProperty("email", from);
            sender.addProperty("name", fromName);
            JsonObject dest = new JsonObject();
            dest.addProperty("email", to);
            JsonObject json = new JsonObject();
            json.add("sender", sender);
            json.add("to", GSON.toJsonTree(List.of(dest)));
            json.addProperty("subject", subject);
            json.addProperty("textContent", textBody);
            json.addProperty("htmlContent", htmlBody);
            if (headers != null && !headers.isEmpty()) {
                json.add("headers", GSON.toJsonTree(headers));
            }
            return GSON.toJson(json);
        }

        @Override
        public void send(String to, String subject, String textBody, String htmlBody, Map<String, String> headers) throws Exception {
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(20))
                    .header("api-key", apiKey)
                    .header("accept", "application/json")
                    .header("content-type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body(to, subject, textBody, htmlBody, headers)))
                    .build();
            HttpResponse<String> response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 != 2) {
                // la réponse de Brevo décrit l'erreur (jamais la clé) : utile pour comprendre un refus d'expéditeur
                throw new Exception("Brevo a refusé l'envoi (HTTP " + response.statusCode() + ") : " + response.body());
            }
        }
    }
}
