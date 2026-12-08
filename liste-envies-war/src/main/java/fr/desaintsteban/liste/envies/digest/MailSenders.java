package fr.desaintsteban.liste.envies.digest;

import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * Expéditeur unique : le service Mail d'App Engine (quotas initiaux conservés sur les anciens projets,
 * pas de repli externe). Configuration par variable d'environnement, jamais de secret dans le dépôt :
 * <ul>
 *   <li>{@code DIGEST_MAIL_FROM} : adresse expéditrice App Engine, par environnement (prod
 *       {@code mail-liste-envies@desaintsteban.fr}, test {@code test-mail-liste-envies@desaintsteban.fr}, toutes deux dans « Email API
 *       Authorized Senders » du projet). Active l'envoi.</li>
 * </ul>
 * Sans elle, rien n'est envoyé.
 */
public final class MailSenders {

    private MailSenders() { }

    /** @return l'expéditeur configuré (App Engine), ou null si l'envoi n'est pas configuré. */
    public static MailSender fromEnv(Function<String, String> env) {
        String from = env.apply("DIGEST_MAIL_FROM");
        if (from == null || from.isBlank()) {
            return null;
        }
        return new AppEngineMailSender(from.trim());
    }

    /** Expéditeur via le service Mail d'App Engine (quota gratuit quotidien ; nécessite l'API groupée mail activée). */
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
}
