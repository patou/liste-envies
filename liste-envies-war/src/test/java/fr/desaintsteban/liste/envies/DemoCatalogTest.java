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
            assertTrue(envies.stream().anyMatch(envie -> envie.getComments() != null && envie.getComments().size() > 1));
            assertTrue(envies.stream().allMatch(envie -> envie.getEmoji() != null && !envie.getCanEdit()));
            assertTrue(envies.stream().anyMatch(envie -> envie.getPictures() == null));
            assertTrue(envies.stream().anyMatch(envie -> envie.getPictures() != null && envie.getPictures().stream()
                    .allMatch(image -> image.startsWith("/assets/demo/"))));
        }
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
