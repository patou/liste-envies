package fr.desaintsteban.liste.envies.service;

import com.googlecode.objectify.cmd.Query;
import com.googlecode.objectify.cmd.Saver;
import fr.desaintsteban.liste.envies.dto.NotificationDto;
import fr.desaintsteban.liste.envies.enums.NotificationType;
import fr.desaintsteban.liste.envies.enums.UserShareType;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Notification;
import fr.desaintsteban.liste.envies.model.UserShare;
import fr.desaintsteban.liste.envies.model.Wish;
import fr.desaintsteban.liste.envies.model.WishList;

import java.util.Date;
import java.util.List;
import java.util.Map;

import static java.util.stream.Collectors.toList;

public final class NotificationsService {
    private NotificationsService() {}

	public static List<WishList> list() {
		List<WishList> list = OfyService.ofy().load().type(WishList.class).list();
		return list;
	}

	/** Préférences de récapitulatif de l'utilisateur (valeurs par défaut comprises). */
	public static fr.desaintsteban.liste.envies.dto.NotificationPreferencesDto preferences(AppUser user) {
		return new fr.desaintsteban.liste.envies.dto.NotificationPreferencesDto(
				fr.desaintsteban.liste.envies.digest.DigestService.frequency(user),
				fr.desaintsteban.liste.envies.digest.DigestService.types(user));
	}

	/** Enregistre les préférences ; une valeur absente laisse le réglage actuel inchangé. */
	public static fr.desaintsteban.liste.envies.dto.NotificationPreferencesDto savePreferences(
			AppUser user, fr.desaintsteban.liste.envies.dto.NotificationPreferencesDto prefs) {
		if (prefs != null) {
			if (prefs.getDigestFrequency() != null) {
				user.setDigestFrequency(prefs.getDigestFrequency());
			}
			if (prefs.getDigestTypes() != null) {
				user.setDigestTypes(prefs.getDigestTypes().stream().filter(java.util.Objects::nonNull).distinct().collect(toList()));
			}
			OfyService.ofy().save().entity(user).now();
		}
		return preferences(user);
	}

	/** Durée d'historique affichée (les notifications plus anciennes ne sont plus proposées). */
	static final long HISTORIQUE_MS = 30L * 24 * 3600 * 1000;

	public static List<Notification> list(AppUser user) {
		Query<Notification> filter = OfyService.ofy().load().type(Notification.class).filter("user =", user.getEmail());
		Date depuis = new Date(System.currentTimeMillis() - HISTORIQUE_MS);
		if (user.getLastNotification() != null && user.getLastNotification().after(depuis))
			depuis = user.getLastNotification();
		filter = filter.filter("date >=", depuis);
		List<Notification> list = filter.order("-date").limit(35).list();
		return list;
	}

	/**
	 * Curseur de lecture de l'utilisateur. À la première utilisation (compte existant sans curseur), tout
	 * l'historique actuel est considéré comme lu : seules les notifications suivantes seront « non lues ».
	 */
	public static Date readCursor(AppUser user) {
		if (user.getLastNotificationsSeen() == null) {
			user.setLastNotificationsSeen(new Date());
			OfyService.ofy().save().entity(user).now();
		}
		return user.getLastNotificationsSeen();
	}

	/** Notifications de l'utilisateur, chacune marquée lue ou non lue d'après son curseur de lecture. */
	public static List<NotificationDto> listWithReadState(AppUser user) {
		readCursor(user);
		return list(user).stream().map(n -> {
			NotificationDto dto = n.toDto();
			dto.setUnread(isUnread(user, n));
			return dto;
		}).collect(toList());
	}

	public static boolean isUnread(AppUser user, Notification n) {
		Date curseur = seenCursorFor(user, n.getListId());
		return n.getDate() != null && (curseur == null || n.getDate().after(curseur))
				&& (n.getId() == null || !user.getNotificationsLues().containsKey(n.getId().toString()));
	}

