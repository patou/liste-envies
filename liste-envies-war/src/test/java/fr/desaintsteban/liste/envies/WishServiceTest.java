package fr.desaintsteban.liste.envies;

import com.google.appengine.tools.development.testing.LocalDatastoreServiceTestConfig;
import com.google.appengine.tools.development.testing.LocalMemcacheServiceTestConfig;
import com.google.appengine.tools.development.testing.LocalServiceTestHelper;
import com.google.appengine.tools.development.testing.LocalTaskQueueTestConfig;
import com.googlecode.objectify.Key;
import com.googlecode.objectify.NotFoundException;
import com.googlecode.objectify.Objectify;
import com.googlecode.objectify.ObjectifyService;
import fr.desaintsteban.liste.envies.dto.PersonDto;
import fr.desaintsteban.liste.envies.dto.WishDto;
import fr.desaintsteban.liste.envies.dto.CommentDto;
import fr.desaintsteban.liste.envies.enums.CommentType;
import fr.desaintsteban.liste.envies.enums.WishState;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Wish;
import fr.desaintsteban.liste.envies.model.WishList;
import fr.desaintsteban.liste.envies.model.Notification;
import fr.desaintsteban.liste.envies.service.AppUserService;
import fr.desaintsteban.liste.envies.service.NotificationsService;
import fr.desaintsteban.liste.envies.service.WishesService;
import fr.desaintsteban.liste.envies.service.WishListService;
import fr.desaintsteban.liste.envies.service.OfyService;
import fr.desaintsteban.liste.envies.exception.NotAllowedException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.Closeable;
import java.io.IOException;
import java.util.Date;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

import static org.junit.jupiter.api.Assertions.assertThrows;

import com.google.cloud.datastore.testing.LocalDatastoreHelper;

@SuppressWarnings("ConstantConditions")
public class WishServiceTest {
    private static LocalDatastoreHelper datastoreHelper;
    private Closeable closable;
    private AppUser patrice;
    private Long livreId;
    private Long dvdId;
    private AppUser emmanuel;
    private WishList listePatrice;
    private WishList listeEmmanuel;
    private AppUser clemence;

    @BeforeAll
    public static void setUpBeforeClass() throws IOException, InterruptedException {
        System.setProperty("GOOGLE_CLOUD_PROJECT", "test-project");

        // Start local Datastore emulator
        datastoreHelper = LocalDatastoreHelper.create(1.0);
        datastoreHelper.start();

        // Configure Objectify to use the local emulator
        System.setProperty("DATASTORE_EMULATOR_HOST", "localhost:" + datastoreHelper.getPort());
        System.setProperty("DATASTORE_PROJECT_ID", "test-project");

        // ObjectifyService.reset();
        // Reset the Factory so that all translators work properly.
        ObjectifyService.init();
        ObjectifyService.factory().register(AppUser.class);
        ObjectifyService.factory().register(Wish.class);
        ObjectifyService.factory().register(WishList.class);
        ObjectifyService.factory().register(Notification.class);
    }

    @BeforeEach
    public void setUp() throws IOException {
        datastoreHelper.reset();
        closable = OfyService.begin();
        patrice = new AppUser("patrice@desaintsteban.fr", "Patrice");
        AppUserService.createOrUpdate(patrice);
        emmanuel = new AppUser("emmanuel@desaintsteban.fr", "Emmanuel");
        AppUserService.createOrUpdate(emmanuel);
        clemence = AppUserService.createOrUpdate(new AppUser("clemence@desaintsteban.fr", "Clemence"));
        listePatrice = WishListService.createOrUpdate(patrice,
                new WishList("liste-patrice", "Liste de Patrice", patrice.getEmail(), emmanuel.getEmail()));
        listeEmmanuel = WishListService.createOrUpdate(emmanuel, new WishList("liste-emmanuel", "Liste d'Emmanuel",
                emmanuel.getEmail(), patrice.getEmail(), clemence.getEmail()));

        WishDto itemLivre = WishesService.createOrUpdate(patrice, "liste-patrice", new Wish(listePatrice, "Livre"));
        livreId = itemLivre.getId();
        WishDto itemDvd = WishesService.createOrUpdate(patrice, "liste-patrice", new Wish(listePatrice, "DVD"));
        dvdId = itemDvd.getId();
        WishesService.give(emmanuel, "liste-patrice", livreId);
    }

