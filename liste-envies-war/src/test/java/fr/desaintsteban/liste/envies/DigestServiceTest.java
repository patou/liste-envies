package fr.desaintsteban.liste.envies;

import fr.desaintsteban.liste.envies.digest.DigestService;
import fr.desaintsteban.liste.envies.digest.DigestToken;
import fr.desaintsteban.liste.envies.digest.MailSender;
import fr.desaintsteban.liste.envies.enums.DigestFrequency;
import fr.desaintsteban.liste.envies.enums.NotificationType;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Notification;
import fr.desaintsteban.liste.envies.service.AppUserService;
import fr.desaintsteban.liste.envies.service.NotificationsService;
import fr.desaintsteban.liste.envies.service.OfyService;
import org.junit.jupiter.api.Test;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Récapitulatif par e-mail : seulement le nouveau, des types choisis, visibilité respectée, aucun envoi réel. */
public class DigestServiceTest extends BaseDatastoreTest {
    private static final String BASE = "https://liste.example.test";
    private static final String SECRET = "secret-de-test";

    /** Expéditeur factice : garde les messages au lieu de les envoyer. */
    static class FakeSender implements MailSender {
        final List<String[]> sent = new ArrayList<>();
        final List<Map<String, String>> headers = new ArrayList<>();
        boolean failFor;
        String failTo;

        @Override
        public void send(String to, String subject, String text, String html, Map<String, String> h) throws Exception {
            if (to.equals(failTo)) throw new Exception("boîte pleine");
            sent.add(new String[]{to, subject, text, html});
            headers.add(h);
        }
    }

    private AppUser user(String email, String name) {
        AppUser u = new AppUser(email, name);
        OfyService.ofy().save().entity(u).now();
        return u;
    }

    private Notification notif(NotificationType type, String message, Date date, String... users) {
        Notification n = new Notification();
        n.setType(type);
        n.setListId("noel");
        n.setListName("Noël de Lucas");
        n.setActionUser("lucas@x.fr");
        n.setActionUserName("Lucas");
        n.setMessage(message);
        n.setDate(date);
        n.setUser(List.of(users));
        OfyService.ofy().save().entity(n).now();
        return n;
    }

    private Date ago(long hours) {
        return new Date(System.currentTimeMillis() - hours * 3600_000L);
    }

    @Test
    public void envoieSeulementLeNouveauAuxPersonnesConcernees() {
        user("camille@x.fr", "Camille");
        user("noa@x.fr", "Noa");
        notif(NotificationType.ADD_WISH, "Lampe LED", ago(2), "camille@x.fr");
        FakeSender sender = new FakeSender();

        DigestService.Result r = DigestService.runAll(new Date(), sender, BASE, SECRET);

        assertThat(r.sent).isEqualTo(1);
        assertThat(sender.sent).hasSize(1);
        assertThat(sender.sent.get(0)[0]).isEqualTo("camille@x.fr");
        assertThat(sender.sent.get(0)[1]).isEqualTo("1 nouveauté sur vos listes d'envies");
        assertThat(sender.sent.get(0)[2]).contains("Lucas a ajouté l'envie « Lampe LED »").contains(BASE);
        assertThat(sender.headers.get(0).get("List-Unsubscribe")).startsWith("<" + BASE + "/api/digest/unsubscribe?u=");
    }

    @Test
    public void modeTestSeulesLesAdressesAutoriseesRecoivent() {
        user("camille@x.fr", "Camille");
        user("noa@x.fr", "Noa");
        notif(NotificationType.ADD_WISH, "Lampe LED", ago(2), "camille@x.fr", "noa@x.fr");
        FakeSender sender = new FakeSender();

        DigestService.Result r = DigestService.runAll(new Date(), sender, BASE, SECRET, DigestService.testRecipients(" Camille@X.fr ; autre@x.fr"));

        assertThat(r.sent).isEqualTo(1);
        assertThat(sender.sent).hasSize(1);
        assertThat(sender.sent.get(0)[0]).isEqualTo("camille@x.fr");
        // Noa n'a pas été marquée comme servie : elle recevra son récapitulatif quand le mode test sera levé
        assertThat(DigestService.runAll(new Date(), sender, BASE, SECRET, null).sent).isEqualTo(1);
        assertThat(sender.sent.get(1)[0]).isEqualTo("noa@x.fr");
    }

    @Test
    public void modeTestAbsentOuVideToutLeMonde() {
        assertThat(DigestService.testRecipients(null)).isNull();
        assertThat(DigestService.testRecipients("  ")).isNull();
        assertThat(DigestService.testRecipients(" , ; ")).isNull();
        assertThat(DigestService.testRecipients("a@x.fr,b@x.fr c@x.fr")).containsExactlyInAnyOrder("a@x.fr", "b@x.fr", "c@x.fr");
    }

