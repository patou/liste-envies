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
import fr.desaintsteban.liste.envies.enums.CommentAudience;
import fr.desaintsteban.liste.envies.enums.CommentType;
import fr.desaintsteban.liste.envies.enums.WishState;
import fr.desaintsteban.liste.envies.model.AppUser;
import fr.desaintsteban.liste.envies.model.Wish;
import fr.desaintsteban.liste.envies.model.WishList;
import fr.desaintsteban.liste.envies.model.Notification;
import fr.desaintsteban.liste.envies.service.AppUserService;
import fr.desaintsteban.liste.envies.service.WishesService;
import fr.desaintsteban.liste.envies.service.WishListService;
import fr.desaintsteban.liste.envies.service.OfyService;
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
        visible.setType(CommentType.OWNER);
        CommentDto reponse = new CommentDto();
        reponse.setText("Reponse du beneficiaire");
        reponse.setType(CommentType.PRIVATE); // ignore : la reponse d'un beneficiaire est toujours visible de la liste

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
        assertThat(vuParMembre.getComments().get(2).getType()).isEqualTo(CommentType.OWNER);
        WishDto vuParProprietaire2 = WishesService.get(emmanuel, "liste-emmanuel", saved.getId());
        assertThat(vuParProprietaire2.getComments()).extracting("text")
                .containsExactly("Visible des beneficiaires", "Reponse du beneficiaire");
    }

    private CommentDto restricted(String text, CommentAudience audience, String... selected) {
        CommentDto dto = new CommentDto();
        dto.setText(text);
        dto.setAudience(audience);
        dto.setRecipients(java.util.Arrays.asList(selected));
        return dto;
    }

    private java.util.List<String> texts(WishDto wish) {
        return wish.getComments().stream().map(CommentDto::getText).collect(java.util.stream.Collectors.toList());
    }

    @Test
    public void testCommentPersonnesChoisiesEtReponse() throws Exception {
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(new WishDto() {{ setLabel("Audience"); }}));

        // Patrice ecrit a Clemence seule : ni le beneficiaire (Emmanuel) ni personne d'autre ne le voit.
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel",
                restricted("Entre nous", CommentAudience.SELECTED, clemence.getEmail(), "inconnu@example.com"));

        WishDto vuParPatrice = WishesService.get(patrice, "liste-emmanuel", saved.getId());
        assertThat(texts(vuParPatrice)).containsExactly("Entre nous");
        assertThat(vuParPatrice.getComments().get(0).getRecipients()).containsExactly(clemence.getEmail());
        WishDto vuParClemence = WishesService.get(clemence, "liste-emmanuel", saved.getId());
        assertThat(texts(vuParClemence)).containsExactly("Entre nous");
        assertThat(vuParClemence.getComments().get(0).getRecipients()).isNull();
        assertThat(texts(WishesService.get(emmanuel, "liste-emmanuel", saved.getId()))).isEmpty();

        // Clemence repond : la reponse part a Patrice seul, jamais plus large.
        String parentId = vuParClemence.getComments().get(0).getId();
        CommentDto reponse = new CommentDto();
        reponse.setText("Ok");
        reponse.setReplyTo(parentId);
        reponse.setType(CommentType.PUBLIC); // ignore
        WishesService.addComment(clemence, saved.getId(), "liste-emmanuel", reponse);
        assertThat(texts(WishesService.get(patrice, "liste-emmanuel", saved.getId()))).containsExactly("Entre nous", "Ok");
        assertThat(texts(WishesService.get(emmanuel, "liste-emmanuel", saved.getId()))).isEmpty();
    }

    @Test
    public void testCommentAuxBeneficiairesSeuls() throws Exception {
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(new WishDto() {{ setLabel("Owners"); }}));
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", restricted("Pour Emmanuel", CommentAudience.OWNERS));
        assertThat(texts(WishesService.get(emmanuel, "liste-emmanuel", saved.getId()))).containsExactly("Pour Emmanuel");
        assertThat(texts(WishesService.get(clemence, "liste-emmanuel", saved.getId()))).isEmpty();
        assertThat(texts(WishesService.get(patrice, "liste-emmanuel", saved.getId()))).containsExactly("Pour Emmanuel");
    }

    private long notes(AppUser user, String wishLabelMessage) {
        return fr.desaintsteban.liste.envies.service.NotificationsService.list(user).stream()
                .filter(n -> n.getType() == fr.desaintsteban.liste.envies.enums.NotificationType.ADD_NOTE)
                .filter(n -> wishLabelMessage.equals(n.getMessage())).count();
    }

    @Test
    public void testNotificationsSeulsLesDestinatairesSelonLAudience() throws Exception {
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(new WishDto() {{ setLabel("Notifs"); }}));

        // Personnes choisies : seule Clemence est notifiee, ni l'auteur, ni le beneficiaire.
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", restricted("n-choisie", CommentAudience.SELECTED, clemence.getEmail()));
        assertThat(notes(clemence, "n-choisie")).isEqualTo(1);
        assertThat(notes(emmanuel, "n-choisie")).isZero();
        assertThat(notes(patrice, "n-choisie")).isZero();

        // Beneficiaires seuls : Emmanuel uniquement.
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", restricted("n-owners", CommentAudience.OWNERS));
        assertThat(notes(emmanuel, "n-owners")).isEqualTo(1);
        assertThat(notes(clemence, "n-owners")).isZero();

        // Participants (hors beneficiaires) : Clemence, pas Emmanuel.
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", restricted("n-membres", CommentAudience.MEMBERS));
        assertThat(notes(clemence, "n-membres")).isEqualTo(1);
        assertThat(notes(emmanuel, "n-membres")).isZero();

        // Reponse de Clemence : Patrice (auteur du parent) est notifie, jamais Emmanuel.
        String parentId = WishesService.get(clemence, "liste-emmanuel", saved.getId()).getComments().stream()
                .filter(c -> "n-choisie".equals(c.getText())).findFirst().get().getId();
        CommentDto reponse = new CommentDto();
        reponse.setText("n-reponse");
        reponse.setReplyTo(parentId);
        WishesService.addComment(clemence, saved.getId(), "liste-emmanuel", reponse);
        assertThat(notes(patrice, "n-reponse")).isEqualTo(1);
        assertThat(notes(emmanuel, "n-reponse")).isZero();
        assertThat(notes(clemence, "n-reponse")).isZero();

        // Commentaire classique cache : le beneficiaire n'est toujours pas notifie.
        CommentDto classique = new CommentDto();
        classique.setText("n-classique");
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", classique);
        assertThat(notes(emmanuel, "n-classique")).isZero();
        assertThat(notes(clemence, "n-classique")).isEqualTo(1);
    }

    @Test
    public void testOffrantsSeulementEtBeneficiaireNeLesVoitPas() throws Exception {
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(new WishDto() {{ setLabel("Offrants"); }}));
        WishesService.give(clemence, "liste-emmanuel", saved.getId());
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", restricted("pour-offrants", CommentAudience.OFFERERS));
        assertThat(texts(WishesService.get(clemence, "liste-emmanuel", saved.getId()))).containsExactly("pour-offrants");
        assertThat(texts(WishesService.get(emmanuel, "liste-emmanuel", saved.getId()))).isEmpty();
        assertThat(notes(clemence, "pour-offrants")).isEqualTo(1);
        assertThat(notes(emmanuel, "pour-offrants")).isZero();
    }

    @Test
    public void testCommentAudienceVideRefusee() throws Exception {
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(new WishDto() {{ setLabel("Vide"); }}));
        org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class, () ->
                WishesService.addComment(patrice, saved.getId(), "liste-emmanuel",
                        restricted("Personne", CommentAudience.SELECTED, "inconnu@example.com")));
    }

    @Test
    public void testReponseAUnCommentaireInvisibleRefusee() throws Exception {
        WishDto saved = WishesService.createOrUpdate(emmanuel, "liste-emmanuel", new Wish(new WishDto() {{ setLabel("Invisible"); }}));
        WishesService.addComment(patrice, saved.getId(), "liste-emmanuel", restricted("Pour Emmanuel", CommentAudience.OWNERS));
        String id = WishesService.get(patrice, "liste-emmanuel", saved.getId()).getComments().get(0).getId();
        CommentDto reponse = new CommentDto();
        reponse.setText("Je devine");
        reponse.setReplyTo(id);
        org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class, () ->
                WishesService.addComment(clemence, saved.getId(), "liste-emmanuel", reponse));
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
