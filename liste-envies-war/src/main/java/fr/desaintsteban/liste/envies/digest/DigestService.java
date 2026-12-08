package fr.desaintsteban.liste.envies.digest;

import fr.desaintsteban.liste.envies.enums.DigestFrequency;
import fr.desaintsteban.liste.envies.enums.NotificationType;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Notification;
import fr.desaintsteban.liste.envies.service.AppUserService;
import fr.desaintsteban.liste.envies.service.NotificationsService;
import fr.desaintsteban.liste.envies.service.OfyService;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.DayOfWeek;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.logging.Level;
import java.util.logging.Logger;
import java.util.stream.Collectors;

/**
 * Récapitulatif des notifications par e-mail : un message par personne, seulement s'il y a du nouveau
 * (notifications non lues, non déjà envoyées, des types choisis).
 *
 * Visibilité : on ne lit que les notifications dont la personne est destinataire (la liste des destinataires est
 * fixée à la création de la notification d'après l'audience du commentaire). Le texte d'un commentaire n'est jamais
 * recopié dans l'e-mail.
 */
public final class DigestService {
    private static final Logger LOGGER = Logger.getLogger(DigestService.class.getName());
    static final ZoneId PARIS = ZoneId.of("Europe/Paris");

    /** Types inclus par défaut (les modifications et suppressions d'envies sont du bruit pour un récapitulatif). */
    public static final List<NotificationType> DEFAULT_TYPES = List.of(
            NotificationType.ADD_NOTE, NotificationType.ADD_WISH, NotificationType.GIVEN_WISH,
            NotificationType.ADD_USER, NotificationType.NEW_LIST);

    private DigestService() { }

    public static DigestFrequency frequency(AppUser user) {
        return user.getDigestFrequency() == null ? DigestFrequency.DAILY : user.getDigestFrequency();
    }

    public static List<NotificationType> types(AppUser user) {
        return user.getDigestTypes() == null ? DEFAULT_TYPES : user.getDigestTypes();
    }

    /** Message prêt à envoyer. */
    public static final class Digest {
        public final String subject;
        public final String text;
        public final String html;
        public final int count;
        /** true si c'est un aperçu de test (dernières notifications, lues ou non), pas un vrai récapitulatif. */
        public final boolean apercu;

        Digest(String subject, String text, String html, int count, boolean apercu) {
            this.subject = subject;
            this.text = text;
            this.html = html;
            this.apercu = apercu;
            this.count = count;
        }
    }

    /** Résultat d'un passage. */
    public static final class Result {
        public int sent;
        public int skipped;
        public int failed;

        @Override
        public String toString() {
            return "envoyés=" + sent + ", sans nouveauté ou non concernés=" + skipped + ", échecs=" + failed;
        }
    }

    /** La personne doit-elle recevoir un récapitulatif ce jour-là ? (hebdomadaire : le lundi, heure de Paris) */
    static boolean due(AppUser user, Date now) {
        switch (frequency(user)) {
            case DAILY:
                return true;
            case WEEKLY:
                return ZonedDateTime.ofInstant(now.toInstant(), PARIS).getDayOfWeek() == DayOfWeek.MONDAY;
            default:
                return false;
        }
    }

    /** Notifications à inclure : non lues, pas déjà envoyées, des types choisis. */
    static List<Notification> pending(AppUser user, Date now) {
        long windowMs = (frequency(user) == DigestFrequency.WEEKLY ? 7L : 1L) * 24 * 3600 * 1000;
        long since = now.getTime() - windowMs;
        if (user.getLastDigestSent() != null) {
            since = Math.max(since, user.getLastDigestSent().getTime());
        }
        final long after = since;
        final List<NotificationType> wanted = types(user);
        return NotificationsService.list(user).stream()
                .filter(n -> n.getDate() != null && n.getDate().getTime() > after && n.getType() != null)
                // non lue d'après le curseur effectif de sa liste (curseur global ou curseur de la liste) ;
                // sans aucun curseur (jamais ouvert l'app), tout est considéré non lu
                .filter(n -> {
                    Date curseur = NotificationsService.seenCursorFor(user, n.getListId());
                    return curseur == null || n.getDate().after(curseur);
                })
                .filter(n -> wanted.contains(n.getType()))
                .collect(Collectors.toList());
    }

    /** @return le récapitulatif, ou null s'il n'y a rien de nouveau. */
    public static Digest build(AppUser user, Date now, String baseUrl, String secret) {
        List<Notification> items = pending(user, now);
        if (items.isEmpty()) {
            return null;
        }
        return compose(user, items, baseUrl, secret, false);
    }

