package fr.desaintsteban.liste.envies.util;

import fr.desaintsteban.liste.envies.dto.CommentDto;
import fr.desaintsteban.liste.envies.dto.WishDto;
import fr.desaintsteban.liste.envies.dto.WishListDto;
import fr.desaintsteban.liste.envies.enums.*;
import fr.desaintsteban.liste.envies.model.*;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.extractProperty;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;


public class WishRulesTest {

    @Test
    public void cleanWishAnonyme() {
        WishDto wish = createDefaultWish();

        WishDto cleaned = WishRules.cleanWish(wish, WishOptionType.ANONYMOUS);

        assertThat(extractProperty("name").from(cleaned.getUserTake())).hasSize(1).contains("anonyme");
        assertThat(extractProperty("text").from(cleaned.getComments())).hasSize(1).contains("Public");
    }

    @Test
    public void cleanWishHidden() {
        WishDto wish = createDefaultWish();

        WishDto cleaned = WishRules.cleanWish(wish, WishOptionType.HIDDEN);

        assertThat(cleaned.getUserTake()).isNull();
        assertThat(extractProperty("text").from(cleaned.getComments())).hasSize(2).contains("Public", "Owner");
    }


    @Test
    public void cleanWishBeneficiaireVoitCommentairesDestinesMemeEnAnonyme() {
        WishDto wish = createDefaultWish();

        WishDto cleaned = WishRules.cleanWish(wish, WishOptionType.ANONYMOUS, true);

        assertThat(extractProperty("text").from(cleaned.getComments())).hasSize(2).contains("Public", "Owner");
    }

    @Test
    public void cleanWishBeneficiaireNeVoitJamaisLesCommentairesCaches() {
        WishDto wish = createDefaultWish();

        WishDto cleaned = WishRules.cleanWish(wish, WishOptionType.ALL_SUGGEST, true);

        assertThat(extractProperty("text").from(cleaned.getComments())).hasSize(2).contains("Public", "Owner");
    }

    @Test
    public void cleanWishAll() {
        WishDto wish = createDefaultWish();

        WishDto cleaned = WishRules.cleanWish(wish, WishOptionType.ALL);

        assertThat(extractProperty("email").from(cleaned.getUserTake())).hasSize(1).contains("patrice@desaintsteban.fr");
        assertThat(extractProperty("text").from(cleaned.getComments())).hasSize(3).contains("Public", "Owner", "Private");
    }

    @org.junit.jupiter.api.Test
    public void filterWishAll() {
        List<WishDto> wishList = createDefaultListOfWish();

        List<WishDto> cleaned = WishRules.filterWishList(wishList, WishOptionType.ALL);

        assertThat(cleaned).isNotNull().hasSize(1);
    }


    @Test
    public void filterWishAllSuggest() {
        List<WishDto> wishList = createDefaultListOfWish();

        List<WishDto> cleaned = WishRules.filterWishList(wishList, WishOptionType.ALL_SUGGEST);

        assertThat(cleaned).isNotNull().hasSize(2);
    }

    @Test
    public void filterWishNone() {
        List<WishDto> wishList = createDefaultListOfWish();

        List<WishDto> cleaned = WishRules.filterWishList(wishList, WishOptionType.NONE);

        assertThat(cleaned).isNotNull().hasSize(0);
    }

    @Test
    public void testComputeWishListState() {
        WishList wishlist = createDefaultWishList();

        assertEquals(WishListState.OWNER, WishRules.computeWishListState(new AppUser("patrice@desaintsteban.fr"), wishlist));
        assertEquals(WishListState.SHARED, WishRules.computeWishListState(new AppUser("emmanuel@desaintsteban.fr"), wishlist));
        assertEquals(WishListState.LOGGED, WishRules.computeWishListState(new AppUser("emeline@desaintsteban.fr"), wishlist));
        assertEquals(WishListState.ANONYMOUS, WishRules.computeWishListState(new AppUser(null, "Anonyme"), wishlist));
        assertEquals(WishListState.ANONYMOUS, WishRules.computeWishListState(null, wishlist));

    }

