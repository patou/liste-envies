package fr.desaintsteban.liste.envies;

import fr.desaintsteban.liste.envies.dto.WishDto;
import fr.desaintsteban.liste.envies.dto.WishListDto;
import fr.desaintsteban.liste.envies.enums.WishListType;
import fr.desaintsteban.liste.envies.enums.CommentType;
import fr.desaintsteban.liste.envies.enums.WishState;
import fr.desaintsteban.liste.envies.rest.WishListRestService;
import fr.desaintsteban.liste.envies.rest.WishRestService;
import fr.desaintsteban.liste.envies.service.DemoCatalog;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

class DemoCatalogTest {
    @Test
    void tousLesTypesOntDesExemplesFictifsEnLectureSeule() {
        assertEquals(Arrays.stream(WishListType.values()).collect(Collectors.toSet()),
                DemoCatalog.listes().stream().map(WishListDto::getType).collect(Collectors.toSet()));
        assertEquals(WishListType.values().length + 1, DemoCatalog.listes().size());
        var images = new HashSet<String>();
        for (var liste : DemoCatalog.listes()) {
            assertTrue(liste.getDemo());
            assertFalse(liste.getOwner());
            assertTrue(liste.getOwners().stream().allMatch(personne -> personne.getEmail() == null));
            assertNotNull(liste.getPicture());
            assertFalse(liste.getDescription().isBlank());
            assertSame(liste, new WishListRestService().getOneWishListForUser(liste.getName()));
            var envies = new WishRestService().getWish(liste.getName());
            assertEquals(envies.size(), liste.getCounts().get(WishState.ACTIVE));
            verifierContenu(envies, images);
            assertTrue(envies.stream().anyMatch(WishDto::getSuggest));
            assertTrue(envies.stream().anyMatch(WishDto::getAllreadyGiven));
            assertTrue(envies.stream().allMatch(envie -> envie.getEmoji() != null && !envie.getCanEdit()));
        }
    }

    private void verifierContenu(List<WishDto> envies, HashSet<String> images) {
        assertEquals(15, envies.size());
        assertTrue(envies.stream().anyMatch(envie -> envie.getComments().isEmpty()));
        assertTrue(envies.stream().anyMatch(envie -> envie.getComments().size() == 5));
        var commentaires = envies.stream().flatMap(envie -> envie.getComments().stream()).toList();
        assertEquals(5, commentaires.stream().map(commentaire -> commentaire.getType()).distinct().count());
        assertTrue(commentaires.stream().filter(commentaire -> commentaire.getType() == CommentType.PARTICIPANTS
                || commentaire.getType() == CommentType.OFFERS).count() > commentaires.size() / 2);
        double total = envies.size();
        long illustrees = envies.stream().filter(envie -> envie.getPictures() != null && !envie.getPictures().isEmpty()).count();
        long plusieurs = envies.stream().filter(envie -> envie.getPictures() != null && envie.getPictures().size() > 1).count();
        assertEquals(0.70, illustrees / total, 0.05);
        assertEquals(0.20, plusieurs / total, 0.05);
        assertTrue(total - illustrees >= 2 && total - illustrees <= 4);
        assertTrue(envies.stream().anyMatch(envie -> envie.getUrls() != null && !envie.getUrls().isEmpty()));
        for (WishDto envie : envies) {
            assertFalse(envie.getLabel().isBlank());
            assertFalse(envie.getDescription().isBlank());
            assertTrue(envie.getComments().size() <= 5);
            var ids = envie.getComments().stream().map(commentaire -> commentaire.getId()).collect(Collectors.toSet());
            assertEquals(envie.getComments().size(), ids.size());
            assertTrue(envie.getComments().stream().allMatch(commentaire ->
                    !commentaire.getText().isBlank() && commentaire.getFrom().getEmail() == null
                            && (commentaire.getReplyTo() == null || ids.contains(commentaire.getReplyTo()))));
            assertTrue(envie.getComments().stream().filter(commentaire -> commentaire.getType() != CommentType.PARTICIPANTS
                    && commentaire.getType() != CommentType.OFFERS).allMatch(commentaire -> commentaire.getText().endsWith("?</p>")));
            var parId = envie.getComments().stream().collect(Collectors.toMap(commentaire -> commentaire.getId(), commentaire -> commentaire));
            assertTrue(envie.getComments().stream().allMatch(commentaire -> commentaire.getReplyTo() == null
                    || parId.get(commentaire.getReplyTo()).getType() == commentaire.getType()));
            if (envie.getPictures() != null) for (String image : envie.getPictures()) {
                assertTrue(image.startsWith("/assets/demo/") && image.endsWith(".webp"));
                assertTrue(images.add(image), "Photo partagée par deux exemples : " + image);
            }
        }
    }

    @Test
    void lesIdeesDeVoyageFormentUnExempleDistinctDuDepart() {
        var exemple = DemoCatalog.exemple("demo-voyage");
        assertNotNull(exemple);
        assertEquals(WishListType.OTHER, exemple.liste().getType());
        assertEquals(WishListType.LEAVING, DemoCatalog.exemple("demo-depart").liste().getType());
        assertEquals(Set.of(0, 1, 2, 3, 4, 5), exemple.envies().stream()
                .map(envie -> envie.getComments().size()).collect(Collectors.toSet()));
    }

    @Test
    void leCommentaireSurLesBouturesEstRattacheAuBasilic() {
        var envies = DemoCatalog.exemple("demo-cremaillere").envies();
        var lampe = envies.stream().filter(envie -> envie.getLabel().equals("Lampe de lecture")).findFirst().orElseThrow();
        var basilic = envies.stream().filter(envie -> envie.getLabel().equals("Basilic en pot")).findFirst().orElseThrow();
        assertTrue(lampe.getComments().stream().noneMatch(commentaire -> commentaire.getText().contains("boutures")));
        assertTrue(basilic.getComments().stream().anyMatch(commentaire -> commentaire.getText().contains("boutures")));
    }

    @Test
    void lesLibellesDeLApercuCorrespondentAuxEtatsDesEnvies() {
        var parLibelle = DemoCatalog.apercu().stream().collect(Collectors.toMap(WishDto::getLabel, envie -> envie));
        assertTrue(parLibelle.get("Envie déjà offerte").getAllreadyGiven());
        var collective = parLibelle.get("Envie offerte par plusieurs personnes");
        assertTrue(collective.getGiven());
        assertEquals(2, collective.getUserTake().size());
        assertTrue(parLibelle.get("Suggestion d’un membre").getSuggest());
        assertNotEquals(true, parLibelle.get("Envie à offrir").getGiven());
        assertTrue(parLibelle.get("Envie avec commentaires").getComments().size() > 1);
    }

    @Test
    void lesEnviesDeLApercuNeFigurentPasDansLeCatalogue() {
        var ids = new HashSet<Long>();
        DemoCatalog.listes().forEach(liste -> DemoCatalog.exemple(liste.getName()).envies().forEach(envie -> ids.add(envie.getId())));
        verifierContenu(DemoCatalog.apercu(), new HashSet<>());
        assertTrue(DemoCatalog.apercu().stream().noneMatch(envie -> ids.contains(envie.getId())));
        assertNull(DemoCatalog.exemple("apercu"));
    }
}