    @AfterEach
    public void tearDown() {
        // helper.tearDown();
        // AsyncCacheFilter.complete();
        try {
            closable.close();
        } catch (IOException e) {
            e.printStackTrace();
        }
    }

    @org.junit.jupiter.api.AfterAll
    public static void tearDownAfterClass()
            throws IOException, InterruptedException, java.util.concurrent.TimeoutException {
        if (datastoreHelper != null) {
            datastoreHelper.stop();
        }
    }

    @org.junit.jupiter.api.Test
    public void testGetSameUser() throws Exception {
        WishDto envie = WishesService.get(patrice, "liste-patrice", livreId);
        assertThat(envie.getLabel()).isEqualTo("Livre");
        assertThat(envie.getUserTake()).isNull();
    }

    @org.junit.jupiter.api.Test
    public void testGetNotSameUser() throws Exception {
        WishDto envie = WishesService.get(emmanuel, "liste-patrice", livreId);
        assertThat(envie.getLabel()).isEqualTo("Livre");
        assertThat(envie.getUserTake()).extracting("email").contains("emmanuel@desaintsteban.fr");
    }

    @org.junit.jupiter.api.Test
    public void testList() throws Exception {
        List<WishDto> list = WishesService.list(patrice, "liste-patrice", false);
        assertThat(list).extracting("label").hasSize(2).contains("Livre", "DVD");
        assertThat(list).extracting("userTake").hasSize(2).doesNotContain("emmanuel@desaintsteban.fr");
    }

    @org.junit.jupiter.api.Test
    public void testListWithArchived() throws Exception {
        WishesService.archive(patrice, "liste-patrice", livreId);
        List<WishDto> list = WishesService.list(patrice, "liste-patrice", false);
        assertThat(list).extracting("label").hasSize(1).contains("DVD");
    }

    @org.junit.jupiter.api.Test
    public void testListGived() throws Exception {
        List<WishDto> list = WishesService.given(emmanuel);
        assertThat(list).extracting("label").hasSize(1).contains("Livre");
    }

    @org.junit.jupiter.api.Test
    public void testListArchived() throws Exception {
        WishesService.archive(patrice, "liste-patrice", livreId);
        List<WishDto> list = WishesService.archived(patrice);
        assertThat(list).extracting("label").hasSize(1).contains("Livre");
        assertThat(WishesService.given(emmanuel)).isEmpty();
    }

    @org.junit.jupiter.api.Test
    public void testListOther() throws Exception {
        List<WishDto> list = WishesService.list(emmanuel, "liste-patrice", false);
        assertThat(list).extracting("label").hasSize(2).contains("Livre", "DVD");
        // assertThat(list).hasSize(2).onProperty("userTake").
        // contains(EncodeUtils.encode("emmanuel@desaintsteban.fr"));
    }

