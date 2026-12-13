package fr.desaintsteban.liste.envies;

import fr.desaintsteban.liste.envies.enums.NotificationType;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Notification;
import fr.desaintsteban.liste.envies.push.FcmPushSender;
import fr.desaintsteban.liste.envies.push.PushSender;
import fr.desaintsteban.liste.envies.push.PushService;
import fr.desaintsteban.liste.envies.service.OfyService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.logging.Handler;
import java.util.logging.LogRecord;
import java.util.logging.Logger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Web push : jetons par appareil, destinataires filtrés, texte générique, jetons périmés oubliés. */
public class PushServiceTest extends BaseDatastoreTest {
    static class Fake implements PushSender {
        final List<String[]> envois = new ArrayList<>();
        final List<String> perimes = new ArrayList<>();
        final List<String> refus = new ArrayList<>();
        boolean disponible = true;
        int verifications;

        @Override
        public boolean estDisponible() {
            verifications++;
            return disponible;
        }

        @Override
        public boolean send(String token, String title, String body, String link) {
            envois.add(new String[]{token, title, body, link});
            if (refus.contains(token)) throw new IllegalStateException("Refus simulé");
            return !perimes.contains(token);
        }
    }

    private Fake fake;

    @BeforeEach
    public void brancher() {
        fake = new Fake();
        PushService.setSender(fake);
    }

    @AfterEach
    public void debrancher() {
        PushService.setSender(new fr.desaintsteban.liste.envies.push.FcmPushSender());
    }

    private AppUser user(String email) {
        AppUser u = new AppUser(email, email);
        OfyService.ofy().save().entity(u).now();
        return u;
    }

    private Notification notif(NotificationType type, String message, String... users) {
        Notification n = new Notification();
        n.setType(type);
        n.setListId("noel");
        n.setListName("Noël de Lucas");
        n.setActionUser("lucas@x.fr");
        n.setActionUserName("Lucas");
        n.setMessage(message);
        n.setDate(new Date());
        n.setUser(List.of(users));
        return n;
    }

    @Test
    public void jetonEnregistreUneSeuleFoisEtLimite() {
        AppUser u = user("camille@x.fr");
        PushService.register(u, "a");
        PushService.register(u, "a");
        assertThat(OfyService.ofy().load().type(AppUser.class).id("camille@x.fr").now().getPushTokens()).containsExactly("a");
        for (int i = 0; i < 8; i++) PushService.register(u, "t" + i);
        assertThat(u.getPushTokens()).hasSize(5).contains("t7").doesNotContain("a");
        PushService.unregister(u, "t7");
        assertThat(OfyService.ofy().load().type(AppUser.class).id("camille@x.fr").now().getPushTokens()).doesNotContain("t7");
    }

    @Test
    public void seulsLesDestinatairesAvecJetonRecoivent() {
        PushService.register(user("camille@x.fr"), "tok-camille");
        user("noa@x.fr"); // sans appareil
        PushService.register(user("hors@x.fr"), "tok-hors"); // pas destinataire
        PushService.notifier(notif(NotificationType.ADD_WISH, "Lampe LED", "camille@x.fr", "noa@x.fr")).join();
        assertThat(fake.envois).hasSize(1);
        assertThat(fake.envois.get(0)[0]).isEqualTo("tok-camille");
    }

    @Test
    public void lienPointeSurLaListeEtLEnvie() {
        Notification n = notif(NotificationType.ADD_NOTE, "x", "camille@x.fr");
        n.setWishId(42L);
        assertThat(PushService.lien(n, "https://test.example.com/"))
                .isEqualTo("https://test.example.com/noel/toOffer?envie=42");
    }

    @Test
    public void lienSansBaseResteNulEtSansListePointeSurLaRacine() {
        Notification n = notif(NotificationType.ADD_NOTE, "x", "camille@x.fr");
        assertThat(PushService.lien(n, null)).isNull();
        assertThat(PushService.lien(n, " ")).isNull();
        n.setListId(null);
        assertThat(PushService.lien(n, "https://test.example.com")).isEqualTo("https://test.example.com");
    }

    @Test
    public void lienEnvieArchiveeEtSupprimee() {
        Notification archivee = notif(NotificationType.ARCHIVE_WISH, "x", "camille@x.fr");
        archivee.setWishId(7L);
        assertThat(PushService.lien(archivee, "https://test.example.com"))
                .isEqualTo("https://test.example.com/noel/archived?envie=7");
        Notification supprimee = notif(NotificationType.DELETE_WISH, "x", "camille@x.fr");
        supprimee.setWishId(7L);
        assertThat(PushService.lien(supprimee, "https://test.example.com"))
                .isEqualTo("https://test.example.com/noel/toOffer");
    }

    @Test
    public void texteGeneriqueSansContenuDeCommentaire() {
        PushService.register(user("camille@x.fr"), "tok");
        PushService.notifier(notif(NotificationType.ADD_NOTE, "Surprise : je lui offre le vélo", "camille@x.fr")).join();
        assertThat(fake.envois).hasSize(1);
        String tout = String.join(" ", fake.envois.get(0));
        assertThat(tout).doesNotContain("vélo").doesNotContain("Surprise").doesNotContain("Noël de Lucas");
        assertThat(fake.envois.get(0)[2]).isEqualTo("Lucas a laissé un commentaire.");
    }

