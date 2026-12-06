package fr.desaintsteban.liste.envies.util;

import fr.desaintsteban.liste.envies.dto.PersonParticipantDto;
import fr.desaintsteban.liste.envies.dto.UserShareDto;
import fr.desaintsteban.liste.envies.dto.CommentDto;
import fr.desaintsteban.liste.envies.dto.WishDto;
import fr.desaintsteban.liste.envies.dto.WishListDto;
import fr.desaintsteban.liste.envies.enums.CommentType;
import fr.desaintsteban.liste.envies.enums.SharingPrivacyType;
import fr.desaintsteban.liste.envies.enums.UserShareType;
import fr.desaintsteban.liste.envies.enums.WishListState;
import fr.desaintsteban.liste.envies.enums.WishListStatus;
import fr.desaintsteban.liste.envies.enums.WishOptionType;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Person;
import fr.desaintsteban.liste.envies.model.UserShare;
import fr.desaintsteban.liste.envies.model.Wish;
import fr.desaintsteban.liste.envies.model.WishList;
import fr.desaintsteban.liste.envies.service.AppUserService;
import fr.desaintsteban.liste.envies.service.WishListService;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Stream;

import static fr.desaintsteban.liste.envies.util.StringUtils.isNullOrEmpty;
import static java.util.stream.Collectors.toList;
import static java.util.stream.Collectors.toSet;

/**
 * This class is for save all list
 */
public class WishRules {

    public static boolean canGive(WishList wishList, AppUser user) {
        return canGive(wishList, user, true);
    }
    public static boolean canGive(WishList wishList, AppUser user, boolean autoJoin) {
        if (wishList != null && user.getEmail() != null && wishList.getPrivacy() != null && !wishList.containsOwner(user.getEmail())) {
            switch (wishList.getPrivacy()) {
                case PRIVATE:
                    // En mode privé, on ne peut participer que si l'on fait partis de la liste
                    return wishList.containsUser(user.getEmail());
                case OPEN:
                    //Si on est pas dans la liste des utilisateurs on est automatiquement ajouté
                    if (!wishList.containsUser(user.getEmail()) && autoJoin) {
                        WishListService.addUser(user, wishList);
                    }
                case PUBLIC:
                    //En mode ouvert ou public on peut participer à un cadeau.
                    return true;
            }
        }
        return false;
    }

    public static List<WishDto> applyRules(AppUser user, WishList wishList, List<Wish> wishes) {
        WishOptionType type = computeWishOptionsType(user, wishList);
        boolean owner = computeWishListState(user, wishList) == WishListState.OWNER;
        List<WishDto> brutes = wishes.stream().map(Wish::toDto).collect(toList());
        // Ceux qui offrent chaque envie, relevés avant que les règles de la liste ne masquent les offrants.
        final java.util.Map<WishDto, java.util.Set<String>> offrants = new java.util.IdentityHashMap<>();
        brutes.forEach(dto -> offrants.put(dto, emailsOffrants(dto)));
        List<WishDto> wishDtos = computePermissions(filterWishList(brutes, type, owner), user, wishList);
        if (wishList != null) {
            wishDtos.forEach(wishDto -> restrictComments(wishDto, user, wishList,
                    offrants.getOrDefault(wishDto, emailsOffrants(wishDto))));
        }
        if (wishList == null) {
            fillListTitle(wishDtos);
        }
        return wishDtos;
    }

    public static List<WishDto> applyRulesArchived(AppUser user, WishList wishList, List<Wish> wishes) {
        WishOptionType type = WishOptionType.ALL_SUGGEST;
        boolean owner = computeWishListState(user, wishList) == WishListState.OWNER;
        return computePermissionsArchived(filterWishList(wishes.stream().map(Wish::toDto).collect(toList()), type, owner), user, wishList);
    }

    public static WishDto applyRules(AppUser user, WishList wishList, Wish wish) {
        WishOptionType type = computeWishOptionsType(user, wishList);
        WishDto brute = wish.toDto();
        final java.util.Set<String> offrants = emailsOffrants(brute);
        WishDto wishDto = cleanWish(brute, type, computeWishListState(user, wishList) == WishListState.OWNER);
        computePermissions(wishDto, user, wishList, computeWishListState(user, wishList));
        restrictComments(wishDto, user, wishList, offrants);
        return wishDto;
    }