    @Test
    public void pasDeDoubleEnvoiEtRienSiRienDeNouveau() {
        user("camille@x.fr", "Camille");
        notif(NotificationType.ADD_WISH, "Lampe LED", ago(2), "camille@x.fr");
        FakeSender sender = new FakeSender();
        Date now = new Date();
        assertThat(DigestService.runAll(now, sender, BASE, SECRET).sent).isEqualTo(1);
        assertThat(DigestService.runAll(new Date(now.getTime() + 1000), sender, BASE, SECRET).sent).isEqualTo(0);
        assertThat(sender.sent).hasSize(1);
    }

    @Test
    public void lesNotificationsDejaLuesNeSontPasRenvoyeesParMail() {
        AppUser camille = user("camille@x.fr", "Camille");
        notif(NotificationType.ADD_WISH, "Lue", ago(5), "camille@x.fr");
        NotificationsService.markSeen(camille, null);
        notif(NotificationType.ADD_WISH, "Pas lue", new Date(System.currentTimeMillis() + 5), "camille@x.fr");
        FakeSender sender = new FakeSender();

        DigestService.runAll(new Date(System.currentTimeMillis() + 100), sender, BASE, SECRET);

        assertThat(sender.sent).hasSize(1);
        assertThat(sender.sent.get(0)[2]).contains("Pas lue").doesNotContain("Lue »");
    }

    @Test
    public void respecteLesPreferencesJamaisHebdoEtTypes() {
        AppUser jamais = user("jamais@x.fr", "J");
        jamais.setDigestFrequency(DigestFrequency.NEVER);
        OfyService.ofy().save().entity(jamais).now();
        AppUser typé = user("type@x.fr", "T");
        typé.setDigestTypes(List.of(NotificationType.GIVEN_WISH));
        OfyService.ofy().save().entity(typé).now();
        notif(NotificationType.ADD_WISH, "Ajout", ago(1), "jamais@x.fr", "type@x.fr");
        notif(NotificationType.GIVEN_WISH, "Offerte", ago(1), "type@x.fr");
        FakeSender sender = new FakeSender();

        DigestService.runAll(new Date(), sender, BASE, SECRET);

        assertThat(sender.sent).hasSize(1);
        assertThat(sender.sent.get(0)[0]).isEqualTo("type@x.fr");
        assertThat(sender.sent.get(0)[2]).contains("Offerte").doesNotContain("Ajout");
    }

    @Test
    public void hebdomadaireSeulementLeLundi() {
        AppUser hebdo = user("hebdo@x.fr", "H");
        hebdo.setDigestFrequency(DigestFrequency.WEEKLY);
        OfyService.ofy().save().entity(hebdo).now();
        ZonedDateTime lundi = ZonedDateTime.now(ZoneId.of("Europe/Paris")).with(java.time.temporal.TemporalAdjusters.previousOrSame(java.time.DayOfWeek.MONDAY)).withHour(8);
        ZonedDateTime mardi = lundi.plusDays(1);
        notif(NotificationType.ADD_WISH, "Récente", new Date(lundi.toInstant().toEpochMilli() - 3600_000), "hebdo@x.fr");
        FakeSender sender = new FakeSender();

        assertThat(DigestService.runAll(Date.from(mardi.toInstant()), sender, BASE, SECRET).sent).isEqualTo(0);
        assertThat(DigestService.runAll(Date.from(lundi.toInstant()), sender, BASE, SECRET).sent).isEqualTo(1);
        assertThat(sender.sent.get(0)[2]).contains("hebdomadaire");
    }

    @Test
    public void leTexteDUnCommentaireNEstJamaisRecopieDansLeMail() {
        user("camille@x.fr", "Camille");
        notif(NotificationType.ADD_NOTE, "SECRET-cadeau-surprise", ago(1), "camille@x.fr");
        FakeSender sender = new FakeSender();

        DigestService.runAll(new Date(), sender, BASE, SECRET);

        assertThat(sender.sent).hasSize(1);
        assertThat(sender.sent.get(0)[2]).contains("Lucas a commenté une envie").doesNotContain("SECRET-cadeau-surprise");
        assertThat(sender.sent.get(0)[3]).doesNotContain("SECRET-cadeau-surprise");
    }

    @Test
    public void unCommentaireNonDestineAUnePersonneNeLuiEstJamaisEnvoye() {
        user("camille@x.fr", "Camille");
        user("benef@x.fr", "Bénéficiaire");
        // destinataires fixés à la création selon l'audience : le bénéficiaire n'y figure pas
        notif(NotificationType.ADD_NOTE, "entre membres", ago(1), "camille@x.fr");
        FakeSender sender = new FakeSender();

        DigestService.runAll(new Date(), sender, BASE, SECRET);

        assertThat(sender.sent).extracting(m -> m[0]).containsExactly("camille@x.fr");
    }