    @Test
    public void respecteLesTypesChoisis() {
        AppUser u = user("camille@x.fr");
        u.setDigestTypes(List.of(NotificationType.ADD_WISH));
        PushService.register(u, "tok");
        PushService.notifier(notif(NotificationType.ADD_NOTE, "x", "camille@x.fr")).join();
        assertThat(fake.envois).isEmpty();
    }

    @Test
    public void jetonPerimeOublie() {
        AppUser u = user("camille@x.fr");
        PushService.register(u, "vieux");
        PushService.register(u, "neuf");
        fake.perimes.add("vieux");
        PushService.notifier(notif(NotificationType.ADD_WISH, "x", "camille@x.fr")).join();
        // L'envoi a eu lieu dans une autre session Objectify (tâche de fond) : on vide le cache de session avant de relire.
        OfyService.ofy().clear();
        assertThat(OfyService.ofy().load().type(AppUser.class).id("camille@x.fr").now().getPushTokens()).containsExactly("neuf");
    }

    @Test
    public void pushDeTestVaATousLesAppareilsEtOublieLesPerimes() {
        AppUser u = user("camille@x.fr");
        PushService.register(u, "a");
        PushService.register(u, "b");
        fake.perimes.add("b");
        assertThat(PushService.tester(u).envoyes()).isEqualTo(1);
        assertThat(fake.envois).hasSize(2);
        assertThat(fake.envois.get(0)[2]).contains("test");
        assertThat(OfyService.ofy().load().type(AppUser.class).id("camille@x.fr").now().getPushTokens()).containsExactly("a");
        assertThat(OfyService.ofy().load().type(Notification.class).list()).isEmpty();
    }

    @Test
    public void pushDeTestSansAppareil() {
        AppUser u = user("camille@x.fr");
        assertThat(PushService.tester(u)).isEqualTo(new PushService.ResultatTest(0, 0));
        assertThat(fake.envois).isEmpty();
    }

    @Test
    public void firebaseNonConfigureNeComptePasCommeUnEnvoi() {
        assertThatThrownBy(() -> new FcmPushSender().send("fictif", "Titre", "Corps", null))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    public void refusFcmNeComptePasCommeUnEnvoiEtNeSupprimePasLeJeton() {
        AppUser u = user("camille@x.fr");
        PushService.register(u, "a");
        fake.refus.add("a");
        assertThat(PushService.tester(u)).isEqualTo(new PushService.ResultatTest(0, 1));
        assertThat(u.getPushTokens()).containsExactly("a");
    }

    @Test
    public void firebaseIndisponibleInterromptLesDeuxParcoursAvantLaBoucle() {
        AppUser u = user("camille@x.fr");
        PushService.register(u, "a");
        PushService.register(u, "b");
        fake.disponible = false;

        assertThat(journaliser(() -> {
            assertThat(PushService.tester(u)).isEqualTo(new PushService.ResultatTest(0, 2));
            PushService.notifier(notif(NotificationType.ADD_WISH, "Lampe", "camille@x.fr")).join();
        })).singleElement().asString().contains("Firebase non initialisé");
        assertThat(fake.verifications).isEqualTo(2);
        assertThat(fake.envois).isEmpty();
        assertThat(u.getPushTokens()).containsExactly("a", "b");
    }

    @Test
    public void lesRefusSontRegroupesSansReessayerNiBloquerUnAutreAppareil() {
        AppUser u = user("camille@x.fr");
        PushService.register(u, "a");
        PushService.register(u, "b");
        PushService.register(u, "c");
        fake.refus.addAll(List.of("a", "b"));

        assertThat(journaliser(() -> {
            assertThat(PushService.tester(u)).isEqualTo(new PushService.ResultatTest(1, 2));
            PushService.notifier(notif(NotificationType.ADD_WISH, "Lampe", "camille@x.fr")).join();
        })).containsExactly(
                "push de test non envoyé (2 échec(s), première erreur) : Refus simulé",
                "push non envoyé (2 échec(s), première erreur) : Refus simulé");
        assertThat(fake.envois).extracting(envoi -> envoi[0]).containsExactly("a", "b", "c", "a", "b", "c");
        assertThat(u.getPushTokens()).containsExactly("a", "b", "c");
    }

    private static List<String> journaliser(Runnable action) {
        List<String> messages = new ArrayList<>();
        Logger logger = Logger.getLogger(PushService.class.getName());
        Handler listener = new Handler() {
            @Override public void publish(LogRecord event) {
                messages.add(event.getMessage() + (event.getThrown() == null ? "" : " : " + event.getThrown().getMessage()));
            }
            @Override public void flush() { }
            @Override public void close() { }
        };
        logger.addHandler(listener);
        try {
            action.run();
            return messages;
        } finally {
            logger.removeHandler(listener);
        }
    }

    @Test
    public void cleVapidAbsenteOuVideDonneUneChaineVide() {
        assertThat(PushService.vapidPublicKey(null)).isEmpty();
        assertThat(PushService.vapidPublicKey("  ")).isEmpty();
        assertThat(PushService.vapidPublicKey(" BKabc \n")).isEqualTo("BKabc");
    }
}
