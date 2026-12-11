package fr.desaintsteban.liste.envies;

import fr.desaintsteban.liste.envies.dto.NotificationDto;
import fr.desaintsteban.liste.envies.enums.NotificationType;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Notification;
import fr.desaintsteban.liste.envies.service.NotificationsService;
import fr.desaintsteban.liste.envies.service.OfyService;
import org.junit.jupiter.api.Test;

import java.util.Date;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Notifications lues / non lues d'après un curseur de lecture par utilisateur. */
public class NotificationsReadStateTest extends BaseDatastoreTest {

    private AppUser user(String email) {
        AppUser u = new AppUser(email, "Camille");
        OfyService.ofy().save().entity(u).now();
        return u;
    }

    private void notif(String message, String... users) {
        notifDans("noel", "Noël", message, users);
    }

    private void notifDans(String listId, String listName, String message, String... users) {
        Notification n = new Notification();
        n.setType(NotificationType.ADD_WISH);
        n.setListId(listId);
        n.setListName(listName);
        n.setMessage(message);
        n.setDate(new Date());
        n.setUser(List.of(users));
        OfyService.ofy().save().entity(n).now();
    }

    @Test
    public void marqueUnIdentifiantSansToucherLesAutresAlertesDeMemeDate() {
        AppUser camille = user("camille@x.fr");
        camille.setLastNotificationsSeen(new Date(0));
        OfyService.ofy().save().entity(camille).now();
        Date date = new Date();
        Notification affichee = new Notification();
        Notification jamaisAffichee = new Notification();
        Notification autreCompte = new Notification();
        for (Notification n : List.of(affichee, jamaisAffichee, autreCompte)) {
            n.setDate(date);
            n.setUser(List.of(n == autreCompte ? "noa@x.fr" : "camille@x.fr"));
            OfyService.ofy().save().entity(n).now();
        }
        String id = affichee.toDto().getId();
        assertThat(NotificationsService.markIdsSeen(camille, List.of(id, autreCompte.toDto().getId(), "abc"))).containsExactly(id);
        OfyService.ofy().clear();
        AppUser courant = OfyService.ofy().load().type(AppUser.class).id("camille@x.fr").now();
        assertThat(NotificationsService.listWithReadState(courant)).filteredOn(NotificationDto::isUnread)
                .extracting(NotificationDto::getId).containsExactly(jamaisAffichee.toDto().getId());
        assertThat(courant.getNotificationsLues()).containsOnlyKeys(id);
    }

    private void pause() throws InterruptedException {
        Thread.sleep(25);
    }

    @Test
    public void premiereLectureConsidereLHistoriqueCommeLu() throws Exception {
        AppUser camille = user("camille@x.fr");
        notif("ancien", "camille@x.fr");
        pause();

        List<NotificationDto> premiere = NotificationsService.listWithReadState(camille);
        assertThat(premiere).extracting("message").containsExactly("ancien");
        assertThat(premiere).allMatch(n -> !n.isUnread());
        assertThat(camille.getLastNotificationsSeen()).isNotNull();

        pause();
        notif("nouveau", "camille@x.fr");
        List<NotificationDto> suivante = NotificationsService.listWithReadState(camille);
        assertThat(suivante).filteredOn(NotificationDto::isUnread).extracting("message").containsExactly("nouveau");
        assertThat(suivante).filteredOn(n -> !n.isUnread()).extracting("message").containsExactly("ancien");
    }

    @Test
    public void marquerLuRemetToutEnLuEtSeulesLesSuivantesRestentNonLues() throws Exception {
        AppUser camille = user("camille@x.fr");
        NotificationsService.listWithReadState(camille);
        pause();
        notif("a", "camille@x.fr");
        notif("b", "camille@x.fr");
        pause();
        assertThat(NotificationsService.listWithReadState(camille)).allMatch(NotificationDto::isUnread);

        NotificationsService.markSeen(camille, null);
        assertThat(NotificationsService.listWithReadState(camille)).allMatch(n -> !n.isUnread());

        pause();
        notif("c", "camille@x.fr");
        assertThat(NotificationsService.listWithReadState(camille))
                .filteredOn(NotificationDto::isUnread).extracting("message").containsExactly("c");
    }