    /**
     * Ne garde que les commentaires que cette personne a le droit de voir, selon son rôle dans la liste de l'envie
     * (liste inconnue = simple utilisateur connecté). L'auteur voit toujours ses propres commentaires.
     * À appliquer sur toute envie renvoyée à un utilisateur, y compris les pages « j'offre » et « reçues ».
     */
    public static WishDto restrictComments(WishDto wishDto, AppUser user, WishList wishList) {
        return restrictComments(wishDto, user, wishList, emailsOffrants(wishDto));
    }

    /** Emails de ceux qui offrent l'envie (vide si la liste des offrants est masquée). */
    public static java.util.Set<String> emailsOffrants(WishDto wishDto) {
        final java.util.Set<String> emails = new java.util.HashSet<>();
        if (wishDto != null && wishDto.getUserTake() != null) {
            wishDto.getUserTake().forEach(p -> {
                if (p != null && p.getEmail() != null && !p.getEmail().isEmpty()) {
                    emails.add(p.getEmail());
                }
            });
        }
        return emails;
    }

    /** @param offrants emails de ceux qui offrent l'envie : seuls eux (et l'auteur) lisent un commentaire OFFERS */
    public static WishDto restrictComments(WishDto wishDto, AppUser user, WishList wishList, java.util.Set<String> offrants) {
        if (ListUtils.isNotEmpty(wishDto.getComments())) {
            final WishListState state = computeWishListState(user, wishList);
            final String email = user != null ? user.getEmail() : null;
            // Auteur de chaque commentaire : l'auteur d'un commentaire voit toujours les réponses qu'on lui fait.
            final java.util.Map<String, String> authors = new java.util.HashMap<>();
            for (CommentDto c : wishDto.getComments()) {
                if (c.getId() != null && c.getFrom() != null) {
                    authors.put(c.getId(), c.getFrom().getEmail());
                }
            }
            wishDto.setComments(wishDto.getComments().stream()
                    .filter(comment -> isCommentVisible(comment, state, email,
                            comment.getReplyTo() != null ? authors.get(comment.getReplyTo()) : null, offrants))
                    .collect(toList()));
        }
        return wishDto;
    }

    public static boolean isCommentVisible(CommentDto comment, WishListState state, String email) {
        return isCommentVisible(comment, state, email, null);
    }

    /**
     * @param parentAuthorEmail auteur du commentaire auquel celui-ci répond (null si ce n'est pas une réponse) :
     *                          il voit toujours la réponse, même si son rôle ne suffirait pas.
     */
    public static boolean isCommentVisible(CommentDto comment, WishListState state, String email, String parentAuthorEmail) {
        return isCommentVisible(comment, state, email, parentAuthorEmail, java.util.Collections.emptySet());
    }

    public static boolean isCommentVisible(CommentDto comment, WishListState state, String email, String parentAuthorEmail,
            java.util.Set<String> offrants) {
        if (email != null && comment.getFrom() != null && email.equals(comment.getFrom().getEmail())) {
            return true;
        }
        if (email != null && email.equals(parentAuthorEmail)) {
            return true;
        }
        CommentType type = comment.getType() != null ? comment.getType() : CommentType.PARTICIPANTS;
        switch (type) {
            case PUBLIC:
                return true;
            case ALL:
                return state == WishListState.SHARED || state == WishListState.OWNER;
            case OWNERS:
                return state == WishListState.OWNER;
            case OFFERS:
                // Jamais un bénéficiaire, même si son email figurait parmi les offrants.
                return state != WishListState.OWNER && email != null && offrants != null && offrants.contains(email);
            case PARTICIPANTS:
            default:
                return state == WishListState.SHARED;
        }
    }

    public static WishListDto applyRules(AppUser user, WishList wishList) {
        Map<String,AppUser> map = null;
        if (wishList.getUsers() != null) {
            List<String> emails = wishList.getUsers().stream().map(UserShare::getEmail).collect(toList());
            map = AppUserService.loadAll(emails);
        }
        WishListDto dto = wishList.toDto();
        fillUsersInWishList(dto, wishList, user, map, true);
        cleanWishList(wishList, dto, user);
        computePermissions(dto, wishList, user);
        return dto;
    }

