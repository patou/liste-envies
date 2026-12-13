package fr.desaintsteban.liste.envies.push;

import fr.desaintsteban.liste.envies.digest.DigestService;
import fr.desaintsteban.liste.envies.enums.NotificationType;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Notification;
import fr.desaintsteban.liste.envies.service.OfyService;

import java.util.ArrayList;
import java.util.List;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Notifications push. Règles de confidentialité :
 * <ul>
 *   <li>seuls les destinataires déjà calculés pour la notification (donc filtrés selon l'audience du commentaire)
 *       reçoivent un push ;</li>
 *   <li>le texte est générique : jamais le contenu d'un commentaire, ni titre d'envie ;</li>
 *   <li>les types suivent les préférences « Quoi ? » de l'utilisateur (comme le récapitulatif).</li>
 * </ul>
 */
public final class PushService {
    private static final Logger LOGGER = Logger.getLogger(PushService.class.getName());
    static final int MAX_JETONS = 5;

    private static PushSender sender = new FcmPushSender();

    private PushService() { }

    /** Pour les tests. */
    public static void setSender(PushSender s) {
        sender = s;
    }

    public static void register(AppUser user, String token) {
        if (token == null || token.isBlank() || token.length() > 4096) {
            return;
        }
        List<String> tokens = new ArrayList<>(user.getPushTokens() == null ? List.of() : user.getPushTokens());
        tokens.remove(token);
        tokens.add(token);
        while (tokens.size() > MAX_JETONS) {
            tokens.remove(0);
        }
        user.setPushTokens(tokens);
        OfyService.ofy().save().entity(user).now();
    }

    public static void unregister(AppUser user, String token) {
        if (user.getPushTokens() == null || token == null) {
            return;
        }
        List<String> tokens = new ArrayList<>(user.getPushTokens());
        if (tokens.remove(token)) {
            user.setPushTokens(tokens);
            OfyService.ofy().save().entity(user).now();
        }
    }

    /** Texte générique, sans contenu sensible. */
    public static String titre(Notification n) {
        return "Liste de mes envies";
    }

    public static String texte(Notification n) {
        String qui = n.getActionUserName() == null || n.getActionUserName().isBlank() ? "Quelqu'un" : n.getActionUserName();
        NotificationType t = n.getType();
        if (t == null) {
            return "Du nouveau dans vos listes.";
        }
        switch (t) {
            case ADD_NOTE: return qui + " a laissé un commentaire.";
            case ADD_WISH: return qui + " a ajouté une envie.";
            case UPDATE_WISH: return qui + " a modifié une envie.";
            case GIVEN_WISH: return "Une envie a été offerte.";
            case NEW_LIST: return qui + " a créé une liste.";
            case ADD_USER: return qui + " a partagé une liste avec vous.";
            default: return "Du nouveau dans vos listes.";
        }
    }

    /**
     * Envoie le push aux destinataires de la notification, en tâche de fond pour ne pas bloquer la requête
     * (chaque envoi FCM est un appel réseau). Ne lève jamais d'exception (best effort).
     * @return la tâche d'envoi (les appelants l'ignorent ; les tests peuvent attendre sa fin).
     */
    public static java.util.concurrent.CompletableFuture<Void> notifier(Notification n) {
        if (n == null || n.getUser() == null || n.getUser().isEmpty()) {
            return java.util.concurrent.CompletableFuture.completedFuture(null);
        }
        PushSender emetteur = sender;
        if (!emetteur.estDisponible()) {
            return java.util.concurrent.CompletableFuture.completedFuture(null);
        }
        return java.util.concurrent.CompletableFuture.runAsync(() -> {
            // Session Objectify propre à ce thread, comme le fait JakartaObjectifyFilter pour les requêtes.
            try (var session = com.googlecode.objectify.ObjectifyService.begin()) {
                envoyer(n, emetteur);
            } catch (Exception e) {
                LOGGER.log(Level.WARNING, "push ignoré", e);
            }
        });
    }

    /**
     * Lien absolu ouvert au clic sur la notification : la liste concernée, avec l'envie en paramètre
     * quand elle existe encore (onglet « archivées » pour une envie archivée), la racine de
     * l'application sinon. FCM exige une URL absolue : elle vient d'APP_BASE_URL, injectée au
     * déploiement comme pour le récapitulatif e-mail ; sans elle, le clic garde le comportement
     * précédent (accueil via le service worker).
     */
    public static String lien(Notification n, String baseUrl) {
        if (baseUrl == null || baseUrl.isBlank()) {
            return null;
        }
        String base = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        if (n == null || n.getListId() == null || n.getListId().isBlank()) {
            return base;
        }
        StringBuilder url = new StringBuilder(base).append("/")
                .append(java.net.URLEncoder.encode(n.getListId(), java.nio.charset.StandardCharsets.UTF_8).replace("+", "%20"));
        url.append(n.getType() == NotificationType.ARCHIVE_WISH ? "/archived" : "/toOffer");
        if (n.getWishId() != null && n.getType() != NotificationType.DELETE_WISH) {
            url.append("?envie=").append(n.getWishId());
        }
        return url.toString();
    }

    // Le service worker ouvre déjà la racine de sa propre origine ; FCM n’accepte pas de lien relatif.
    private static void envoyer(Notification n, PushSender emetteur) {
        EchecsEnvoi echecs = new EchecsEnvoi();
        String lien = lien(n, System.getenv("APP_BASE_URL"));
        try {
            for (AppUser user : OfyService.ofy().load().type(AppUser.class).ids(n.getUser()).values()) {
                if (user.getPushTokens() == null || user.getPushTokens().isEmpty()) {
                    continue;
                }
                if (n.getType() == null || !DigestService.types(user).contains(n.getType())) {
                    continue;
                }
                List<String> gardes = new ArrayList<>(user.getPushTokens());
                for (String token : user.getPushTokens()) {
                    try {
                        if (!emetteur.send(token, titre(n), texte(n), lien)) {
                            gardes.remove(token);
                        }
                    } catch (Exception e) {
                        echecs.ajouter(e);
                    }
                }
                if (gardes.size() != user.getPushTokens().size()) {
                    user.setPushTokens(gardes);
                    OfyService.ofy().save().entity(user).now();
                }
            }
        } catch (Exception e) {
            LOGGER.log(Level.WARNING, "push ignoré", e);
        } finally {
            echecs.journaliser("push non envoyé");
        }
    }

    private static final class EchecsEnvoi {
        private int total;
        private Exception premier;

        void ajouter(Exception erreur) {
            total++;
            if (premier == null) premier = erreur;
        }

        void journaliser(String message) {
            if (total > 0) {
                LOGGER.log(Level.WARNING, message + " (" + total + " échec(s), première erreur)", premier);
            }
        }
    }

    public record ResultatTest(int envoyes, int echecs) { }

    /**
     * Push de test envoyé à tous les appareils de l'utilisateur connecté (bouton des paramètres). Texte fixe, ne crée
     * aucune notification et ne touche ni à l'état lu/non lu ni au récapitulatif. Les jetons périmés sont oubliés.
     * @return nombre de messages acceptés par FCM et d'échecs hors jetons expirés.
     */
    public static ResultatTest tester(AppUser user) {
        List<String> jetons = user.getPushTokens() == null ? List.of() : new ArrayList<>(user.getPushTokens());
        if (jetons.isEmpty()) return new ResultatTest(0, 0);
        PushSender emetteur = sender;
        if (!emetteur.estDisponible()) {
            LOGGER.warning("push de test non envoyé : Firebase non initialisé");
            return new ResultatTest(0, jetons.size());
        }
        List<String> gardes = new ArrayList<>(jetons);
        int envoyes = 0;
        EchecsEnvoi echecs = new EchecsEnvoi();
        for (String token : jetons) {
            try {
                if (emetteur.send(token, "Liste de mes envies", "Notification de test : tout fonctionne.", null)) {
                    envoyes++;
                } else {
                    gardes.remove(token);
                }
            } catch (Exception e) {
                echecs.ajouter(e);
            }
        }
        if (gardes.size() != jetons.size()) {
            user.setPushTokens(gardes);
            OfyService.ofy().save().entity(user).now();
        }
        echecs.journaliser("push de test non envoyé");
        return new ResultatTest(envoyes, echecs.total);
    }

    /** Valeur de la variable VAPID_PUBLIC_KEY nettoyée ; chaîne vide si absente. */
    public static String vapidPublicKey(String valeur) {
        return valeur == null ? "" : valeur.trim();
    }
}
