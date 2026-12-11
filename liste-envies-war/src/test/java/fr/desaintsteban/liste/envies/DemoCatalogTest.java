package fr.desaintsteban.liste.envies;

import fr.desaintsteban.liste.envies.dto.WishDto;
import fr.desaintsteban.liste.envies.dto.WishListDto;
import fr.desaintsteban.liste.envies.enums.WishListType;
import fr.desaintsteban.liste.envies.rest.WishListRestService;
import fr.desaintsteban.liste.envies.rest.WishRestService;
import fr.desaintsteban.liste.envies.service.DemoCatalog;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.HashSet;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;

class DemoCatalogTest {
    @Test
    void unExempleParTypeAvecDesEnviesFictivesEnLectureSeule() {
        assertEquals(Arrays.stream(WishListType.values()).collect(Collectors.toSet()),
                DemoCatalog.listes().stream().map(WishListDto::getType).collect(Collectors.toSet()));
        assertEquals(WishListType.values().length, DemoCatalog.listes().size());
        for (var liste : DemoCatalog.listes()) {
            assertTrue(liste.getDemo());
            assertFalse(liste.getOwner());
            assertTrue(liste.getOwners().stream().allMatch(personne -> personne.getEmail() == null));
            assertNotNull(liste.getPicture());
            assertFalse(liste.getDescription().isBlank());
            assertSame(liste, new WishListRestService().getOneWishListForUser(liste.getName()));
            var envies = new WishRestService().getWish(liste.getName());
            assertEquals(8, envies.size());
            assertTrue(envies.stream().anyMatch(WishDto::getSuggest));
            assertTrue(envies.stream().anyMatch(WishDto::getAllreadyGiven));
            assertTrue(envies.stream().allMatch(envie -> !envie.getCanEdit()));
            long avecEmoji = envies.stream().filter(envie -> envie.getPictures() == null).count();
            long galeries = envies.stream().filter(envie -> envie.getPictures() != null
                    && envie.getPictures().size() > 1).count();
            assertTrue(avecEmoji >= 2 && avecEmoji <= 4, liste.getName());
            assertTrue(galeries >= 1 && galeries <= 3, liste.getName());
            assertTrue(envies.stream().allMatch(envie -> envie.getPictures() == null
                    ? envie.getEmoji() != null
                    : envie.getEmoji() == null && !envie.getPictures().isEmpty()
                    && envie.getPictures().stream().allMatch(image -> image.startsWith("/assets/demo/"))));
            assertTrue(envies.stream().filter(envie -> envie.getUrls() != null && !envie.getUrls().isEmpty()).count() >= 3);
            assertTrue(envies.stream().filter(envie -> envie.getComments() != null && !envie.getComments().isEmpty())
                    .count() >= 3);
            for (var envie : envies) {
                if (envie.getComments() == null) continue;
                var dejaVus = new HashSet<String>();
                for (var commentaire : envie.getComments()) {
                    assertNull(commentaire.getFrom().getEmail());
                    if (commentaire.getReplyTo() != null) {
                        assertTrue(dejaVus.contains(commentaire.getReplyTo()), envie.getLabel());
                    }
                    assertTrue(dejaVus.add(commentaire.getId()), envie.getLabel());
                }
            }
        }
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
    void lesEnviesDeLApercuNeFigurentPasDansLeCatalogue() {
        var ids = new HashSet<Long>();
        DemoCatalog.listes().forEach(liste -> DemoCatalog.exemple(liste.getName()).envies().forEach(envie -> ids.add(envie.getId())));
        assertTrue(DemoCatalog.apercu().size() >= 5);
        assertTrue(DemoCatalog.apercu().stream().noneMatch(envie -> ids.contains(envie.getId())));
        assertNull(DemoCatalog.exemple("apercu"));
    }
}