    @Test
    public void leCurseurNeReculeJamaisNiNeDepasseLeMaintenant() throws Exception {
        AppUser camille = user("camille@x.fr");
        NotificationsService.listWithReadState(camille);
        Date avant = camille.getLastNotificationsSeen();

        NotificationsService.markSeen(camille, new Date(avant.getTime() - 3600_000));
        assertThat(camille.getLastNotificationsSeen()).isEqualTo(avant);

        Date futur = new Date(System.currentTimeMillis() + 3600_000L * 24);
        NotificationsService.markSeen(camille, futur);
        assertThat(camille.getLastNotificationsSeen()).isBefore(futur);
    }

    @Test
    public void lesLecturesSontIndependantesParUtilisateur() throws Exception {
        AppUser camille = user("camille@x.fr");
        AppUser lucas = user("lucas@x.fr");
        NotificationsService.listWithReadState(camille);
        NotificationsService.listWithReadState(lucas);
        pause();
        notif("pour-tous", "camille@x.fr", "lucas@x.fr");
        pause();

        NotificationsService.markSeen(camille, null);
        assertThat(NotificationsService.listWithReadState(camille)).allMatch(n -> !n.isUnread());
        assertThat(NotificationsService.listWithReadState(lucas)).allMatch(NotificationDto::isUnread);
    }

    @Test
    public void marquerJusquaUneDateGardeLesPlusRecentesNonLues() throws Exception {
        AppUser camille = user("camille@x.fr");
        NotificationsService.listWithReadState(camille);
        pause();
        notif("vue", "camille@x.fr");
        pause();
        Date jusque = new Date();
        pause();
        notif("arrivee-pendant-la-lecture", "camille@x.fr");

        NotificationsService.markSeen(camille, jusque);
        assertThat(NotificationsService.listWithReadState(camille))
                .filteredOn(NotificationDto::isUnread).extracting("message").containsExactly("arrivee-pendant-la-lecture");
    }

    @Test
    public void visiterUneListeNeMarqueLuesQueSesNotifications() throws Exception {
        AppUser camille = user("camille@x.fr");
        NotificationsService.listWithReadState(camille);
        pause();
        notifDans("noel", "Noël", "dans-noel", "camille@x.fr");
        pause();
        notifDans("anniv", "Anniversaire", "dans-anniv", "camille@x.fr");
        pause();
        assertThat(NotificationsService.listWithReadState(camille)).allMatch(NotificationDto::isUnread);

        // Camille consulte la liste « noel » : seules ses notifications sont lues
        NotificationsService.markSeen(camille, null, "noel");
        List<NotificationDto> apres = NotificationsService.listWithReadState(camille);
        assertThat(apres).filteredOn(NotificationDto::isUnread).extracting("message").containsExactly("dans-anniv");
        assertThat(apres).filteredOn(n -> !n.isUnread()).extracting("message").containsExactly("dans-noel");

        // Une nouveauté sur « noel » redevient non lue, « anniv » reste non lue
        pause();
        notifDans("noel", "Noël", "nouveau-noel", "camille@x.fr");
        assertThat(NotificationsService.listWithReadState(camille))
                .filteredOn(NotificationDto::isUnread).extracting("message")
                .containsExactlyInAnyOrder("dans-anniv", "nouveau-noel");
    }

    @Test
    public void leCurseurParListeNeReculeJamaisEtToutMarquerLuCouvreToutesLesListes() throws Exception {
        AppUser camille = user("camille@x.fr");
        NotificationsService.listWithReadState(camille);
        pause();
        notifDans("noel", "Noël", "n1", "camille@x.fr");
        pause();

        NotificationsService.markSeen(camille, null, "noel");
        Date curseurNoel = camille.getLastNotificationsSeenByList().get("noel");
        assertThat(curseurNoel).isNotNull();

        // un marquage plus ancien ne recule pas le curseur de la liste
        NotificationsService.markSeen(camille, new Date(curseurNoel.getTime() - 3600_000), "noel");
        assertThat(camille.getLastNotificationsSeenByList().get("noel")).isEqualTo(curseurNoel);

        // « tout marquer comme lu » (curseur global) couvre aussi les listes déjà lues par liste
        pause();
        notifDans("anniv", "Anniversaire", "a1", "camille@x.fr");
        NotificationsService.markSeen(camille, null);
        assertThat(NotificationsService.listWithReadState(camille)).allMatch(n -> !n.isUnread());
    }
}
