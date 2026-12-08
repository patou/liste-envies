package fr.desaintsteban.liste.envies.service;

import com.googlecode.objectify.Key;
import com.googlecode.objectify.LoadResult;
import com.googlecode.objectify.Objectify;
import com.googlecode.objectify.cmd.Query;
import com.googlecode.objectify.VoidWork;
import com.googlecode.objectify.Work;
import com.googlecode.objectify.cmd.Saver;
import fr.desaintsteban.liste.envies.dto.CommentDto;
import fr.desaintsteban.liste.envies.dto.WishDto;
import fr.desaintsteban.liste.envies.enums.CommentType;
import fr.desaintsteban.liste.envies.enums.UserShareType;
import fr.desaintsteban.liste.envies.enums.WishListState;
import fr.desaintsteban.liste.envies.enums.NotificationType;
import fr.desaintsteban.liste.envies.enums.SharingPrivacyType;
import fr.desaintsteban.liste.envies.enums.WishState;
import fr.desaintsteban.liste.envies.exception.NotAllowedException;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Comment;
import fr.desaintsteban.liste.envies.model.Person;
import fr.desaintsteban.liste.envies.model.PersonParticipant;
import fr.desaintsteban.liste.envies.model.UserShare;
import fr.desaintsteban.liste.envies.model.Wish;
import fr.desaintsteban.liste.envies.model.WishList;
import fr.desaintsteban.liste.envies.util.EncodeUtils;
import fr.desaintsteban.liste.envies.util.WishRules;

import java.util.Arrays;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

public final class WishesService {
    private WishesService() {
    }

    public static List<WishDto> list(AppUser user, String name) {
        return WishesService.list(user, name, false);
    }

    @Deprecated
    public static List<WishDto> list(AppUser user, String name, Boolean archive) {
        return list(user, name, archive ? WishState.ARCHIVED : WishState.ACTIVE);
    }

    public static List<WishDto> list(AppUser user, String name, WishState... states) {
        Objectify ofy = OfyService.ofy();
        Key<WishList> key = Key.create(WishList.class, name);
        LoadResult<WishList> loadResult = ofy.load().key(key); // Chargement asynchrone
        Query<Wish> query = ofy.load().type(Wish.class).ancestor(key);
        if (states.length == 1) {
            query = query.filter("state =", states[0]);
        } else if (states.length > 1) {
            query = query.filter("state IN", Arrays.asList(states));
        }
        List<Wish> list = query.list();
        WishList wishList = loadResult.safe();
        return WishRules.applyRules(user, wishList, list);
    }

    public static List<WishDto> listArchived(AppUser user, String name) {
        return list(user, name, WishState.ARCHIVED);
    }

    public static List<WishDto> archived(AppUser user) {
        Objectify ofy = OfyService.ofy();
        List<Wish> list = ofy.load().type(Wish.class).filter("userReceived =", user.getEmail()).list();
        return restrictComments(user, WishRules.applyRules(user, null, list));
    }

    public static List<WishDto> given(AppUser user) {
        Objectify ofy = OfyService.ofy();
        List<Wish> list = ofy.load().type(Wish.class).filter("userTake.email =", EncodeUtils.encode(user.getEmail()))
                .filter("state =", WishState.ACTIVE).list();
        return restrictComments(user, WishRules.applyRules(user, null, list));
    }

    /**
     * Les pages « j'offre » et « reçues » mélangent plusieurs listes : chaque envie est filtrée selon le rôle
     * de l'utilisateur dans SA liste, sinon un bénéficiaire verrait les commentaires cachés des archivées.
     */
    private static List<WishDto> restrictComments(AppUser user, List<WishDto> wishes) {
        // Un seul chargement par lot des listes concernées (pas une requête par liste).
        final java.util.Set<Key<WishList>> keys = wishes.stream()
                .map(WishDto::getListId)
                .filter(listId -> listId != null)
                .map(listId -> Key.create(WishList.class, listId))
                .collect(Collectors.toSet());
        final java.util.Map<Key<WishList>, WishList> lists = OfyService.ofy().load().keys(keys);
        wishes.forEach(wish -> WishRules.restrictComments(wish, user,
                wish.getListId() != null ? lists.get(Key.create(WishList.class, wish.getListId())) : null));
        return wishes;
    }

