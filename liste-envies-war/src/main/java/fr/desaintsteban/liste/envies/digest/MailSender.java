package fr.desaintsteban.liste.envies.digest;

import java.util.Map;

/**
 * Envoi d'un e-mail. Interface volontairement minimale : l'expéditeur réel dépend de la configuration du
 * déploiement (voir {@link MailSenders}) et n'est jamais appelé dans les tests.
 */
public interface MailSender {
    /**
     * @param headers en-têtes supplémentaires (ex. List-Unsubscribe)
     */
    void send(String to, String subject, String textBody, String htmlBody, Map<String, String> headers) throws Exception;
}
