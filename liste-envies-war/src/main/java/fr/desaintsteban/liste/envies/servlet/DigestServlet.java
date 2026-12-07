package fr.desaintsteban.liste.envies.servlet;

import fr.desaintsteban.liste.envies.digest.DigestService;
import fr.desaintsteban.liste.envies.digest.MailSender;
import fr.desaintsteban.liste.envies.digest.MailSenders;

import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Date;
import java.util.logging.Logger;

/**
 * Déclencheur du récapitulatif quotidien, appelé par le cron App Engine (cron.xml, 8 h Europe/Paris).
 * Sous /admin/* (contrainte admin du web.xml) et refuse toute requête sans l'en-tête X-Appengine-Cron, que la
 * plateforme retire des requêtes venant de l'extérieur.
 * Configuration (environnement) : DIGEST_MAIL_FROM, BREVO_API_KEY, DIGEST_SECRET, APP_BASE_URL. Si l'une manque, rien n'est envoyé.
 */
public class DigestServlet extends HttpServlet {
    private static final Logger LOGGER = Logger.getLogger(DigestServlet.class.getName());

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        if (!"true".equalsIgnoreCase(req.getHeader("X-Appengine-Cron"))) {
            resp.sendError(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        MailSender sender = MailSenders.fromEnv(System::getenv);
        String secret = System.getenv("DIGEST_SECRET");
        String baseUrl = System.getenv("APP_BASE_URL");
        if (sender == null || secret == null || secret.isBlank() || baseUrl == null || baseUrl.isBlank()) {
            LOGGER.info("Récapitulatif désactivé : DIGEST_MAIL_FROM (ou BREVO_API_KEY), DIGEST_SECRET ou APP_BASE_URL non configuré");
            resp.setContentType("text/plain;charset=utf-8");
            resp.getWriter().println("désactivé (configuration absente)");
            return;
        }
        String base = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        DigestService.Result result = DigestService.runAll(new Date(), sender, base, secret, DigestService.testRecipients(System.getenv("DIGEST_TEST_RECIPIENTS")));
        LOGGER.info("Récapitulatif : " + result);
        resp.setContentType("text/plain;charset=utf-8");
        resp.getWriter().println(result);
    }
}