    @Test
    public void unEchecNArretePasLesAutresEtNeMarquePasLaPersonneCommeServie() {
        user("camille@x.fr", "Camille");
        user("noa@x.fr", "Noa");
        notif(NotificationType.ADD_WISH, "X", ago(1), "camille@x.fr", "noa@x.fr");
        FakeSender sender = new FakeSender();
        sender.failTo = "camille@x.fr";

        DigestService.Result r = DigestService.runAll(new Date(), sender, BASE, SECRET);

        assertThat(r.failed).isEqualTo(1);
        assertThat(r.sent).isEqualTo(1);
        assertThat(AppUserService.get("camille@x.fr").getLastDigestSent()).isNull();
        assertThat(AppUserService.get("noa@x.fr").getLastDigestSent()).isNotNull();
    }

    @Test
    public void leContenuEstEchappeEnHtml() {
        user("camille@x.fr", "Camille");
        notif(NotificationType.ADD_WISH, "<script>alert(1)</script>", ago(1), "camille@x.fr");
        FakeSender sender = new FakeSender();

        DigestService.runAll(new Date(), sender, BASE, SECRET);

        assertThat(sender.sent.get(0)[3]).doesNotContain("<script>").contains("&lt;script&gt;");
    }

    @Test
    public void leJetonDeDesabonnementEstSigneParAdresse() {
        String t = DigestToken.sign("camille@x.fr", SECRET);
        assertThat(DigestToken.verify("camille@x.fr", t, SECRET)).isTrue();
        assertThat(DigestToken.verify("noa@x.fr", t, SECRET)).isFalse();
        assertThat(DigestToken.verify("camille@x.fr", t, "autre")).isFalse();
        assertThat(DigestToken.verify("camille@x.fr", t, "")).isFalse();
        assertThat(DigestToken.verify("camille@x.fr", null, SECRET)).isFalse();
    }

    @Test
    public void lesPreferencesSontLuesAvecLesDefautsPuisEnregistrees() {
        AppUser camille = user("camille@x.fr", "Camille");
        assertThat(NotificationsService.preferences(camille).getDigestFrequency()).isEqualTo(DigestFrequency.DAILY);
        assertThat(NotificationsService.preferences(camille).getDigestTypes()).containsExactlyElementsOf(DigestService.DEFAULT_TYPES);

        NotificationsService.savePreferences(camille, new fr.desaintsteban.liste.envies.dto.NotificationPreferencesDto(
                DigestFrequency.WEEKLY, List.of(NotificationType.ADD_NOTE, NotificationType.ADD_NOTE)));
        AppUser relu = AppUserService.get("camille@x.fr");
        assertThat(relu.getDigestFrequency()).isEqualTo(DigestFrequency.WEEKLY);
        assertThat(relu.getDigestTypes()).containsExactly(NotificationType.ADD_NOTE);
    }

    @Test
    public void unSeulClicSurLeLienDuMailCoupeLEnvoiSansConnexionEtLeReglageReactive() throws Exception {
        user("camille@x.fr", "Camille");
        notif(NotificationType.ADD_WISH, "Lampe LED", ago(2), "camille@x.fr");
        FakeSender sender = new FakeSender();
        DigestService.runAll(new Date(), sender, BASE, SECRET);
        assertThat(sender.sent).hasSize(1);
        // le lien du mail est bien visible et sa version texte aussi
        assertThat(sender.sent.get(0)[3]).contains("data-testid=\"unsubscribe\"").contains("Ne plus recevoir ce récapitulatif");
        assertThat(sender.sent.get(0)[2]).contains("Ne plus recevoir ce récapitulatif");
        assertThat(sender.headers.get(0)).containsEntry("List-Unsubscribe-Post", "List-Unsubscribe=One-Click");
        // on suit le lien tel qu'il est dans le mail
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("u=([^&\\s\"]+)&(?:amp;)?t=([^&\\s\"]+)").matcher(sender.sent.get(0)[2]);
        assertThat(m.find()).isTrue();
        String email = java.net.URLDecoder.decode(m.group(1), java.nio.charset.StandardCharsets.UTF_8);
        String token = java.net.URLDecoder.decode(m.group(2), java.nio.charset.StandardCharsets.UTF_8);
        assertThat(fr.desaintsteban.liste.envies.rest.DigestRestService.class).isNotNull();
        var r = unsub(email, token);
        assertThat(r.getStatus()).isEqualTo(200);
        assertThat(DigestService.frequency(AppUserService.get("camille@x.fr"))).isEqualTo(DigestFrequency.NEVER);
        // plus aucun mail
        notif(NotificationType.ADD_WISH, "Autre", ago(1), "camille@x.fr");
        FakeSender apres = new FakeSender();
        DigestService.runAll(new Date(), apres, BASE, SECRET);
        assertThat(apres.sent).isEmpty();
        // jeton falsifié : refus, réglage inchangé
        user("noa@x.fr", "Noa");
        assertThat(unsub("noa@x.fr", token).getStatus()).isEqualTo(400);
        assertThat(DigestService.frequency(AppUserService.get("noa@x.fr"))).isEqualTo(DigestFrequency.DAILY);
        // réactivation par le réglage
        AppUser c = AppUserService.get("camille@x.fr");
        NotificationsService.savePreferences(c, new fr.desaintsteban.liste.envies.dto.NotificationPreferencesDto(DigestFrequency.DAILY, null));
        assertThat(DigestService.frequency(AppUserService.get("camille@x.fr"))).isEqualTo(DigestFrequency.DAILY);
    }