	public static List<WishListDto> applyRules(AppUser user, List<WishList> wishList) {
        Set<String> emails = wishList.stream()
                .flatMap(list -> list.getUsers().stream())
                .filter(userShare -> userShare.getType() == UserShareType.OWNER)
                .map(UserShare::getEmail).collect(toSet());
        final Map<String,AppUser> map = AppUserService.loadAll(emails);
        return wishList.stream()
                .filter(list -> list.getStatus() != WishListStatus.ARCHIVED)
                .map(list -> {
                    WishListDto dto = list.toDto();
                    fillUsersInWishList(dto, list, user, map, false);
                    cleanWishList(list, dto, user);
                    return dto;
                })
                .collect(toList());
    }

    static void fillListTitle(List<WishDto> result) {
        List<String> listNames = result.stream().map(WishDto::getListId).distinct().collect(toList());
        Map<String, WishList> listTitles = WishListService.loadAll(listNames);
        result.forEach(envy -> {
            WishList wishList = listTitles.get(envy.getListId());
            if (wishList != null) {
                envy.setListTitle(wishList.getTitle());
            }
        });
    }

    static void cleanWishList(WishList list, WishListDto dto, AppUser user) {
        WishListState state = computeWishListState(user, list);
        dto.setState(state);
        switch (state) {
            case OWNER:
                dto.setOwner(true);
                break;
            case SHARED:
                break;
            case LOGGED:
                //Seul les informations des listes privés ne sont pas gardés.
                if (list.getPrivacy() != SharingPrivacyType.PRIVATE) {
                    break;
                }
            case ANONYMOUS:
                dto.setUsers(null);
                if (list.getPrivacy() == SharingPrivacyType.PUBLIC) {
                   // Si liste publique, toutes les informations sont publiques
                    break;
                }
            default: //Par défaut toutes les informations personnels sont nettoyés;
                dto.setOwners(null);
                dto.setUsers(null);
                dto.setDescription(null);
                dto.setDate(null);
        }
    }

    private static void fillUsersInWishList(WishListDto dto, WishList list, AppUser userEmail, Map<String, AppUser> map, boolean convertUsers) {
        List<UserShare> users = list.getUsers();
        List<UserShareDto> usersDto = new ArrayList<>();
        List<UserShareDto> ownersDto = new ArrayList<>();
        users.forEach(user -> {
            UserShareDto userShareDto = new UserShareDto(user.getEmail(), user.getType(), map);
            if (user.getType() == UserShareType.OWNER) {
                ownersDto.add(userShareDto);
            }
            if (convertUsers) {
                usersDto.add(userShareDto);
            }
        });
        if (convertUsers) {
            dto.setUsers(usersDto);
        }
        dto.setOwners(ownersDto);
        if (userEmail != null && userEmail.getEmail() != null) {
            dto.setOwner(list.containsOwner(userEmail.getEmail()));
        }
    }

    private static List<WishDto> computePermissions(List<WishDto> wishDtos, AppUser user, WishList wishList) {
        WishListState state = computeWishListState(user, wishList);
        wishDtos.forEach(wish -> computePermissions(wish, user, wishList, state));
        return wishDtos;
    }

    private static List<WishDto> computePermissionsArchived(List<WishDto> wishDtos, AppUser user, WishList wishList) {
        WishListState state = WishListState.ARCHIVED;
        wishDtos.forEach(wish -> computePermissions(wish, user, wishList, state));
        return wishDtos;
    }