    public static List<WishDto> listAll() {
        List<Wish> list = OfyService.ofy().load().type(Wish.class).list();
        // On supprime toujours celui qui a donner le cadeaux
        return WishRules.applyRules(null, null, list);
    }

    public static List<WishDto> list(AppUser user, String name, String libelle) {
        Objectify ofy = OfyService.ofy();
        Key<WishList> parent = Key.create(WishList.class, name);
        LoadResult<WishList> loadResult = ofy.load().key(parent); // Chargement asynchrone
        List<Wish> list = ofy.load().type(Wish.class).ancestor(parent).filter("label >=", libelle)
                .filter("label <", libelle + "\uFFFD").list();
        WishList wishList = loadResult.now();
        return WishRules.applyRules(user, wishList, list);
    }

    public static void delete(final AppUser user, final String name, final Long itemid) {
        Objectify ofy = OfyService.ofy();
        final Key<WishList> parent = Key.create(WishList.class, name);
        final WishList wishList = ofy.load().key(parent).now();
        OfyService.ofy().transact(new VoidWork() {
            @Override
            public void vrun() {
                Objectify ofy = OfyService.ofy();
                Wish saved = ofy.load().key(Key.create(parent, Wish.class, itemid)).now();
                Saver saver = ofy.save();
                if (saved.hasUserTaken() && wishList.containsOwner(saved.getOwner().getEmail())) {
                    wishList.changeCountsCount(saved.getState(), WishState.DELETED);
                    saved.setState(WishState.DELETED);
                    saved.setStateDate(new Date());
                    saver.entity(saved);
                    saver.entity(wishList);
                } else {
                    wishList.decrCounts(saved.getState());
                    saver.entity(wishList);
                    ofy.delete().key(Key.create(parent, Wish.class, itemid)).now();
                }
                NotificationsService.notify(NotificationType.DELETE_WISH, user, wishList, true, saved.getLabel(),
                        itemid);
            }
        });
    }

    public static void archive(final AppUser user, final String name, final Long itemid) {
        Objectify ofy = OfyService.ofy();
        final Key<WishList> parent = Key.create(WishList.class, name);
        final WishList wishList = ofy.load().key(parent).now();
        OfyService.ofy().transact(new VoidWork() {
            @Override
            public void vrun() {
                Objectify ofy = OfyService.ofy();
                Wish saved = ofy.load().key(Key.create(parent, Wish.class, itemid)).now();
                Saver saver = ofy.save();
                wishList.changeCountsCount(saved.getState(), WishState.ARCHIVED);
                saved.setState(WishState.ARCHIVED);
                saved.setStateDate(new Date());
                saved.setUserReceived(wishList.getUsers()
                        .stream()
                        .filter(UserShare::isOwner)
                        .map(UserShare::getEmail)
                        .collect(Collectors.toList()));
                saver.entity(saved);
                saver.entity(wishList);

                NotificationsService.notify(NotificationType.ARCHIVE_WISH, user, wishList, true, saved.getLabel(),
                        saved.getId());

            }
        });
    }

    public static WishDto get(AppUser user, String name, Long itemid) {
        Objectify ofy = OfyService.ofy();
        Key<WishList> parent = Key.create(WishList.class, name);
        LoadResult<WishList> loadResult = ofy.load().key(parent); // Chargement asynchrone
        Wish wish = OfyService.ofy().load().key(Key.create(parent, Wish.class, itemid)).now();
        WishList wishList = loadResult.now();
        return WishRules.applyRules(user, wishList, wish);
    }

    public static WishDto give(final AppUser user, final String name, final Long itemId) {
        Objectify ofy = OfyService.ofy();
        final Key<WishList> parent = Key.create(WishList.class, name);
        final WishList wishList = ofy.load().key(parent).now();
        if (WishRules.canGive(wishList, user)) {
            return OfyService.ofy().transact(() -> {
                Objectify ofy1 = OfyService.ofy();
                Wish saved = ofy1.load().key(Key.create(parent, Wish.class, itemId)).now();
                Saver saver = ofy1.save();
                PersonParticipant personParticipant = new PersonParticipant();
                personParticipant.setEmail(user.getEmail());
                personParticipant.setName(user.getName());
                saved.addUserTake(personParticipant);
                saver.entity(saved);
                NotificationsService.notify(NotificationType.GIVEN_WISH, user, wishList, true, saved.getLabel(),
                        itemId);
                return WishRules.applyRules(user, wishList, saved);
            });
        }
        throw new NotAllowedException();
    }