    @Test
    public void envoyerMaintenantEnvoieLesDernieresNotificationsLuesOuNonSansToucherAuPlanning() throws Exception {
        AppUser u = user("camille@x.fr", "Camille");
        notif(NotificationType.ADD_WISH, "Lampe LED", ago(2), "camille@x.fr");
        FakeSender sender = new FakeSender();
        DigestService.Digest d = DigestService.sendNow(u, new Date(), sender, BASE, SECRET);
        assertThat(d.apercu).isTrue();
        assertThat(d.exemple).isFalse();
        assertThat(d.count).isEqualTo(1);
        assertThat(d.subject).startsWith("[Aperçu de test]");
        assertThat(sender.sent).hasSize(1);
        assertThat(sender.sent.get(0)[0]).isEqualTo("camille@x.fr");
        assertThat(sender.headers.get(0)).containsKey("List-Unsubscribe-Post");
        // ni lastDigestSent ni curseur touchés : le récap planifié renverra le même contenu
        assertThat(AppUserService.get("camille@x.fr").getLastDigestSent()).isNull();
        assertThat(DigestService.runAll(new Date(), sender, BASE, SECRET).sent).isEqualTo(1);
    }

    @Test
    public void envoyerMaintenantInclutLesNotificationsDejaLuesEtSePlafonneADix() throws Exception {
        AppUser u = user("camille@x.fr", "Camille");
        for (int i = 0; i < 12; i++) {
            notif(NotificationType.ADD_WISH, "Envie " + i, ago(i + 1), "camille@x.fr");
        }
        // tout est lu : le récap planifié n'enverrait rien, le bouton montre quand même les 10 dernières
        NotificationsService.markSeen(AppUserService.get("camille@x.fr"), new Date());
        FakeSender sender = new FakeSender();
        DigestService.Digest d = DigestService.sendNow(AppUserService.get("camille@x.fr"), new Date(), sender, BASE, SECRET);
        assertThat(d.count).isEqualTo(10);
        assertThat(d.exemple).isFalse();
        assertThat(d.html).contains("Aperçu de test").contains("Envie 0").doesNotContain("Envie 11");
        assertThat(sender.sent).hasSize(1);
        assertThat(AppUserService.get("camille@x.fr").getLastDigestSent()).isNull();
        assertThat(DigestService.runAll(new Date(), sender, BASE, SECRET).sent).isEqualTo(0);
        assertThat(sender.sent).hasSize(1); // l'aperçu seulement
    }

    @Test
    public void envoyerMaintenantSansAucuneNotificationEnvoieDesExemplesMarques() throws Exception {
        AppUser u = user("camille@x.fr", "Camille");
        FakeSender sender = new FakeSender();
        DigestService.Digest d = DigestService.sendNow(u, new Date(), sender, BASE, SECRET);
        assertThat(d.exemple).isTrue();
        assertThat(d.count).isEqualTo(3);
        assertThat(d.subject).startsWith("[Aperçu de test : EXEMPLES fictifs]");
        assertThat(d.html).contains("EXEMPLES fictifs").contains("(EXEMPLE)");
        assertThat(d.text).contains("(EXEMPLE)");
        assertThat(sender.sent).hasSize(1);
        // rien n'est enregistré : aucune notification créée, planning intact
        assertThat(NotificationsService.list(AppUserService.get("camille@x.fr"))).isEmpty();
        assertThat(AppUserService.get("camille@x.fr").getLastDigestSent()).isNull();
    }

    private static jakarta.ws.rs.core.Response unsub(String email, String token) throws Exception {
        var m = fr.desaintsteban.liste.envies.rest.DigestRestService.class.getDeclaredMethod("unsubscribe", String.class, String.class, String.class);
        m.setAccessible(true);
        return (jakarta.ws.rs.core.Response) m.invoke(null, email, token, SECRET);
    }
}