    /**
     * Aperçu de test pour le bouton « Envoyer l'e-mail maintenant » : les {@code max} dernières notifications
     * de la personne, lues ou non, clairement marquées comme aperçu. Sert à voir le rendu quand il n'y a
     * rien de nouveau. Ne change ni le lu/non lu ni la planification.
     * @return l'aperçu, ou null si la personne n'a aucune notification.
     */
    public static Digest buildPreview(AppUser user, Date now, String baseUrl, String secret, int max) {
        final List<NotificationType> wanted = types(user);
        List<Notification> items = NotificationsService.list(user).stream()
                .filter(n -> n.getDate() != null && n.getType() != null && wanted.contains(n.getType()))
                .limit(max)
                .collect(Collectors.toList());
        if (items.isEmpty()) {
            return null;
        }
        return compose(user, items, baseUrl, secret, true);
    }

    static Digest compose(AppUser user, List<Notification> items, String baseUrl, String secret, boolean apercu) {
        Map<String, List<Notification>> byList = new LinkedHashMap<>();
        for (Notification n : items) {
            byList.computeIfAbsent(n.getListId() == null ? "" : n.getListId(), k -> new java.util.ArrayList<>()).add(n);
        }
        String name = user.getName() == null || user.getName().isBlank() ? "" : " " + user.getName();
        String subject = items.size() == 1 ? "1 nouveauté sur vos listes d'envies" : items.size() + " nouveautés sur vos listes d'envies";
        if (apercu) {
            subject = "[Aperçu de test] " + subject;
        }
        String open = baseUrl;
        String unsub = baseUrl + "/api/digest/unsubscribe?u=" + enc(user.getEmail()) + "&t=" + enc(DigestToken.sign(user.getEmail(), secret));

        StringBuilder text = new StringBuilder("Bonjour" + name + ",\n\nVoici ce qui s'est passé depuis votre dernière visite.\n");
        StringBuilder html = new StringBuilder("<div style=\"font-family:Arial,sans-serif;font-size:14px;color:#222;max-width:560px\">");
        html.append("<p>Bonjour").append(esc(name)).append(",</p><p>Voici ce qui s'est passé depuis votre dernière visite.</p>");
        if (apercu) {
            text.insert(0, "APERÇU DE TEST demandé depuis « Mes notifications » : ces nouveautés ont peut-être déjà été lues. "
                    + "Rien n'a été modifié (lu/non lu, planification).\n\n");
            html.insert(html.indexOf("<p>Bonjour"),
                    "<p style=\"background:#fff3cd;border:1px solid #e0a800;border-radius:4px;padding:8px 12px\">Aperçu de test demandé depuis « Mes notifications » : "
                    + "ces nouveautés ont peut-être déjà été lues. Rien n'a été modifié (lu/non lu, planification).</p>");
        }
        for (List<Notification> group : byList.values()) {
            String title = group.get(0).getListName() == null ? "Liste" : group.get(0).getListName();
            text.append("\n").append(title).append("\n");
            html.append("<p style=\"font-weight:bold;margin:16px 0 4px\">").append(esc(title)).append("</p>");
            for (Notification n : group) {
                String line = describe(n);
                text.append(" - ").append(line).append("\n");
                html.append("<div style=\"border-left:4px solid #1a73e8;background:#e8f0fe;padding:6px 10px;margin-bottom:4px\">")
                        .append(esc(line)).append("</div>");
            }
        }
        text.append("\nOuvrir mes notifications : ").append(open).append("\n\n")
                .append("Récapitulatif ").append(frequency(user) == DigestFrequency.WEEKLY ? "hebdomadaire" : "quotidien")
                .append(", envoyé seulement s'il y a du nouveau.\n\nNe plus recevoir ce récapitulatif (un clic, sans connexion) : ").append(unsub).append("\n");
        html.append("<p style=\"margin-top:18px\"><a href=\"").append(esc(open))
                .append("\" style=\"background:#6d4c41;color:#fff;padding:10px 18px;border-radius:4px;text-decoration:none\">Ouvrir mes notifications</a></p>")
                .append("<p style=\"color:#777;font-size:12px\">Récapitulatif ")
                .append(frequency(user) == DigestFrequency.WEEKLY ? "hebdomadaire" : "quotidien")
                .append(", envoyé seulement s'il y a du nouveau.</p>")
                .append("<p style=\"margin-top:14px;padding:10px 12px;border:1px solid #ccc;border-radius:4px;font-size:14px\">")
                .append("Vous ne voulez plus de ce mail ? <a href=\"").append(esc(unsub)).append("\" data-testid=\"unsubscribe\" style=\"font-weight:bold;color:#b3261e\">Ne plus recevoir ce récapitulatif</a>")
                .append(" (un clic, sans connexion ; vous pourrez le réactiver dans l'application).</p></div>");
        return new Digest(subject, text.toString(), html.toString(), items.size(), apercu);
    }