    /**
     * Ajouter un commentaire
     * 
     * @param user    user qui ajoute le commentaire
     * @param itemId  id de l'envy
     * @param name    nom de la liste
     * @param comment le commentaire
     * @return
     */
    public static WishDto addComment(final AppUser user, final Long itemId, final String name,
            final CommentDto comment) {
        Objectify ofy = OfyService.ofy();
        final Key<WishList> parent = Key.create(WishList.class, name);
        final WishList wishList = ofy.load().key(parent).safe();
        if (user == null || user.getEmail() == null) {
            throw new NotAllowedException();
        }
        final boolean isOwner = wishList.containsOwner(user.getEmail());
        if (isOwner || wishList.getPrivacy() != SharingPrivacyType.PRIVATE
                || wishList.containsUser(user.getEmail())) {
            if (comment == null) {
                throw new IllegalArgumentException("Comment cannot be null");
            }
            // Audience choisie par l'auteur : PARTICIPANTS (juste les membres), ALL (membres et bénéficiaires),
            // OWNERS (juste les owners). L'auteur voit toujours son commentaire. Un bénéficiaire (owner) n'a que
            // deux audiences : OWNERS (juste les bénéficiaires) ou ALL (membres et bénéficiaires, par défaut).
            // Tout autre choix (« juste les membres », public...) est refusé. Une réponse copie la visibilité
            // de son parent : l'audience demandée n'est alors pas utilisée.
            final CommentType demande = comment.getType();
            final CommentType type;
            if (isOwner) {
                if (comment.getReplyTo() == null && demande != null && demande != CommentType.ALL
                        && demande != CommentType.OWNERS) {
                    throw new NotAllowedException();
                }
                type = demande == CommentType.OWNERS ? CommentType.OWNERS : CommentType.ALL;
            } else if (demande == CommentType.ALL || demande == CommentType.OWNERS || demande == CommentType.OFFERS) {
                type = demande;
            } else {
                type = CommentType.PARTICIPANTS;
            }
            return OfyService.ofy().transact(() -> {
                Objectify ofy1 = OfyService.ofy();
                Wish saved = ofy1.load().key(Key.create(parent, Wish.class, itemId)).now();
                Saver saver = ofy1.save();

                // OFFERS : réservé à ceux qui ont indiqué qu'ils offrent cette envie (et jamais un bénéficiaire).
                final java.util.Set<String> offrants = WishRules.emailsOffrants(saved.toDto());
                if (comment.getReplyTo() == null && type == CommentType.OFFERS && !offrants.contains(user.getEmail())) {
                    throw new NotAllowedException();
                }

                Comment commentToAdd = Comment.fromDto(comment, true);
                commentToAdd.setFrom(new Person(user, true));
                commentToAdd.setType(type);
                commentToAdd.setId(UUID.randomUUID().toString());
                commentToAdd.setReplyTo(null);
                String parentAuthor = null;
                CommentType finalType = type;
                if (comment.getReplyTo() != null) {
                    // Réponse : elle copie la visibilité du commentaire parent, que l'on doit pouvoir lire.
                    Comment parentComment = saved.getComments() == null ? null : saved.getComments().stream()
                            .filter(c -> comment.getReplyTo().equals(c.getIdOrLegacy())).findFirst().orElse(null);
                    if (parentComment == null || !WishRules.isCommentVisible(parentComment.toDto(),
                            isOwner ? WishListState.OWNER : wishList.containsUser(user.getEmail()) ? WishListState.SHARED : WishListState.LOGGED,
                            user.getEmail(), null, offrants)) {
                        throw new IllegalArgumentException("Parent comment not found");
                    }
                    finalType = parentComment.getType();
                    commentToAdd.setType(finalType);
                    commentToAdd.setReplyTo(parentComment.getIdOrLegacy());
                    parentAuthor = parentComment.getFrom() != null ? parentComment.getFrom().getEmail() : null;
                }
                saved.addComment(commentToAdd);
                saver.entity(saved);
                final CommentType notifType = finalType;
                final String notifParentAuthor = parentAuthor;

                // Seuls les destinataires du commentaire sont notifiés, jamais une personne qui ne peut pas le lire.
                NotificationsService.notify(NotificationType.ADD_NOTE, user, wishList,
                        userShare -> userShare.getEmail() != null && (userShare.getEmail().equals(notifParentAuthor)
                                || (notifType == CommentType.OFFERS ? offrants.contains(userShare.getEmail())
                                : notifType == CommentType.OWNERS ? userShare.getType() == UserShareType.OWNER
                                : notifType == CommentType.ALL || notifType == CommentType.PUBLIC
                                        || userShare.getType() != UserShareType.OWNER)),
                        comment.getText(), itemId);

                return WishRules.applyRules(user, wishList, saved);
            });
        }
        throw new NotAllowedException();
    }