    @Test
    public void testComputeWishOptionType() {
        WishList wishlist = createDefaultWishList();

        assertEquals(WishOptionType.HIDDEN, WishRules.computeWishOptionsType(new AppUser("patrice@desaintsteban.fr"), wishlist));
        assertEquals(WishOptionType.ALL_SUGGEST, WishRules.computeWishOptionsType(new AppUser("emmanuel@desaintsteban.fr"), wishlist));
        assertEquals(WishOptionType.NONE, WishRules.computeWishOptionsType(new AppUser("emeline@desaintsteban.fr"), wishlist));
        assertEquals(WishOptionType.NONE, WishRules.computeWishOptionsType(new AppUser(null, "Anonyme"), wishlist));
        assertEquals(WishOptionType.NONE, WishRules.computeWishOptionsType(null, wishlist));

        wishlist.setPrivacy(SharingPrivacyType.PRIVATE);
        assertEquals(WishOptionType.NONE, WishRules.computeWishOptionsType(new AppUser("emeline@desaintsteban.fr"), wishlist));
        assertEquals(WishOptionType.NONE, WishRules.computeWishOptionsType(new AppUser(null, "Anonyme"), wishlist));
        assertEquals(WishOptionType.NONE, WishRules.computeWishOptionsType(null, wishlist));

        wishlist.setPrivacy(SharingPrivacyType.OPEN);
        assertEquals(WishOptionType.ANONYMOUS, WishRules.computeWishOptionsType(new AppUser("emeline@desaintsteban.fr"), wishlist));
        assertEquals(WishOptionType.NONE, WishRules.computeWishOptionsType(new AppUser(null, "Anonyme"), wishlist));
        assertEquals(WishOptionType.NONE, WishRules.computeWishOptionsType(null, wishlist));

        wishlist.setPrivacy(SharingPrivacyType.PUBLIC);
        assertEquals(WishOptionType.ALL_SUGGEST, WishRules.computeWishOptionsType(new AppUser("emeline@desaintsteban.fr"), wishlist));
        assertEquals(WishOptionType.ANONYMOUS, WishRules.computeWishOptionsType(new AppUser(null, "Anonyme"), wishlist));
        assertEquals(WishOptionType.ANONYMOUS, WishRules.computeWishOptionsType(null, wishlist));
    }

    @Test
    public void testComputePermissionWishList() {
        WishList wishlist = createDefaultWishList();
        WishListDto dto = new WishListDto();

        WishRules.computePermissions(dto, wishlist, new AppUser("patrice@desaintsteban.fr"));
        assertTrue(dto.getOwner());
        assertFalse(dto.getCanSuggest());

        WishRules.computePermissions(dto, wishlist, new AppUser("emmanuel@desaintsteban.fr"));
        assertFalse(dto.getOwner());
        assertTrue(dto.getCanSuggest());

        WishRules.computePermissions(dto, wishlist, new AppUser("emeline@desaintsteban.fr"));
        assertFalse(dto.getOwner());
        assertTrue(dto.getCanSuggest());

        WishRules.computePermissions(dto, wishlist, new AppUser(null, "Anonyme"));
        assertFalse(dto.getOwner());
        assertFalse(dto.getCanSuggest());
    }

    @Test
    public void testCanGive() {
        WishList wishlist;
        AppUser owner = new AppUser("patrice@desaintsteban.fr");
        AppUser participant = new AppUser("emmanuel@desaintsteban.fr");
        AppUser other = new AppUser("emeline@desaintsteban.fr");
        AppUser anonyme = new AppUser(null, "Anonyme");

        //Private

        wishlist = createDefaultWishList(SharingPrivacyType.PRIVATE);

        assertFalse(WishRules.canGive(wishlist, owner));
        assertTrue(WishRules.canGive(wishlist, participant));
        assertFalse(WishRules.canGive(wishlist, other));
        assertFalse(WishRules.canGive(wishlist, anonyme));

        //Open

        wishlist = createDefaultWishList(SharingPrivacyType.OPEN);

        assertFalse(WishRules.canGive(wishlist, owner));
        assertTrue(WishRules.canGive(wishlist, participant));
        assertTrue(WishRules.canGive(wishlist, other, false));
        assertFalse(WishRules.canGive(wishlist, anonyme));

        //Public

        wishlist = createDefaultWishList(SharingPrivacyType.PUBLIC);

        assertFalse(WishRules.canGive(wishlist, owner));
        assertTrue(WishRules.canGive(wishlist, participant));
        assertTrue(WishRules.canGive(wishlist, other));
        assertFalse(WishRules.canGive(wishlist, anonyme));
    }