	/** Marque seulement les identifiants demandés dont l'utilisateur est destinataire. */
	public static List<String> markIdsSeen(AppUser user, List<String> ids) {
		if (ids == null || ids.isEmpty() || ids.size() > 100) return List.of();
		List<Long> numeric = ids.stream().filter(java.util.Objects::nonNull)
				.filter(id -> id.matches("[1-9][0-9]{0,18}"))
				.map(id -> { try { return Long.valueOf(id); } catch (NumberFormatException e) { return null; } })
				.filter(java.util.Objects::nonNull).distinct().toList();
		if (numeric.isEmpty()) return List.of();
		Date limite = new Date(System.currentTimeMillis() - HISTORIQUE_MS);
		var concernees = OfyService.ofy().load().type(Notification.class).ids(numeric).values().stream()
				.filter(n -> n.getUser() != null && n.getUser().contains(user.getEmail())
						&& n.getDate() != null && !n.getDate().before(limite)).toList();
		if (concernees.isEmpty()) return List.of();
		return OfyService.ofy().transact(() -> {
			AppUser courant = OfyService.ofy().load().type(AppUser.class).id(user.getEmail()).now();
			if (courant == null) return List.of();
			var lues = courant.getNotificationsLues();
			lues.values().removeIf(date -> date.before(limite));
			concernees.forEach(n -> lues.put(n.getId().toString(), n.getDate()));
			OfyService.ofy().save().entity(courant).now();
			return concernees.stream().map(n -> n.getId().toString()).toList();
		});
	}

	/**
	 * Curseur effectif pour une liste : le plus récent du curseur global et du curseur propre à la liste
	 * (consulter une liste marque lues ses notifications, pas celles des autres listes).
	 */
	public static Date readCursorFor(AppUser user, String listId) {
		Date cursor = readCursor(user);
		if (listId != null) {
			Date parListe = user.getLastNotificationsSeenByList().get(listId);
			if (parListe != null && parListe.after(cursor)) {
				cursor = parListe;
			}
		}
		return cursor;
	}

	/**
	 * Curseur effectif d'une liste sans rien initialiser ni enregistrer (utilisé par le récapitulatif) :
	 * null si l'utilisateur n'a encore aucun curseur, donc tout est « non lu ».
	 */
	public static Date seenCursorFor(AppUser user, String listId) {
		Date cursor = user.getLastNotificationsSeen();
		if (listId != null) {
			Date parListe = user.getLastNotificationsSeenByList().get(listId);
			if (parListe != null && (cursor == null || parListe.after(cursor))) {
				cursor = parListe;
			}
		}
		return cursor;
	}

	/**
	 * Marque comme lues les notifications jusqu'à {@code upTo} (la plus récente affichée par le client), sans
	 * jamais reculer le curseur ni dépasser l'instant présent. Sans {@code upTo}, tout est marqué lu.
	 * Avec {@code listId}, seul le curseur de cette liste avance : les autres listes gardent leurs non lues.
	 */
	public static Date markSeen(AppUser user, Date upTo) {
		return markSeen(user, upTo, null);
	}

	public static Date markSeen(AppUser user, Date upTo, String listId) {
		final Date now = new Date();
		Date target = (upTo == null || upTo.after(now)) ? now : upTo;
		if (listId != null && !listId.isBlank()) {
			Map<String, Date> parListe = user.getLastNotificationsSeenByList();
			Date current = parListe.get(listId);
			if (current == null || target.after(current)) {
				parListe.put(listId, target);
				user.setLastNotificationsSeenByList(parListe);
				OfyService.ofy().save().entity(user).now();
			}
			return parListe.get(listId);
		}
		Date current = user.getLastNotificationsSeen();
		if (current == null || target.after(current)) {
			user.setLastNotificationsSeen(target);
			OfyService.ofy().save().entity(user).now();
		}
		return user.getLastNotificationsSeen();
	}

