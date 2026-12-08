package fr.desaintsteban.liste.envies.rest;

import fr.desaintsteban.liste.envies.digest.DigestService;
import fr.desaintsteban.liste.envies.digest.DigestToken;
import fr.desaintsteban.liste.envies.digest.MailSender;
import fr.desaintsteban.liste.envies.digest.MailSenders;
import fr.desaintsteban.liste.envies.enums.DigestFrequency;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.service.AppUserService;
import fr.desaintsteban.liste.envies.service.OfyService;
import fr.desaintsteban.liste.envies.util.ServletUtils;

import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.util.Date;
import java.util.Map;
import java.util.logging.Level;
import java.util.logging.Logger;

/** Désabonnement en un clic depuis l'e-mail (sans connexion) : le jeton signé tient lieu d'identité, pour cette seule action. */
@Path("/digest")
public class DigestRestService {
    private static final Logger LOGGER = Logger.getLogger(DigestRestService.class.getName());

    /**
     * Bouton « Envoyer l'e-mail maintenant » de la rubrique notifications : envoie toujours un aperçu de test (10
     * dernières notifications, lues ou non, ou exemples fictifs marqués s'il n'y en a aucune) au
     * seul utilisateur connecté (authentification requise), pour tester l'envoi et voir le rendu. Ne change ni
     * l'état lu/non lu ni la planification du récapitulatif, et ignore le mode test DIGEST_TEST_RECIPIENTS.
     */
    @POST
    @Path("/envoyer-maintenant")
    @Produces(MediaType.APPLICATION_JSON)
    public Response envoyerMaintenant() {
        AppUser user = ServletUtils.getUserConnected();
        MailSender sender = MailSenders.fromEnv(System::getenv);
        String secret = System.getenv("DIGEST_SECRET");
        String baseUrl = System.getenv("APP_BASE_URL");
        if (sender == null || secret == null || secret.isBlank() || baseUrl == null || baseUrl.isBlank()) {
            return Response.status(Response.Status.SERVICE_UNAVAILABLE)
                    .entity(Map.of("envoye", false, "message", "L'envoi d'e-mail n'est pas configuré sur ce serveur."))
                    .build();
        }
        try {
            String base = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
            DigestService.Digest digest = DigestService.sendNow(user, new Date(), sender, base, secret);
            return Response.ok(Map.of("envoye", true, "message", digest.exemple
                    ? "Aucune notification pour l'instant : e-mail d'aperçu envoyé à " + user.getEmail() + " avec des exemples fictifs (lu/non lu et planification inchangés)."
                    : "Aperçu envoyé à " + user.getEmail() + " : vos " + digest.count + " dernières notifications, lues ou non (lu/non lu et planification inchangés).")).build();
        } catch (Exception e) {
            LOGGER.log(Level.WARNING, "Récapitulatif de test non envoyé", e);
            return Response.serverError().entity(Map.of("envoye", false, "message", "Envoi impossible pour le moment. Réessayez plus tard.")).build();
        }
    }

    @GET
    @Path("/unsubscribe")
    @Produces("text/html;charset=utf-8")
    public Response unsubscribe(@QueryParam("u") String email, @QueryParam("t") String token) {
        return unsubscribe(email, token, System.getenv("DIGEST_SECRET"));
    }

    /** Désabonnement en un clic « List-Unsubscribe-Post » (RFC 8058) : les clients mail (Gmail, Apple Mail) appellent en POST. */
    @POST
    @Path("/unsubscribe")
    @Produces("text/html;charset=utf-8")
    public Response unsubscribePost(@QueryParam("u") String email, @QueryParam("t") String token) {
        return unsubscribe(email, token, System.getenv("DIGEST_SECRET"));
    }

    static Response unsubscribe(String email, String token, String secret) {
        if (!DigestToken.verify(email, token, secret)) {
            return Response.status(Response.Status.BAD_REQUEST).type(MediaType.TEXT_HTML_TYPE.withCharset("utf-8"))
                    .entity(page("Lien invalide", "Ce lien de désabonnement n'est pas valide. Vous pouvez changer vos préférences dans l'application, rubrique notifications.")).build();
        }
        AppUser user = AppUserService.get(email);
        if (user != null) {
            user.setDigestFrequency(DigestFrequency.NEVER);
            OfyService.ofy().save().entity(user).now();
        }
        return Response.ok(page("Désabonnement confirmé", "Vous ne recevrez plus le récapitulatif des notifications par e-mail. Vous pouvez le réactiver dans l'application, rubrique notifications.")).build();
    }

    static String page(String title, String message) {
        return "<!doctype html><html lang=\"fr\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>"
                + title + "</title></head><body style=\"font-family:Arial,sans-serif;max-width:480px;margin:48px auto;padding:0 16px\"><h1 style=\"font-size:20px\">"
                + title + "</h1><p>" + message + "</p></body></html>";
    }
}