    @Test
    public void testCanAddWish() {
        WishList wishlist;
        AppUser owner = new AppUser("patrice@desaintsteban.fr");
        AppUser participant = new AppUser("emmanuel@desaintsteban.fr");
        AppUser other = new AppUser("emeline@desaintsteban.fr");
        AppUser anonyme = new AppUser(null, "Anonyme");
        Wish wish = new Wish();

        //Private

        wishlist = createDefaultWishList(SharingPrivacyType.PRIVATE);

        assertTrue(WishRules.canAddWish(wishlist, wish, owner));
        assertTrue(WishRules.canAddWish(wishlist, wish, participant));
        assertFalse(WishRules.canAddWish(wishlist, wish, other));
        assertFalse(WishRules.canAddWish(wishlist, wish, anonyme));

        //Open

        wishlist = createDefaultWishList(SharingPrivacyType.OPEN);

        assertTrue(WishRules.canAddWish(wishlist, wish, owner));
        assertTrue(WishRules.canAddWish(wishlist, wish, participant));
        assertTrue(WishRules.canAddWish(wishlist, wish, other, false));
        assertFalse(WishRules.canAddWish(wishlist, wish, anonyme));

        //Public

        wishlist = createDefaultWishList(SharingPrivacyType.PUBLIC);

        assertTrue(WishRules.canAddWish(wishlist, wish, owner));
        assertTrue(WishRules.canAddWish(wishlist, wish, participant));
        assertTrue(WishRules.canAddWish(wishlist, wish, other));
        assertFalse(WishRules.canAddWish(wishlist, wish, anonyme));
    }

    private WishList createDefaultWishList() {
        WishList list = new WishList();
        List<UserShare> users = new ArrayList<>();
        users.add(new UserShare("patrice@desaintsteban.fr", UserShareType.OWNER));
        users.add(new UserShare("emmanuel@desaintsteban.fr", UserShareType.SHARED));
        list.setUsers(users);
        return list;
    }

    private WishList createDefaultWishList(SharingPrivacyType privacyType) {
        WishList list = createDefaultWishList();
        list.setPrivacy(privacyType);
        return list;
    }

    private Wish wishAvecCommentairesDe(String auteur) {
        Wish wish = new Wish();
        wish.addComment(new Comment(new Person(auteur), "Public", CommentType.PUBLIC));
        wish.addComment(new Comment(new Person(auteur), "Private", CommentType.PARTICIPANTS));
        wish.addComment(new Comment(new Person(auteur), "Owner", CommentType.ALL));
        return wish;
    }

    @Test
    public void commentairesVisiblesSelonLeRoleDansLaListe() {
        WishList liste = createDefaultWishList(SharingPrivacyType.PUBLIC);
        AppUser proprietaire = new AppUser("patrice@desaintsteban.fr");
        AppUser membre = new AppUser("emmanuel@desaintsteban.fr");
        AppUser connecte = new AppUser("emeline@desaintsteban.fr");

        // Un bénéficiaire ne voit jamais les commentaires cachés
        List<WishDto> vuParProprietaire = WishRules.applyRules(proprietaire, liste, List.of(wishAvecCommentairesDe("autre@desaintsteban.fr")));
        assertThat(extractProperty("text").from(vuParProprietaire.get(0).getComments())).hasSize(2).contains("Public", "Owner");
        // Un membre voit tout
        List<WishDto> vuParMembre = WishRules.applyRules(membre, liste, List.of(wishAvecCommentairesDe("autre@desaintsteban.fr")));
        assertThat(extractProperty("text").from(vuParMembre.get(0).getComments())).hasSize(3);
        // Un simple utilisateur connecté (liste publique) ne voit que le public
        List<WishDto> vuParConnecte = WishRules.applyRules(connecte, liste, List.of(wishAvecCommentairesDe("autre@desaintsteban.fr")));
        assertThat(extractProperty("text").from(vuParConnecte.get(0).getComments())).containsExactly("Public");
    }

