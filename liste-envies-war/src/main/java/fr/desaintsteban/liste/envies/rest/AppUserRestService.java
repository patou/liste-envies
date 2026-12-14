package fr.desaintsteban.liste.envies.rest;

import fr.desaintsteban.liste.envies.dto.AppUserDto;
import fr.desaintsteban.liste.envies.dto.NotificationDto;
import fr.desaintsteban.liste.envies.dto.WishDto;
import fr.desaintsteban.liste.envies.exception.NotAllowedException;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Notification;
import fr.desaintsteban.liste.envies.service.AppUserService;
import fr.desaintsteban.liste.envies.service.NotificationsService;
import fr.desaintsteban.liste.envies.service.WishesService;
import fr.desaintsteban.liste.envies.util.ServletUtils;

import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import java.util.ArrayList;
import java.util.List;
import java.util.logging.Logger;

import static java.util.stream.Collectors.toList;

@Path("/utilisateur")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class AppUserRestService {
    private static final Logger LOGGER = Logger.getLogger(AppUserRestService.class.getName());

    @GET
    public List<AppUserDto> getAppUsers() {
        final AppUser user = ServletUtils.getUserConnected();
        LOGGER.info("List appuser");
        List<AppUser> list = AppUserService.list();
        List<AppUserDto> convertList = list.stream().map(appUser -> new AppUserDto(appUser.getEmail(), appUser.getName(),   appUser.getPicture(),  appUser.getBirthday(), appUser.isNewUser())).collect(toList());
        return convertList;
    }

    @GET
    @Path("/my")
    public AppUserDto getMyAccount() {
        AppUser appUser = ServletUtils.getUserConnected();
        return new AppUserDto(appUser.getEmail(), appUser.getName(), appUser.getPicture(), appUser.getBirthday(), appUser.isNewUser());
    }

    @POST
    @Path("/{email}")
    public AppUserDto addUser(@PathParam("email") String email, AppUserDto appUser) {
        final AppUser user = ServletUtils.getUserConnected();
        if (user.isAdmin()) {
            LOGGER.info("Put " + appUser.getEmail());
            AppUser orUpdate = AppUserService.createOrUpdate(new AppUser(appUser.getEmail(), appUser.getName(), appUser.getBirthday()));
            return new AppUserDto(orUpdate.getEmail(), orUpdate.getName(), orUpdate.getPicture(), orUpdate.getBirthday(), orUpdate.isNewUser());
        }
        throw new NotAllowedException();
    }

    @GET
    @Path("/{email}")
    public AppUserDto getUser(@PathParam("email") String email) {
        LOGGER.info("Get " + email);
        AppUser appUser = AppUserService.get(email);
        return new AppUserDto(appUser.getEmail(), appUser.getName(), appUser.getPicture(), appUser.getBirthday(), appUser.isNewUser());
    }


    @GET
    @Path("/{email}/notifications")
    public List<NotificationDto> getUserNotifications(@PathParam("email") String email) {
        final AppUser user = ServletUtils.getUserConnected();
        return NotificationsService.listWithReadState(user);
    }

    /** Marque les notifications comme lues (jusqu'à {@code upTo}, en millisecondes, ou tout si absent ; avec {@code listId}, seulement celles de cette liste). */
    @POST
    @Path("/{email}/notifications/seen")
    public void markNotificationsSeen(@PathParam("email") String email, @QueryParam("upTo") Long upTo, @QueryParam("listId") String listId) {
        final AppUser user = ServletUtils.getUserConnected();
        NotificationsService.markSeen(user, upTo == null ? null : new java.util.Date(upTo), listId);
    }


    @POST
    @Path("/{email}/notifications/read-ids")
    public List<String> markNotificationIdsSeen(List<String> ids) {
        return NotificationsService.markIdsSeen(ServletUtils.getUserConnected(), ids);
    }

    @GET
    @Path("/{email}/notifications/preferences")
    public fr.desaintsteban.liste.envies.dto.NotificationPreferencesDto getNotificationPreferences(@PathParam("email") String email) {
        return NotificationsService.preferences(ServletUtils.getUserConnected());
    }

    @PUT
    @Path("/{email}/notifications/preferences")
    public fr.desaintsteban.liste.envies.dto.NotificationPreferencesDto saveNotificationPreferences(
            @PathParam("email") String email, fr.desaintsteban.liste.envies.dto.NotificationPreferencesDto prefs) {
        return NotificationsService.savePreferences(ServletUtils.getUserConnected(), prefs);
    }


    @PUT
    @Path("/{email}/notifications/push-token")
    public void registerPushToken(@PathParam("email") String email, java.util.Map<String, String> body) {
        fr.desaintsteban.liste.envies.push.PushService.register(ServletUtils.getUserConnected(), body == null ? null : body.get("token"));
    }

    @POST
    @Path("/{email}/notifications/push-token/delete")
    public void unregisterPushToken(@PathParam("email") String email, java.util.Map<String, String> body) {
        fr.desaintsteban.liste.envies.push.PushService.unregister(ServletUtils.getUserConnected(), body == null ? null : body.get("token"));
    }

    /**
     * Clé publique Web Push (VAPID) du projet Firebase de cet environnement, lue dans la variable d'environnement
     * VAPID_PUBLIC_KEY (injectée au déploiement depuis les variables GitHub). Vide si non configurée : le
     * navigateur désactive alors les notifications push. C'est une clé publique, sans secret.
     */
    @GET
    @Path("/{email}/notifications/push-config")
    public java.util.Map<String, String> pushConfig(@PathParam("email") String email) {
        ServletUtils.getUserConnected();
        return java.util.Map.of("vapidKey", fr.desaintsteban.liste.envies.push.PushService.vapidPublicKey(System.getenv("VAPID_PUBLIC_KEY")));
    }

    /** Bouton « Envoyer une notification de test » : push au seul utilisateur connecté, sans toucher au lu/non lu. */
    @POST
    @Path("/{email}/notifications/push-test")
    public java.util.Map<String, Object> pushTest(@PathParam("email") String email) {
        AppUser user = ServletUtils.getUserConnected();
        var resultat = fr.desaintsteban.liste.envies.push.PushService.tester(user);
        int n = resultat.envoyes();
        String message;
        if (n > 0) {
            message = "Notification de test acceptée par Firebase pour " + n + (n > 1 ? " appareils." : " appareil.")
                    + (resultat.echecs() > 0 ? " Échec sur au moins un autre appareil." : "");
        } else if (resultat.echecs() > 0) {
            message = "Firebase n'a pas pu envoyer la notification de test. Réessayez plus tard.";
        } else {
            message = "Aucun appareil n'est enregistré : activez d'abord les notifications sur cet appareil.";
        }
        return java.util.Map.of("envoye", n > 0, "appareils", n, "message", message);
    }

    @DELETE
    @Path("/{email}")
    public void deleteUser(@PathParam("email") String email){
        final AppUser user = ServletUtils.getUserConnected();
        if(user.isAdmin()){
            LOGGER.info("Delete " + email);
            AppUserService.delete(email);
        }
    }

    @GET
    @Path("/{email}/archived")
    public List<WishDto> getArchivedWished(@PathParam("email") String email) {
        final AppUser user = ServletUtils.getUserConnected();
        LOGGER.info("List archive from " +  email);
        return WishesService.archived(user);
    }


    @GET
    @Path("/{email}/given")
    public List<WishDto> getGivenWished(@PathParam("email") String email) {
        final AppUser user = ServletUtils.getUserConnected();
        LOGGER.info("List given of " + email);
        return WishesService.given(user);
    }
}