	public static Notification notify(NotificationType type, final AppUser currentUser, WishList wishList, boolean noOwners) {
		return notify(type, currentUser, wishList, noOwners, "");
	}

	public static Notification notify(NotificationType type, final AppUser currentUser, final WishList wishList, boolean noOwners, final String message) {
		return notify(type, currentUser, wishList, noOwners, message, null);
	}

     public static Notification notify(NotificationType type, final AppUser currentUser, final WishList wishList, boolean noOwners, final String message, final Long wishId) {
		 return notify(type, currentUser, wishList,
				 userShare -> userShare.getType() != UserShareType.OWNER || !noOwners, message, wishId);
	 }

	/** Notifie uniquement les personnes de la liste acceptées par le filtre (l'auteur de l'action n'est jamais notifié). */
	public static Notification notify(NotificationType type, final AppUser currentUser, final WishList wishList,
									  final java.util.function.Predicate<UserShare> recipients, final String message, final Long wishId) {
		 final Notification newNotif = new Notification();

		 newNotif.setType(type);
		 newNotif.setListId(wishList.getName());
		 newNotif.setListName(wishList.getTitle());
		 newNotif.setDate(new Date());
		 newNotif.setMessage(message);
		 newNotif.setActionUser(currentUser.getEmail());
		 newNotif.setActionUserName(currentUser.getName());
		 newNotif.setActionUserPicture(currentUser.getPicture());


		 newNotif.setUser(wishList.getUsers().stream()
				 .filter(userShare ->
						 recipients.test(userShare)
								 && !userShare.getEmail().equals(currentUser.getEmail()))
				 .map(UserShare::getEmail).collect(toList()));

		 if (wishId != null) {
			 newNotif.setWishId(wishId);
		 }

		final Notification saved = OfyService.ofy().transact(() -> {
            final Saver saver = OfyService.ofy().save();
            saver.entities(newNotif).now();
            return newNotif;
        });
		fr.desaintsteban.liste.envies.push.PushService.notifier(saved);
		return saved;
	}



	public static Notification notifyUserAddedToList(final WishList list, List<String> users, final AppUser currentUser) {
		final Notification newNotif = new Notification();
		newNotif.setType(NotificationType.ADD_USER);
		newNotif.setListId(list.getName());
		newNotif.setListName(list.getTitle());
		newNotif.setUser(users);
		newNotif.setDate(new Date());
		newNotif.setActionUser(currentUser.getEmail());
		newNotif.setActionUserName(currentUser.getName());
		newNotif.setActionUserPicture(currentUser.getPicture());
		final Notification saved = OfyService.ofy().transact(() -> {
            final Saver saver = OfyService.ofy().save();
            saver.entities(newNotif).now();
            //sendMailAddToList(newNotif, currentUser);
            return newNotif;
        });
		fr.desaintsteban.liste.envies.push.PushService.notifier(saved);
		return saved;
	}

	/*
	public static boolean sendMailAddToList(Notification newNotif, AppUser currentUser) {
		Properties props = new Properties();
		Session session = Session.getDefaultInstance(props, null);

		try {
			String addedUser = newNotif.getAddedUserEmail();

			if (addedUser == null) return false;

			Message msg = new MimeMessage(session);
			msg.setFrom(new InternetAddress(currentUser.getEmail(), currentUser.getName()+ " - via list-envies"));

			msg.addRecipient(Message.RecipientType.TO,
					new InternetAddress(addedUser, addedUser));
			msg.setSubject("Viens découvrir ma liste d'envie");
			msg.setText("Bonjour, je t'ai ajouté à ma liste d'envie. viens la découvrir sur http://liste-envie.desaintsteban.fr/#/");
			Transport.send(msg);
			return true;
		} catch (AddressException e) {
			// ...
			return false;
		} catch (MessagingException e) {
			// ...
			return false;
		} catch (UnsupportedEncodingException e) {
			// ...
			return false;
		}
	}*/
}