    @org.junit.jupiter.api.Test
    public void testCreate() throws Exception {
        WishDto itemDvd = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(listeEmmanuel, "DVD"));
    }

    @org.junit.jupiter.api.Test
    public void testDelete() throws Exception {
        WishesService.delete(patrice, "liste-patrice", livreId);
    }

    @Test
    public void testSaveComment() throws Exception {
        WishDto initdto = new WishDto();
        initdto.setLabel("Test");
        CommentDto c1 = new CommentDto();
        c1.setFrom(new PersonDto("emmanuel@desaintsteban.fr", "Emmanuel"));
        c1.setText("Commentaire");
        CommentDto c2 = new CommentDto();
        c2.setFrom(new PersonDto("clemence@desaintsteban.fr", "Clémence"));
        c2.setText("Commentaire2");
        Wish envie = new Wish(initdto);

        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", envie);

        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", c1);
        WishesService.addComment(clemence, saved.getId(), "liste-emmanuel", c2);
        WishDto dto = WishesService.get(patrice, "liste-emmanuel", saved.getId());

        assertThat(dto.getLabel()).isEqualTo(initdto.getLabel());
        assertThat(dto.getComments()).extracting("from.email").contains("patrice@desaintsteban.fr",
                "clemence@desaintsteban.fr");
        assertThat(dto.getComments()).extracting("text").contains("Commentaire", "Commentaire2");
    }

    @Test
    public void testCommentVisibleDesBeneficiairesEtReponse() throws Exception {
        WishDto init = new WishDto();
        init.setLabel("Commentaires");
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(init));

        CommentDto cache = new CommentDto();
        cache.setText("Cache des beneficiaires");
        CommentDto visible = new CommentDto();
        visible.setText("Visible des beneficiaires");
        visible.setType(CommentType.ALL);
        CommentDto reponse = new CommentDto();
        reponse.setText("Reponse du beneficiaire");
        reponse.setType(CommentType.ALL); // un beneficiaire : membres et beneficiaires (OWNER) ou juste les beneficiaires (OWNERS)

        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", cache);
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", visible);

        // Le beneficiaire ne voit que le commentaire qui lui est destine.
        WishDto vuParProprietaire = WishesService.get(emmanuel, "liste-emmanuel", saved.getId());
        assertThat(vuParProprietaire.getComments()).extracting("text").containsExactly("Visible des beneficiaires");

        // Il peut repondre ; la reponse est visible des membres, le commentaire cache le reste.
        WishesService.addComment(emmanuel, saved.getId(), "liste-emmanuel", reponse);
        WishDto vuParMembre = WishesService.get(clemence, "liste-emmanuel", saved.getId());
        assertThat(vuParMembre.getComments()).extracting("text")
                .containsExactly("Cache des beneficiaires", "Visible des beneficiaires", "Reponse du beneficiaire");
        assertThat(vuParMembre.getComments().get(2).getType()).isEqualTo(CommentType.ALL);
        WishDto vuParProprietaire2 = WishesService.get(emmanuel, "liste-emmanuel", saved.getId());
        assertThat(vuParProprietaire2.getComments()).extracting("text")
                .containsExactly("Visible des beneficiaires", "Reponse du beneficiaire");
    }

    private CommentDto commentaireDe(String text, CommentType type) {
        CommentDto dto = new CommentDto();
        dto.setText(text);
        dto.setType(type);
        return dto;
    }

    @Test
    public void testBeneficiaireNePeutEcrireQueAuxBeneficiairesOuAuxMembresEtBeneficiaires() throws Exception {
        WishDto init = new WishDto();
        init.setLabel("Audiences du beneficiaire");
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(init));

        // « juste les membres » (PRIVATE) et « tout le monde » (PUBLIC) sont refuses pour un beneficiaire
        assertThrows(NotAllowedException.class, () -> WishesService.addComment(emmanuel, saved.getId(),
                "liste-emmanuel", commentaireDe("cache aux owners", CommentType.PARTICIPANTS)));
        assertThrows(NotAllowedException.class, () -> WishesService.addComment(emmanuel, saved.getId(),
                "liste-emmanuel", commentaireDe("public", CommentType.PUBLIC)));
        assertThat(WishesService.get(clemence, "liste-emmanuel", saved.getId()).getComments()).isNullOrEmpty();

        // « membres et beneficiaires » (OWNER, par defaut) et « juste les beneficiaires » (OWNERS) sont acceptes
        WishesService.addComment(emmanuel, saved.getId(), "liste-emmanuel", commentaireDe("par defaut", null));
        WishesService.addComment(emmanuel, saved.getId(), "liste-emmanuel",
                commentaireDe("membres et beneficiaires", CommentType.ALL));
        WishesService.addComment(emmanuel, saved.getId(), "liste-emmanuel",
                commentaireDe("juste les beneficiaires", CommentType.OWNERS));

        // Un membre ne voit pas le commentaire « juste les beneficiaires » ; le beneficiaire voit les trois.
        WishDto vuParMembre = WishesService.get(clemence, "liste-emmanuel", saved.getId());
        assertThat(vuParMembre.getComments()).extracting("text")
                .containsExactly("par defaut", "membres et beneficiaires");
        assertThat(vuParMembre.getComments()).extracting("type")
                .containsExactly(CommentType.ALL, CommentType.ALL);
        WishDto vuParBeneficiaire = WishesService.get(emmanuel, "liste-emmanuel", saved.getId());
        assertThat(vuParBeneficiaire.getComments()).extracting("text")
                .containsExactly("par defaut", "membres et beneficiaires", "juste les beneficiaires");
    }

    @Test
    public void testLesMembresGardentLeChoixPrivateOwnerOwners() throws Exception {
        WishDto init = new WishDto();
        init.setLabel("Audiences du membre");
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(init));
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", commentaireDe("membres", CommentType.PARTICIPANTS));
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", commentaireDe("avec beneficiaires", CommentType.ALL));
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", commentaireDe("juste beneficiaires", CommentType.OWNERS));
        assertThat(WishesService.get(patrice, "liste-emmanuel", saved.getId()).getComments()).extracting("type")
                .containsExactly(CommentType.PARTICIPANTS, CommentType.ALL, CommentType.OWNERS);
    }

    private CommentDto reponseA(String text, String parentId) {
        CommentDto dto = new CommentDto();
        dto.setText(text);
        dto.setReplyTo(parentId);
        dto.setType(CommentType.PUBLIC); // ignore : la reponse copie la visibilite du parent
        return dto;
    }

    private String idDe(AppUser user, Long wishId, String text) throws Exception {
        return WishesService.get(user, "liste-emmanuel", wishId).getComments().stream()
                .filter(c -> text.equals(c.getText())).findFirst().get().getId();
    }

    @Test
    public void testUnAncienCommentaireSansIdentifiantPeutRecevoirUneReponse() throws Exception {
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(new WishDto() {{ setLabel("Anciens"); }}));
        // Ancien commentaire : enregistre sans identifiant.
        Wish entity = OfyService.ofy().load()
                .key(Key.create(Key.create(WishList.class, "liste-emmanuel"), Wish.class, saved.getId())).now();
        fr.desaintsteban.liste.envies.model.Comment ancien = new fr.desaintsteban.liste.envies.model.Comment(
                new fr.desaintsteban.liste.envies.model.Person(patrice, true), "ancien", CommentType.ALL);
        entity.addComment(ancien);
        OfyService.ofy().save().entity(entity).now();

        String id = idDe(clemence, saved.getId(), "ancien");
        assertThat(id).startsWith("legacy-");
        assertThat(idDe(clemence, saved.getId(), "ancien")).isEqualTo(id); // stable
        WishesService.addComment(clemence, saved.getId(), "liste-emmanuel", reponseA("reponse-ancien", id));
        WishDto vu = WishesService.get(clemence, "liste-emmanuel", saved.getId());
        assertThat(vu.getComments()).extracting("text").containsExactly("ancien", "reponse-ancien");
        assertThat(vu.getComments().get(1).getReplyTo()).isEqualTo(id);
    }

    @Test
    public void testAudienceOffersReserveeAuxOffrants() throws Exception {
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(new WishDto() {{ setLabel("Cadeau a plusieurs"); }}));
        WishesService.give(patrice, "liste-emmanuel", saved.getId());

        // Un membre qui n'offre pas ne peut pas ecrire a « ceux qui offrent »
        assertThrows(NotAllowedException.class, () ->
                WishesService.addComment(clemence, saved.getId(), "liste-emmanuel", commentaireDe("intrus", CommentType.OFFERS)));
        // Un beneficiaire non plus
        assertThrows(NotAllowedException.class, () ->
                WishesService.addComment(emmanuel, saved.getId(), "liste-emmanuel", commentaireDe("beneficiaire", CommentType.OFFERS)));

        // Un offrant le peut
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", commentaireDe("entre offrants", CommentType.OFFERS));
        assertThat(WishesService.get(patrice, "liste-emmanuel", saved.getId()).getComments()).extracting("text").containsExactly("entre offrants");
        assertThat(WishesService.get(patrice, "liste-emmanuel", saved.getId()).getComments().get(0).getType()).isEqualTo(CommentType.OFFERS);
        // Ni le beneficiaire ni un membre qui n'offre pas ne le voient
        assertThat(WishesService.get(emmanuel, "liste-emmanuel", saved.getId()).getComments()).isEmpty();
        assertThat(WishesService.get(clemence, "liste-emmanuel", saved.getId()).getComments()).isEmpty();
        assertThat(NotificationsService.list(emmanuel)).extracting("message").doesNotContain("entre offrants");
        assertThat(NotificationsService.list(clemence)).extracting("message").doesNotContain("entre offrants");

        // Un second offrant le voit des qu'il offre, peut repondre, et la reponse reste entre offrants
        WishesService.give(clemence, "liste-emmanuel", saved.getId());
        WishDto vuParClemence = WishesService.get(clemence, "liste-emmanuel", saved.getId());
        assertThat(vuParClemence.getComments()).extracting("text").containsExactly("entre offrants");
        WishesService.addComment(clemence, saved.getId(), "liste-emmanuel",
                reponseA("reponse offrant", idDe(clemence, saved.getId(), "entre offrants")));
        assertThat(WishesService.get(patrice, "liste-emmanuel", saved.getId()).getComments())
                .extracting("text").containsExactly("entre offrants", "reponse offrant");
        assertThat(WishesService.get(emmanuel, "liste-emmanuel", saved.getId()).getComments()).isEmpty();
        assertThat(NotificationsService.list(patrice)).extracting("message").contains("reponse offrant");
        assertThat(NotificationsService.list(emmanuel)).extracting("message").doesNotContain("reponse offrant");
    }

    @Test
    public void testRepondreCopieLaVisibiliteDuParent() throws Exception {
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(new WishDto() {{ setLabel("Reponses"); }}));

        // Parent « juste les membres » (Patrice) : la reponse de Clemence reste entre membres, jamais chez le beneficiaire.
        CommentDto membres = new CommentDto();
        membres.setText("parent-membres");
        membres.setType(CommentType.PARTICIPANTS);
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", membres);
        WishesService.addComment(clemence, saved.getId(), "liste-emmanuel",
                reponseA("rep-membres", idDe(clemence, saved.getId(), "parent-membres")));
        assertThat(WishesService.get(emmanuel, "liste-emmanuel", saved.getId()).getComments()).isEmpty();
        WishDto vuParPatrice = WishesService.get(patrice, "liste-emmanuel", saved.getId());
        assertThat(vuParPatrice.getComments()).extracting("text").containsExactly("parent-membres", "rep-membres");
        assertThat(vuParPatrice.getComments().get(1).getType()).isEqualTo(CommentType.PARTICIPANTS);
        assertThat(vuParPatrice.getComments().get(1).getReplyTo()).isEqualTo(vuParPatrice.getComments().get(0).getId());
        assertThat(NotificationsService.list(emmanuel)).extracting("message").doesNotContain("rep-membres");
        assertThat(NotificationsService.list(patrice)).extracting("message").contains("rep-membres");

        // Parent « juste les owners » (Patrice) : Emmanuel repond, la reponse reste « juste les owners » mais
        // Patrice (auteur du parent) la voit et est notifie ; Clemence ne voit rien.
        CommentDto owners = new CommentDto();
        owners.setText("parent-owners");
        owners.setType(CommentType.OWNERS);
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", owners);
        WishesService.addComment(emmanuel, saved.getId(), "liste-emmanuel",
                reponseA("rep-owners", idDe(emmanuel, saved.getId(), "parent-owners")));
        assertThat(WishesService.get(patrice, "liste-emmanuel", saved.getId()).getComments())
                .extracting("text").contains("parent-owners", "rep-owners");
        assertThat(WishesService.get(clemence, "liste-emmanuel", saved.getId()).getComments())
                .extracting("text").doesNotContain("parent-owners", "rep-owners");
        assertThat(NotificationsService.list(patrice)).extracting("message").contains("rep-owners");
        assertThat(NotificationsService.list(clemence)).extracting("message").doesNotContain("rep-owners");
    }

    @Test
    public void testRepondreAUnCommentaireQueLOnNeVoitPasEstRefuse() throws Exception {
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(new WishDto() {{ setLabel("Refus"); }}));
        CommentDto owners = new CommentDto();
        owners.setText("parent-owners");
        owners.setType(CommentType.OWNERS);
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", owners);
        String id = idDe(patrice, saved.getId(), "parent-owners");
        org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class, () ->
                WishesService.addComment(clemence, saved.getId(), "liste-emmanuel", reponseA("je devine", id)));
        org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class, () ->
                WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", reponseA("parent inconnu", "inconnu")));
    }

    @Test
    public void testCommentaireJusteLesOwnersEtNotifications() throws Exception {
        WishDto init = new WishDto();
        init.setLabel("Entre owners");
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(init));

        CommentDto aux = new CommentDto();
        aux.setText("Juste les owners");
        aux.setType(CommentType.OWNERS);
        CommentDto membres = new CommentDto();
        membres.setText("Juste les membres");
        membres.setType(CommentType.PARTICIPANTS);
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", aux);
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", membres);

        // Le bénéficiaire voit « juste les owners », pas « juste les membres »
        WishDto vuParProprietaire = WishesService.get(emmanuel, "liste-emmanuel", saved.getId());
        assertThat(vuParProprietaire.getComments()).extracting("text").containsExactly("Juste les owners");
        // Un autre membre ne voit pas « juste les owners » ; l'auteur voit les deux
        WishDto vuParMembre = WishesService.get(clemence, "liste-emmanuel", saved.getId());
        assertThat(vuParMembre.getComments()).extracting("text").containsExactly("Juste les membres");
        WishDto vuParAuteur = WishesService.get(patrice, "liste-emmanuel", saved.getId());
        assertThat(vuParAuteur.getComments()).extracting("text").containsExactly("Juste les owners", "Juste les membres");

        // Notifications : « juste les owners » ne notifie que les owners, « juste les membres » que les membres
        List<Notification> pourEmmanuel = NotificationsService.list(emmanuel);
        assertThat(pourEmmanuel).extracting("message").contains("Juste les owners").doesNotContain("Juste les membres");
        List<Notification> pourClemence = NotificationsService.list(clemence);
        assertThat(pourClemence).extracting("message").contains("Juste les membres").doesNotContain("Juste les owners");
    }

    @Test
    public void testEmojiChoisiConserve() throws Exception {
        WishDto initdto = new WishDto();
        initdto.setLabel("Sans photo");
        initdto.setEmoji("\uD83D\uDC36");

        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(initdto));
        WishDto lu = WishesService.get(emmanuel, "liste-emmanuel", saved.getId());
        assertThat(lu.getEmoji()).isEqualTo("\uD83D\uDC36");

        // une envie existante sans emoji reste sans emoji (choix automatique cote front)
        WishDto sansEmoji = WishesService.get(patrice, "liste-patrice", livreId);
        assertThat(sansEmoji.getEmoji()).isNull();
    }

    @org.junit.jupiter.api.Test
    public void renameWishList() throws Exception {
        WishListService.rename(patrice, "liste-patrice", "patrice");

        assertThat(WishesService.list(patrice, "patrice")).extracting("id").contains(livreId, dvdId);
        assertThrows(NotFoundException.class, () -> WishesService.list(patrice, "liste-patrice"));
    }

    @Test
    public void testStateArchived() throws Exception {
        WishesService.archive(patrice, "liste-patrice", livreId);
        Wish envie = OfyService.ofy().load()
                .key(Key.create(Key.create(WishList.class, "liste-patrice"), Wish.class, livreId)).now();

        assertThat(envie.getState()).isEqualTo(WishState.ARCHIVED);
        assertThat(envie.getStateDate()).isEqualToIgnoringMinutes(new Date());
    }

    @org.junit.jupiter.api.Test
    public void testCountsWishList() throws Exception {
        assertThat(listePatrice.getCounts(WishState.ACTIVE)).isEqualTo(2);
        assertThat(listePatrice.getCounts(WishState.ARCHIVED)).isEqualTo(0);
        assertThat(listePatrice.getCounts(WishState.DELETED)).isEqualTo(0);

        WishesService.archive(patrice, "liste-patrice", livreId);
        assertThat(listePatrice.getCounts(WishState.ACTIVE)).isEqualTo(1);
        assertThat(listePatrice.getCounts(WishState.ARCHIVED)).isEqualTo(1);
        assertThat(listePatrice.getCounts(WishState.DELETED)).isEqualTo(0);

        WishesService.delete(patrice, "liste-patrice", livreId);
        assertThat(listePatrice.getCounts(WishState.ACTIVE)).isEqualTo(1);
        assertThat(listePatrice.getCounts(WishState.ARCHIVED)).isEqualTo(0);
        assertThat(listePatrice.getCounts(WishState.DELETED)).isEqualTo(1);
    }
}
