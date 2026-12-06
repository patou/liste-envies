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
public class NotificationsReadStateTest extends IsolatedDatastoreTest {

    private AppUser user(String email) {
        AppUser u = new AppUser(email, "Camille");
        OfyService.ofy().save().entity(u).now();
        return u;
    }

    private void notif(String message, String... users) {
        Notification n = new Notification();
        n.setType(NotificationType.ADD_WISH);
        n.setListId("noel");
        n.setListName("Noël");
        n.setMessage(message);
        n.setDate(new Date());
        n.setUser(List.of(users));
        OfyService.ofy().save().entity(n).now();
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
}