    /**
     * Annuler le fait de donner un cadeau.
     *
     * @param user   current user
     * @param name   nom de la liste
     * @param itemId wish id.
     * @return l'envy modifié.
     */
    public static WishDto cancel(final AppUser user, String name, final Long itemId) {
        Objectify ofy = OfyService.ofy();
        final Key<WishList> parent = Key.create(WishList.class, name);
        WishList wishList = ofy.load().key(parent).now();
        if (WishRules.canGive(wishList, user)) {
            return OfyService.ofy().transact(() -> {
                Objectify ofy1 = OfyService.ofy();
                Wish saved = ofy1.load().key(Key.create(parent, Wish.class, itemId)).now();
                Saver saver = ofy1.save();
                saved.removeUserTake(user.getEmail());
                saver.entity(saved);
                return WishRules.applyRules(user, wishList, saved);
            });
        }
        throw new NotAllowedException();
    }

    /**
     * Créer ou mettre à jour une envie
     * 
     * @param user l'utilisateur qui as fait la modification
     * @param name le nom de la liste
     * @param item l'envy a ajouter ou modifier
     * @return l'envy modifié.
     */
    public static WishDto createOrUpdate(final AppUser user, final String name, final Wish item) {
        Objectify ofy = OfyService.ofy();
        final Key<WishList> parent = Key.create(WishList.class, name);
        final WishList wishList = ofy.load().key(parent).safe();
        if (!WishRules.canAddWish(wishList, item, user)) {
            throw new NotAllowedException();
        }
        return OfyService.ofy().transact(() -> {
            Objectify ofy1 = OfyService.ofy();
            Saver saver = ofy1.save();
            boolean add = true;
            item.setList(parent);
            if (item.getId() != null) {
                Wish saved = ofy1.load().key(Key.create(parent, Wish.class, item.getId())).now();
                // On verifie si on a le droit de modifier l'envie
                if (!WishRules.canUpdateWish(wishList, saved, user)) {
                    throw new NotAllowedException();
                }
                item.setUserTake(saved.getUserTake());
                item.setComments(saved.getComments());
                item.setOwner(saved.getOwner());
                if (saved.getState() != item.getState()) {
                    wishList.changeCountsCount(saved.getState(), item.getState());
                    item.setStateDate(new Date());
                    saver.entity(wishList);
                }
                add = false;
            } else {
                wishList.incrCounts(item.getState());
                item.setStateDate(new Date());
                saver.entity(wishList);
            }
            if (item.getOwner() == null) {
                item.setOwner(new Person(user, false));
            }
            boolean containsOwner = wishList.containsOwner(item.getOwner().getEmail());
            item.setSuggest(!containsOwner);
            item.setDate(new Date());
            Key<Wish> key = saver.entity(item).now();

            NotificationsService.notify((add) ? NotificationType.ADD_WISH : NotificationType.UPDATE_WISH, user,
                    wishList, !containsOwner, item.getLabel(), item.getId());
            // return item.toDto(containsOwner);
            return WishRules.applyRules(user, wishList, item);
        });
    }
}
