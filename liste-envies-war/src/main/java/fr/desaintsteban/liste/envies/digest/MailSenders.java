package fr.desaintsteban.liste.envies.digest;

import com.google.appengine.api.mail.MailService;
import com.google.appengine.api.mail.MailServiceFactory;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * Choix de l'expéditeur selon la configuration (variables d'environnement, jamais de secret dans le dépôt).
 * <ul>
 *   <li>{@code DIGEST_MAIL_FROM} : adresse expéditrice (sur App Engine : une adresse de développeur du projet ou
 *       {@code xxx@<projet>.appspotmail.com}). Sans elle, aucun e-mail n'est envoyé.</li>
 * </ul>
 */
public final class MailSenders {
    private MailSenders() { }

    /** @return l'expéditeur configuré, ou null si l'envoi n'est pas configuré. */
    public static MailSender fromEnv(Function<String, String> env) {
        String from = env.apply("DIGEST_MAIL_FROM");
        if (from == null || from.isBlank()) {
            return null;
        }
        return new AppEngineMailSender(from.trim());
    }

    /** Expéditeur via le service Mail d'App Engine (quota gratuit quotidien ; nécessite les API groupées activées). */
    static final class AppEngineMailSender implements MailSender {
        private final String from;

        AppEngineMailSender(String from) {
            this.from = from;
        }

        @Override
        public void send(String to, String subject, String textBody, String htmlBody, Map<String, String> headers) throws Exception {
            MailService.Message message = new MailService.Message();
            message.setSender(from);
            message.setTo(to);
            message.setSubject(subject);
            message.setTextBody(textBody);
            message.setHtmlBody(htmlBody);
            List<MailService.Header> hs = new ArrayList<>();
            headers.forEach((k, v) -> hs.add(new MailService.Header(k, v)));
            message.setHeaders(hs);
            MailServiceFactory.getMailService().send(message);
        }
    }
}