    /** Phrase décrivant la notification, sans jamais reprendre le texte d'un commentaire. */
    static String describe(Notification n) {
        String who = n.getActionUserName() == null ? "Quelqu'un" : n.getActionUserName();
        String msg = n.getMessage() == null ? "" : n.getMessage();
        switch (n.getType()) {
            case ADD_NOTE:
                return who + " a commenté une envie";
            case ADD_WISH:
                return who + " a ajouté l'envie « " + msg + " »";
            case UPDATE_WISH:
                return "L'envie « " + msg + " » a été mise à jour";
            case DELETE_WISH:
                return "L'envie « " + msg + " » a été supprimée";
            case GIVEN_WISH:
                return "L'envie « " + msg + " » sera offerte par " + who;
            case ARCHIVE_WISH:
                return who + " a archivé l'envie « " + msg + " »";
            case NEW_LIST:
                return who + " a créé la liste « " + msg + " »";
            case ADD_USER:
                return who + " vous a partagé la liste";
            default:
                return who + " a modifié une liste";
        }
    }

    /**
     * Passage quotidien (8 h) : envoie à chaque personne concernée. Une personne n'est marquée comme servie
     * qu'après un envoi réussi ; un échec n'empêche pas les autres.
     */
    public static Result runAll(Date now, MailSender sender, String baseUrl, String secret) {
        return runAll(now, sender, baseUrl, secret, null);
    }

    /**
     * Mode test : lit {@code DIGEST_TEST_RECIPIENTS} (adresses séparées par virgule, point-virgule ou espace).
     * @return null si la variable est absente ou vide (tout le monde reçoit), sinon l'ensemble des adresses autorisées en minuscules.
     */
    public static java.util.Set<String> testRecipients(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        java.util.Set<String> set = new java.util.HashSet<>();
        for (String a : raw.split("[,;\\s]+")) {
            if (!a.isBlank()) {
                set.add(a.trim().toLowerCase(java.util.Locale.ROOT));
            }
        }
        return set.isEmpty() ? null : set;
    }

    /**
     * @param allowed null = tout le monde ; sinon seules ces adresses reçoivent le récapitulatif. Les autres comptes
     *                ne sont pas marqués comme servis : ils recevront leur récapitulatif quand le mode test sera levé.
     */
    public static Result runAll(Date now, MailSender sender, String baseUrl, String secret, java.util.Set<String> allowed) {
        Result result = new Result();
        for (AppUser user : AppUserService.list()) {
            try {
                if (!due(user, now) || user.getEmail() == null || !user.getEmail().contains("@")) {
                    result.skipped++;
                    continue;
                }
                if (allowed != null && !allowed.contains(user.getEmail().trim().toLowerCase(java.util.Locale.ROOT))) {
                    result.skipped++;
                    continue;
                }
                Digest digest = build(user, now, baseUrl, secret);
                if (digest == null) {
                    result.skipped++;
                    continue;
                }
                String unsub = baseUrl + "/api/digest/unsubscribe?u=" + enc(user.getEmail()) + "&t=" + enc(DigestToken.sign(user.getEmail(), secret));
                sender.send(user.getEmail(), digest.subject, digest.text, digest.html, Map.of("List-Unsubscribe", "<" + unsub + ">", "List-Unsubscribe-Post", "List-Unsubscribe=One-Click"));
                user.setLastDigestSent(now);
                OfyService.ofy().save().entity(user).now();
                result.sent++;
            } catch (Exception e) {
                result.failed++;
                LOGGER.log(Level.WARNING, "Récapitulatif non envoyé à un utilisateur", e);
            }
        }
        return result;
    }

    /**
     * Bouton « Envoyer l'e-mail maintenant » : envoie le récapitulatif actuel à la seule personne connectée.
     * Ignore la planification ({@code due}) et le mode test ({@code DIGEST_TEST_RECIPIENTS}), et ne touche ni
     * au curseur lu/non lu ni à {@code lastDigestSent} : l'exécution planifiée suivante renverra le même contenu.
     * S'il n'y a rien de nouveau, envoie quand même un aperçu de test des dernières notifications (bouton de
     * test de rendu : il doit toujours envoyer).
     * @return le message envoyé (aperçu ou vrai récapitulatif), ou null si la personne n'a aucune notification.
     */
    public static Digest sendNow(AppUser user, Date now, MailSender sender, String baseUrl, String secret) throws Exception {
        Digest digest = build(user, now, baseUrl, secret);
        if (digest == null) {
            digest = buildPreview(user, now, baseUrl, secret, 10);
        }
        if (digest == null) {
            return null;
        }
        String unsub = baseUrl + "/api/digest/unsubscribe?u=" + enc(user.getEmail()) + "&t=" + enc(DigestToken.sign(user.getEmail(), secret));
        sender.send(user.getEmail(), digest.subject, digest.text, digest.html, Map.of("List-Unsubscribe", "<" + unsub + ">", "List-Unsubscribe-Post", "List-Unsubscribe=One-Click"));
        return digest;
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }

    static String esc(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }
}