    @Test
    public void commentairesPagesJoffreEtRecues_listeInconnue_ConnecteNeVoitQueLePublic() {
        // Cas des pages « j'offre » / « reçues » : liste inconnue, c'est le service qui fournit la bonne liste par envie
        WishList liste = createDefaultWishList(SharingPrivacyType.PRIVATE);
        AppUser proprietaire = new AppUser("patrice@desaintsteban.fr");
        WishDto dto = wishAvecCommentairesDe("autre@desaintsteban.fr").toDto();
        WishRules.restrictComments(dto, proprietaire, liste);
        assertThat(extractProperty("text").from(dto.getComments())).hasSize(2).contains("Public", "Owner");

        WishDto sansListe = wishAvecCommentairesDe("autre@desaintsteban.fr").toDto();
        WishRules.restrictComments(sansListe, proprietaire, null);
        assertThat(extractProperty("text").from(sansListe.getComments())).containsExactly("Public");
    }

    @Test
    public void commentaireJusteLesOwners() {
        CommentDto commentaire = new Comment(new Person("auteur@desaintsteban.fr"), "Entre owners", CommentType.OWNERS).toDto();
        assertThat(WishRules.isCommentVisible(commentaire, WishListState.OWNER, "patrice@desaintsteban.fr")).isTrue();
        assertThat(WishRules.isCommentVisible(commentaire, WishListState.SHARED, "emmanuel@desaintsteban.fr")).isFalse();
        assertThat(WishRules.isCommentVisible(commentaire, WishListState.LOGGED, "autre@desaintsteban.fr")).isFalse();
        // L'auteur voit toujours son propre commentaire, même s'il n'en est pas destinataire
        assertThat(WishRules.isCommentVisible(commentaire, WishListState.SHARED, "auteur@desaintsteban.fr")).isTrue();
    }

    @Test
    public void lAuteurVoitToujoursSesPropresCommentaires() {
        WishList liste = createDefaultWishList(SharingPrivacyType.PRIVATE);
        AppUser proprietaire = new AppUser("patrice@desaintsteban.fr");
        WishDto dto = wishAvecCommentairesDe("patrice@desaintsteban.fr").toDto();
        WishRules.restrictComments(dto, proprietaire, liste);
        assertThat(extractProperty("text").from(dto.getComments())).hasSize(3);
    }

    private WishDto createDefaultWish() {
        Wish wish = new Wish();
        wish.addUserTake(new PersonParticipant("patrice@desaintsteban.fr"));
        wish.addComment(new Comment(new Person("emmanuel@desaintsteban.fr"), "Public", CommentType.PUBLIC));
        wish.addComment(new Comment(new Person("emmanuel@desaintsteban.fr"), "Private", CommentType.PARTICIPANTS));
        wish.addComment(new Comment(new Person("emmanuel@desaintsteban.fr"), "Owner", CommentType.ALL));
        return wish.toDto();
    }

    private List<WishDto> createDefaultListOfWish() {

        List<WishDto> wishList = new ArrayList<>();
        wishList.add(createDefaultWish());
        WishDto wish = createDefaultWish();
        wish.setSuggest(true);
        wishList.add(wish);
        return wishList;
    }


    @Test
    public void isCommentVisibleAuteurDuParentVoitLaReponse() {
        CommentDto reponse = new CommentDto();
        reponse.setType(CommentType.OWNERS);
        reponse.setFrom(new fr.desaintsteban.liste.envies.dto.PersonDto("emmanuel@desaintsteban.fr", "Emmanuel"));
        // Un membre ne voit pas un commentaire « juste les owners »...
        assertThat(WishRules.isCommentVisible(reponse, WishListState.SHARED, "patrice@desaintsteban.fr")).isFalse();
        // ... sauf s'il est l'auteur du commentaire auquel on repond.
        assertThat(WishRules.isCommentVisible(reponse, WishListState.SHARED, "patrice@desaintsteban.fr", "patrice@desaintsteban.fr")).isTrue();
        // Un autre membre ne le voit toujours pas.
        assertThat(WishRules.isCommentVisible(reponse, WishListState.SHARED, "clemence@desaintsteban.fr", "patrice@desaintsteban.fr")).isFalse();
    }
}