    private static void computePermissions(WishDto wishDto, AppUser user, WishList wishList, WishListState state) {
        switch (state) {
            case OWNER:
                wishDto.setCanEdit(true);
                wishDto.setCanParticipate(false);
                wishDto.setCanSuggest(false);
                wishDto.setCanComment(true); // le bénéficiaire peut répondre aux commentaires qui lui sont visibles
                break;
            case SHARED:
                if (wishDto.getOwner() != null) {
                    wishDto.setCanEdit(wishDto.getOwner().getEmail().equals(user.getEmail()));
                }
                else {
                    wishDto.setCanEdit(false);
                }
                wishDto.setCanParticipate(true);
                wishDto.setCanSuggest(true);
                break;
            case ARCHIVED:
                wishDto.setCanEdit(false);
                wishDto.setCanParticipate(false);
                wishDto.setCanSuggest(false);
                break;
            case LOGGED:
            case ANONYMOUS:
                wishDto.setCanEdit(false);
                wishDto.setCanParticipate(true);
                wishDto.setCanSuggest(false);
                break;
        }
        if (state != WishListState.OWNER) {
            wishDto.setCanComment(wishDto.getCanParticipate());
        }
        if (wishDto.getAllreadyGiven()) {
            wishDto.setCanParticipate(false);
            if (state != WishListState.OWNER) {
                wishDto.setCanComment(false);
            }
            wishDto.setGiven(true);
        }
        wishDto.setUserGiven(false);
        if (wishDto.getUserTake() != null && user != null) {
            for (PersonParticipantDto person : wishDto.getUserTake()) {
                if (person.getEmail().equals(user.getEmail())) {
                    wishDto.setUserGiven(true);
                }
            }
        }
    }

    static void computePermissions(WishListDto dto, WishList wishList, AppUser user) {
        WishListState state = computeWishListState(user, wishList);
        switch (state) {
            case OWNER:
                dto.setCanSuggest(false);
                dto.setOwner(true);
                break;
            case SHARED:
            case LOGGED:
                dto.setCanSuggest(true);
                dto.setOwner(false);
                break;
            default:
                dto.setCanSuggest(false);
                dto.setOwner(false);
                break;
        }
	}

    static WishListState computeWishListState(AppUser user, WishList list) {
        if (user != null && !isNullOrEmpty(user.getEmail())) {
            if (list != null) {
                if (list.containsOwner(user.getEmail())) {
                    return WishListState.OWNER;
                }
                else if (list.containsUser(user.getEmail())) {
                    return WishListState.SHARED;
                }
            }
            return WishListState.LOGGED;
        }
        return WishListState.ANONYMOUS;
    }

    static WishOptionType computeWishOptionsType(AppUser user, WishList list) {
        WishListState state = computeWishListState(user, list);
        switch (state) {
            case OWNER:
                if (list.getForceAnonymous()) {
                    return WishOptionType.ANONYMOUS;
                }
                //Si une options est définie dans la liste, alors c'est l'option par défaut
                else if (list.getPrivacy() != null) {
                    switch (list.getPrivacy()) {
                        case PRIVATE:
                            return WishOptionType.HIDDEN;
                        case OPEN:
                            return WishOptionType.ANONYMOUS;
                        case PUBLIC:
                            return WishOptionType.ALL_SUGGEST;
                    }
                }
                else {
                    return WishOptionType.HIDDEN;
                }
            case SHARED:
                return WishOptionType.ALL_SUGGEST;
            case LOGGED:
                if (list != null) {
                    if (list.getPrivacy() != null) {
                        switch (list.getPrivacy()) {
                            case PRIVATE:
                                return WishOptionType.NONE;
                            case OPEN:
                                return WishOptionType.ANONYMOUS;
                            case PUBLIC:
                                return WishOptionType.ALL_SUGGEST;
                        }
                    }
                    else {
                        return WishOptionType.NONE;
                    }
                }
                else {
                    return WishOptionType.ALL_SUGGEST; //All display for the given and archived page.
                }
            case ANONYMOUS:
                if (list != null && list.getPrivacy() != null) {
                    switch (list.getPrivacy()) {
                        case PRIVATE:
                        case OPEN:
                            return WishOptionType.NONE;
                        case PUBLIC:
                            return WishOptionType.ANONYMOUS;
                    }
                }
                else {
                    return WishOptionType.NONE;
                }
        }
        return WishOptionType.ALL_SUGGEST;
    }

    static List<WishDto> filterWishList(List<WishDto> list, WishOptionType type) {
        return filterWishList(list, type, false);
    }

    static List<WishDto> filterWishList(List<WishDto> list, WishOptionType type, boolean owner) {
        if (type == WishOptionType.NONE)
            return new ArrayList<>();
        Stream<WishDto> stream = list.stream();
        if (type != WishOptionType.ALL_SUGGEST) {
            stream = stream.filter(WishRules::isNotSuggest);
        }
        return stream.map(wish -> cleanWish(wish, type, owner)).collect(toList());
    }

    private static Boolean isNotSuggest(WishDto wish) {
        return !wish.getSuggest();
    }

    /**
     * Un bénéficiaire ne voit jamais les commentaires cachés (PRIVATE), quelle que soit l'option de la liste,
     * mais voit ceux qui lui sont destinés (OWNER), même si la liste est en mode anonyme.
     */
    static WishDto cleanWish(WishDto wish, WishOptionType type, boolean owner) {
        List<CommentDto> comments = wish.getComments();
        cleanWish(wish, type);
        if (owner && ListUtils.isNotEmpty(comments)) {
            wish.setComments(comments.stream().filter(comment -> comment.getType() != CommentType.PARTICIPANTS && comment.getType() != CommentType.OFFERS).collect(toList()));
        }
        return wish;
    }

    static WishDto cleanWish(WishDto wish, WishOptionType type) {

        switch (type) {
            case HIDDEN:
                wish.setUserTake(null);
                wish.setGiven(wish.getAllreadyGiven());
                if (ListUtils.isNotEmpty(wish.getComments())) {
                    wish.setComments(wish.getComments().stream().filter(comment -> comment.getType() != CommentType.PARTICIPANTS && comment.getType() != CommentType.OFFERS).collect(toList()));
                }
                break;
            case ANONYMOUS:
                if (wish.getUserTake() == null || wish.getUserTake().isEmpty()) {
                    wish.setUserTake(null);
                    wish.setGiven(wish.getAllreadyGiven());
                } else {
                    PersonParticipantDto anonymous = new PersonParticipantDto("", "anonyme", "", "", "");
                    wish.setUserTake(Arrays.asList(anonymous));
                    wish.setGiven(true);
                    wish.setUserGiven(true);
                }
                if (ListUtils.isNotEmpty(wish.getComments())) {
                    wish.setComments(wish.getComments().stream().filter(comment -> comment.getType() == CommentType.PUBLIC).collect(toList()));
                }
                break;
            case ALL:
            case ALL_SUGGEST:
                break;
        }
        return wish;
    }

    /**
     * On peut ajouter une envie, si l'on est bénéficiaire ou participant de la liste.
     * Si la liste est ouverte ou publique toutes personnes connecté peut ajouter une suggestion.
     * @param wishList
     * @param user
     * @return
     */
    public static boolean canAddWish(WishList wishList, Wish wish, AppUser user) {
        return canAddWish(wishList, wish, user, true);
    }

    public static boolean canAddWish(WishList wishList, Wish wish, AppUser user, boolean autoJoin) {
        if (wishList != null && user.getEmail() != null && wishList.getPrivacy() != null) {
            if (wish.getOwner() == null) {
                wish.setOwner(new Person(user, false));
            }
            if (wishList.containsOwner(user.getEmail())) {
                return true;
            }
            switch (wishList.getPrivacy()) {
                case PRIVATE:
                    // En mode privé, on ne peut ajouter une envie ou une suggestion que si l'on fait partis de la liste
                    return wishList.containsUser(user.getEmail());
                case OPEN:
                    //Si on est pas dans la liste des utilisateurs on est automatiquement ajouté
                    if (!wishList.containsUser(user.getEmail()) && autoJoin) {
                        WishListService.addUser(user, wishList);
                    }
                case PUBLIC:
                    //En mode ouvert ou public on peut ajouter une envie
                    return true;
            }
        }
        return false;
    }

    /**
     * On peut modifier une envie si on est le propriétaire de l'envie,
     * ou que l'envie a été crée par un co-bénéficaire si l'on est aussi un des bénéficaire
     * @param wishList
     * @param wish
     * @param user
     * @return
     */
    public static boolean canUpdateWish(WishList wishList, Wish wish, AppUser user) {
        if (wishList != null && user.getEmail() != null && wishList.getPrivacy() != null) {
            // On peut modifier une envie que l'on a créer
            if (Objects.equals(user.getEmail(), wish.getOwner().getEmail())
                    // Ou une envie créé par un co-bénéficaire de la liste si on est co-bénéficaire.
                    || (wishList.containsOwner(user.getEmail()) && wishList.containsOwner(wish.getOwner().getEmail()))) {
                return true;
            }
        }
        return false;
    }
}
